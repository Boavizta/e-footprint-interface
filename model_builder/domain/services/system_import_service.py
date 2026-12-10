"""Service for importing system data with size validation.

This service handles the import of e-footprint system data from JSON: it loads the model, computes it
(the connected graph plus any orphan objects), serializes it under the minimal contract, and checks
the resulting payload against the size limit.
"""
from time import perf_counter
from typing import Dict, Any, Optional, Tuple

from efootprint.api_utils.json_to_system import load_system_document
from efootprint.api_utils.object_library import load_object_library, object_library_to_json
from efootprint.api_utils.system_to_json import (
    CALCULATION_GRAPH_KEY, calculation_graph_section, materialize_serialized_state, system_to_json)
from efootprint.logger import logger
from efootprint import __version__ as efootprint_version

from e_footprint_interface.json_payload_utils import compute_json_size
from model_builder.domain.all_efootprint_classes import MODELING_OBJECT_CLASSES_DICT
from model_builder.domain.exceptions import FileKindError, PayloadSizeLimitExceeded
from model_builder.narrate import built

# A model's library is two keys of its document: its file name, then its library document.
OBJECT_LIBRARY_KEYS = ("object_library_file_name", "object_library")
built("object-library-picking#slot-metadata-keys:keys")
built("object-library-picking#library-in-model-file:keys")
# The keys a slot's stored document carries beside the model.
SLOT_METADATA_KEYS = ("interface_config", "efootprint_interface_version", *OBJECT_LIBRARY_KEYS)


def object_library_of(document: Optional[Dict[str, Any]]) -> Optional[Tuple[str, Dict[str, Any]]]:
    """The library a model's document carries: its file name and its library document, or None."""
    file_name_key, library_key = OBJECT_LIBRARY_KEYS
    if not document or library_key not in document:
        return None
    return document[file_name_key], document[library_key]


def write_object_library(document: Dict[str, Any], library: Optional[Tuple[str, Dict[str, Any]]]) -> None:
    """Write ``library`` into a model's document under its two keys, or take both off for None."""
    for key in OBJECT_LIBRARY_KEYS:
        document.pop(key, None)
    if library is not None:
        document.update(zip(OBJECT_LIBRARY_KEYS, library))


def is_comparison_document(document: Any) -> bool:
    """A comparison file is an envelope whose ``models`` key lists each model's document."""
    return isinstance(document, dict) and "models" in document


class SystemImportService:
    """Load, materialize, and validate an imported e-footprint system.

    The service rebuilds the canonical computed-state payload, including orphan
    objects and interface metadata, then validates its final serialized size.
    """

    def __init__(self, max_payload_size_mb: float):
        """Initialize the service with size constraints.

        Args:
            max_payload_size_mb: Maximum allowed payload size in megabytes.
        """
        self.max_payload_size_mb = max_payload_size_mb

    def import_system(self, system_data: Dict[str, Any], *, library_file_name: str | None) -> Dict[str, Any]:
        """Import system data, compute it, and return the canonical (with-computed-state) payload.

        Loads without computing (the pull engine defers all computation), then pulls the whole model —
        the connected graph via the system, plus any orphan objects being imported so their computed
        sources are attached and hoisted — serializes with the computed state, and checks the final
        payload against the size budget. The minimal serialization contract keeps that payload small,
        so one size check on the final payload replaces the former per-object progressive tracking. A library the
        document carries is stored as e-footprint writes it, so one the library cannot read fails here.

        Args:
            system_data: The raw system data dictionary (already upgraded).
            library_file_name: The name a library carried without one takes, made of its file's by the caller.

        Returns:
            Computed system data.

        Raises:
            PayloadSizeLimitExceeded: If the final payload exceeds max_payload_size_mb.
        """
        if "System" not in system_data:
            built("object-library-picking#file-kinds-kept-apart:refuse-library-file")
            if is_comparison_document(system_data):
                raise FileKindError("This file is a comparison of several models: it opens with Open a file.")
            raise FileKindError("This file holds no model. An object library file loads in Object library, under "
                                "Modeling actions.")
        response_objs, flat_efootprint_objs_dict, upgraded_system_data = load_system_document(
            system_data, efootprint_classes_dict=MODELING_OBJECT_CLASSES_DICT)
        upgraded_system_data["efootprint_version"] = efootprint_version

        system = next(iter(response_objs["System"].values()))
        materialize_serialized_state(flat_efootprint_objs_dict.values())

        start = perf_counter()
        final_system_data = self.serialize_system_and_orphans(system, flat_efootprint_objs_dict)
        self._preserve_interface_metadata(upgraded_system_data, final_system_data)
        file_name_key, library_key = OBJECT_LIBRARY_KEYS
        if library_key in final_system_data:
            # e-footprint writes object_library alone, at its own version, which the model's upgrade leaves to the
            # library's load: written again, the library is at this version and no later read upgrades it.
            library = load_object_library(final_system_data[library_key])
            write_object_library(final_system_data, (
                final_system_data.get(file_name_key, library_file_name), object_library_to_json(library)))
        self._validate_payload_size(final_system_data)
        elapsed_ms = (perf_counter() - start) * 1000
        logger.info(f"Serialized final system data in {round(elapsed_ms, 1)} ms.")

        return final_system_data

    @staticmethod
    def serialize_system_and_orphans(system: Any, flat_efootprint_objs_dict: Dict[str, Any]) -> Dict[str, Any]:
        """Serialize the connected system, then preserve objects outside that graph.

        `system_to_json` owns both object serialization and top-level `Sources` construction. Keeping
        final output assembled from `system_to_json` fragments avoids duplicating source-hoisting rules
        here. The per-fragment calculation-graph sections are dropped (they are addressed relative to
        their own fragment) and one graph over every serialized object is rebuilt at the end, so an
        exact-version reload trusts the stored values.
        """
        final_system_data = system_to_json(system, save_computed_state=True)
        final_system_data.pop(CALCULATION_GRAPH_KEY, None)
        serialized_object_ids = SystemImportService._object_ids_in_system_data(final_system_data)

        for efootprint_object in flat_efootprint_objs_dict.values():
            if efootprint_object.id in serialized_object_ids:
                continue
            orphan_data = system_to_json(efootprint_object, save_computed_state=True)
            orphan_data.pop(CALCULATION_GRAPH_KEY, None)
            SystemImportService._merge_system_json_fragment(final_system_data, orphan_data)
            serialized_object_ids.update(SystemImportService._object_ids_in_system_data(orphan_data))

        final_system_data[CALCULATION_GRAPH_KEY] = calculation_graph_section(
            list(flat_efootprint_objs_dict.values()))
        return final_system_data

    @staticmethod
    def _object_ids_in_system_data(system_data: Dict[str, Any]) -> set[str]:
        built("object-library-picking#slot-metadata-keys:object-ids")
        metadata_keys = {*SLOT_METADATA_KEYS, "efootprint_version", "Sources", CALCULATION_GRAPH_KEY}
        return {
            object_id
            for class_key, class_dict in system_data.items()
            if class_key not in metadata_keys and isinstance(class_dict, dict)
            for object_id in class_dict
        }

    @staticmethod
    def _merge_system_json_fragment(target: Dict[str, Any], fragment: Dict[str, Any]) -> None:
        for top_level_key, fragment_value in fragment.items():
            if not isinstance(fragment_value, dict):
                existing_value = target.get(top_level_key)
                if existing_value is not None and existing_value != fragment_value:
                    raise ValueError(
                        f"Conflicting top-level payload for `{top_level_key}`.")
                target[top_level_key] = fragment_value
                continue

            target_value = target.setdefault(top_level_key, {})
            if not isinstance(target_value, dict):
                raise ValueError(
                    f"Cannot merge dict payload into non-dict top-level key `{top_level_key}`.")

            for nested_key, nested_payload in fragment_value.items():
                existing_payload = target_value.get(nested_key)
                if existing_payload is not None and existing_payload != nested_payload:
                    raise ValueError(
                        f"Conflicting nested payload for `{top_level_key}.{nested_key}`.")
                target_value[nested_key] = nested_payload

    @staticmethod
    def _preserve_interface_metadata(source: Dict[str, Any], target: Dict[str, Any]) -> None:
        built("object-library-picking#slot-metadata-keys:preserve")
        for metadata_key in SLOT_METADATA_KEYS:
            if metadata_key in source:
                target[metadata_key] = source[metadata_key]

    def _validate_payload_size(self, system_data: Dict[str, Any] | None = None, size_mb: float | None = None) -> None:
        if size_mb is None:
            if system_data is None:
                raise ValueError("Either system_data or size_mb must be provided for payload-size validation.")
            size_mb = compute_json_size(system_data).size_mb
        if size_mb > self.max_payload_size_mb:
            raise PayloadSizeLimitExceeded(size_mb, self.max_payload_size_mb)
