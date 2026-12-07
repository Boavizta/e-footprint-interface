"""Exercise introductory examples through interface import and footprint computation."""
import json

import pytest
from efootprint.abstract_modeling_classes.empty_explainable_object import EmptyExplainableObject
from efootprint.api_utils.json_to_system import load_system_document

from model_builder.domain.reference_data.modeling_examples import INTRO_EXAMPLES
from model_builder.domain.services import SystemImportService

# Mirror the production import cap (InMemorySystemRepository(max_payload_size_mb=30.0)).
MAX_PAYLOAD_SIZE_MB = 30.0

_params = pytest.mark.parametrize("tpl", INTRO_EXAMPLES, ids=lambda t: t.id)



def _load_raw(tpl):
    with open(tpl.json_path) as f:
        return json.load(f)


# @planned library-owned-examples#packaged-scenarios Run interface import and footprint computation offline for every packaged card through the real catalogue resolver.
@_params
def test_example_imports_and_computes_through_interface_path(tpl):
    imported = SystemImportService(max_payload_size_mb=MAX_PAYLOAD_SIZE_MB).import_system(_load_raw(tpl))

    class_obj_dict, _, _ = load_system_document(imported)
    system = next(iter(class_obj_dict["System"].values()))
    assert not isinstance(system.total_footprint, EmptyExplainableObject), (
        f"Example {tpl.id} produced an empty total_footprint")
