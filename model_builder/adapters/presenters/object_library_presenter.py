"""The Object library panel's view model: the library's file, then its servers and edge devices by kind."""
from typing import Any, Dict, Optional, Tuple

from efootprint.abstract_modeling_classes.empty_explainable_object import EmptyExplainableObject
from efootprint.abstract_modeling_classes.explainable_object_base_class import ExplainableObject
from efootprint.abstract_modeling_classes.modeling_object import ModelingObject
from efootprint.api_utils.object_library import load_object_library
from efootprint.core.hardware.server_base import ServerBase
from efootprint.utils.tools import get_init_signature_params

from model_builder.adapters.label_resolver import LabelResolver
from model_builder.narrate import built


def library_panel_context(object_library: Optional[Tuple[str, Dict[str, Any]]]) -> dict:
    """The panel's context for a slot's library, or for no library."""
    built("object-library-picking#library-panel:context")
    if object_library is None:
        return {"header_name": "Object library", "file_name": None, "kinds": []}
    file_name, document = object_library
    library = load_object_library(document)
    kinds = {"servers": {"id": "servers", "label": "Servers", "entries": []},
             "edge-devices": {"id": "edge-devices", "label": "Edge devices", "entries": []}}
    for entry_name in library.entries:
        # make is the library's only way to an entry's values: the copy is read, then dropped.
        copy = library.make(entry_name)
        kind = kinds["servers" if isinstance(copy, ServerBase) else "edge-devices"]
        kind["entries"].append({**_described(copy), "parts": [_described(part) for part in _parts(copy)]})
    for kind in kinds.values():
        kind["count"] = len(kind["entries"])
    return {"header_name": "Object library", "file_name": file_name, "kinds": list(kinds.values())}


def _described(modeling_object: ModelingObject) -> dict:
    """An object's name, class label, input values and the distinct sources of those values."""
    values = [(attr_name, value) for attr_name, value in _inputs(modeling_object)
              if isinstance(value, ExplainableObject) and not isinstance(value, EmptyExplainableObject)]
    sources = []
    for _, value in values:
        if value.source is not None and value.source.name not in sources:
            sources.append(value.source.name)
    return {
        "name": modeling_object.name,
        "class_label": LabelResolver.get_class_label(modeling_object.class_as_simple_str),
        "values": [{"label": LabelResolver.get_field_label(attr_name), "value": str(value)}
                   for attr_name, value in values],
        "sources": sources,
    }


def _parts(modeling_object: ModelingObject) -> list:
    """The objects an entry comes with: a server's storage, an edge device's components."""
    parts = []
    for _, value in _inputs(modeling_object):
        if isinstance(value, ModelingObject):
            parts.append(value)
        elif isinstance(value, list):
            parts.extend(item for item in value if isinstance(item, ModelingObject))
    return parts


def _inputs(modeling_object: ModelingObject):
    for attr_name in get_init_signature_params(modeling_object.efootprint_class):
        if attr_name not in ("self", "name"):
            yield attr_name, getattr(modeling_object, attr_name, None)
