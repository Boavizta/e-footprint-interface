"""Shared workspace-repository logic: the slot lifecycle and the two load-bearing invariants.

``add_slot`` and ``remove_slot`` are identical across the session and in-memory implementations —
only how slots are registered and how a per-slot repository is vended differs. Keeping them here makes
this the *single enforcement point* for:

  - the distinct-system-id invariant (a fresh system id is minted on any cross-slot collision), and
  - the shared payload budget (delegated to the per-slot repository's save, which sums slot sizes).

Subclasses provide ``list_slots``, ``active_slot``, ``set_active_slot``, ``repository_for``, and the
``_register_slot`` / ``_deregister_slot`` hooks.
"""
from abc import abstractmethod
from copy import deepcopy
from typing import Any, Dict, List, Optional, Tuple

from model_builder.domain.interfaces import IWorkspaceRepository, ISystemRepository
from model_builder.narrate import built

MAX_SLOTS = 2


class WorkspaceRepositoryBase(IWorkspaceRepository):
    """Implements the slot lifecycle and the distinct-system-id invariant once for all backends."""

    @abstractmethod
    def _register_slot(self, slot: int) -> None:
        """Record ``slot`` as occupied in the backing index after its payload is saved."""

    @abstractmethod
    def _deregister_slot(self, slot: int) -> None:
        """Drop ``slot`` from the backing index after its payload is cleared."""

    def add_slot(self, system_data: Dict[str, Any]) -> int:
        slots = self.list_slots()
        new_slot = self._next_free_slot(slots)
        if new_slot is None:
            raise ValueError(f"Workspace already holds {MAX_SLOTS} models; remove one before adding another.")

        system_data = self._ensure_distinct_system_id(system_data, sibling_slots=slots)

        # The per-slot save enforces the shared budget (raises PayloadSizeLimitExceeded) before the
        # slot is registered, so a rejected add leaves the index untouched.
        self.repository_for(new_slot).save_data(system_data)
        self._register_slot(new_slot)
        return new_slot

    def remove_slot(self, slot: int) -> None:
        if self.list_slots() == [slot]:
            raise ValueError("Cannot remove the only remaining slot: the workspace must never be empty.")
        self.repository_for(slot).clear()
        self._deregister_slot(slot)

    def drop_expired_slots(self) -> List[int]:
        """Forget index slots whose cached payload has expired (the session index outlives cache TTLs).

        The workspace index lives in the long-lived Django session; each slot's heavy payload lives in
        the Redis/Postgres cache with far shorter TTLs (minutes/hours). After enough idle time the index
        can still list a slot whose payload is gone — an unrecoverable model. Reconcile by dropping such
        slot(s) so the workspace collapses to its surviving model(s) instead of trying to hydrate a
        vanished one (which would raise ``SessionExpiredError`` off an un-hydrated ``ModelWeb`` and 500
        the entry view in ``build_workspace_slots``). The active pointer follows onto a survivor.

        When *every* slot is empty, all but the active slot are dropped and the active slot is kept
        (still empty): the workspace must never be slot-less, and the caller re-seeds that active slot
        to the scratch baseline exactly as for a brand-new session. Returns the dropped slot ids.
        """
        occupied = [slot for slot in self.list_slots() if self.repository_for(slot).has_system_data()]
        survivors = occupied or [self.active_slot()]
        dropped = [slot for slot in self.list_slots() if slot not in survivors]
        for slot in dropped:
            self._deregister_slot(slot)
        if self.active_slot() not in survivors:
            self.set_active_slot(survivors[0])
        return dropped

    def distinctify_against_siblings(self, system_data: Dict[str, Any], slot: int) -> Dict[str, Any]:
        """Return ``system_data`` with a system id distinct from every *other* occupied slot's.

        Replaces (not adds) into ``slot`` go through here — loading an example or importing a file
        into an existing slot while the sibling holds the same/lineage id would otherwise revive the
        cross-canvas web_id collision the distinct-id invariant exists to prevent. ``add_slot`` keeps
        its own guard; this is the same invariant for the in-place write paths.
        """
        siblings = [other for other in self.list_slots() if other != slot]
        return self._ensure_distinct_system_id(system_data, sibling_slots=siblings)

    def _next_free_slot(self, slots: List[int]) -> Optional[int]:
        for candidate in range(MAX_SLOTS):
            if candidate not in slots:
                return candidate
        return None

    def _ensure_distinct_system_id(self, system_data: Dict[str, Any], sibling_slots: List[int]) -> Dict[str, Any]:
        """Return ``system_data`` with a system id distinct from every sibling slot's.

        The comparison diff matches on *object* ids, so re-id-ing only the System is diff-safe.
        """
        incoming_id = system_id_of(system_data)
        if incoming_id is None:
            return system_data
        sibling_ids = {
            system_id_of(self.repository_for(slot).get_system_data()) for slot in sibling_slots
        }
        if incoming_id in sibling_ids:
            return with_fresh_system_id(system_data)
        return system_data


def system_id_of(system_data: Optional[Dict[str, Any]]) -> Optional[str]:
    """The system id stored in a single-model document (the sole key under ``System``)."""
    if not system_data:
        return None
    return next(iter(system_data.get("System") or {}), None)


def object_library_of(document: Optional[Dict[str, Any]]) -> Optional[Tuple[str, Dict[str, Any]]]:
    """The library a slot's stored document carries: its file name and its library document, or None."""
    if not document or "object_library" not in document:
        return None
    return document["object_library_file_name"], document["object_library"]


def write_object_library(document: Dict[str, Any], library: Optional[Tuple[str, Dict[str, Any]]]) -> None:
    """Write ``library`` into a slot's document under its two keys, or take both off for None."""
    if library is None:
        document.pop("object_library", None)
        document.pop("object_library_file_name", None)
        return
    document["object_library_file_name"], document["object_library"] = library


def with_fresh_system_id(system_data: Dict[str, Any]) -> Dict[str, Any]:
    """Re-id only the System object via the library helper, preserving every object id.

    Deserialize (no compute on load) → compute the system → ``assign_fresh_system_id`` → reserialize
    with the computed state, so the stored blob is a true with-computed-state payload: the slot's
    recorded size stays the real weight (the shared budget would otherwise under-count) and re-opening
    it attaches the values as trusted caches instead of recomputing. Routing through the library keeps
    it the source of truth for id semantics and regenerates any reference to the system id from the
    live object graph.

    The interface-only metadata (``interface_config`` / ``efootprint_interface_version``) isn't part
    of the efootprint object graph, so ``system_to_json`` drops it — carry it across explicitly so a
    re-minted slot keeps its Sankey settings (the no-collision path preserves them by returning the
    dict unchanged).
    """
    from efootprint.api_utils.json_to_system import load_system_document
    from efootprint.api_utils.system_to_json import materialize_serialized_state
    from efootprint.comparison.duplication import assign_fresh_system_id
    from model_builder.domain.all_efootprint_classes import MODELING_OBJECT_CLASSES_DICT
    from model_builder.domain.services.system_import_service import SLOT_METADATA_KEYS, SystemImportService

    response_objs, flat_efootprint_objs, _sd = load_system_document(
        system_data, efootprint_classes_dict=MODELING_OBJECT_CLASSES_DICT)
    system = next(iter(response_objs["System"].values()))
    materialize_serialized_state(flat_efootprint_objs.values())
    old_system_id = system.id
    assign_fresh_system_id(system)
    reserialized = SystemImportService.serialize_system_and_orphans(system, flat_efootprint_objs)
    built("object-library-picking#slot-metadata-keys:re-id")
    for metadata_key in SLOT_METADATA_KEYS:
        if metadata_key in system_data:
            reserialized[metadata_key] = deepcopy(system_data[metadata_key])
    if "interface_config" in reserialized:
        reserialized["interface_config"] = copy_interface_config_for_system(
            reserialized["interface_config"], old_system_id, system.id)
    return reserialized


def copy_interface_config_for_system(config: dict, old_system_id: str, new_system_id: str) -> dict:
    """Copy UI settings independently and move addresses owned by the reminted System."""
    copied = deepcopy(config)
    fields = copied.get("simplified_inputs", {}).get("fields", {})
    if old_system_id in fields and old_system_id != new_system_id:
        fields[new_system_id] = fields.pop(old_system_id)
    return copied
