"""Exercise packaged examples through interface import and footprint computation."""
import pytest
from efootprint.abstract_modeling_classes.empty_explainable_object import EmptyExplainableObject
from efootprint.api_utils.json_to_system import load_system_document

from model_builder.domain.services import SystemImportService, build_example_catalog, get_example_system_data

# Mirror the production import cap (InMemorySystemRepository(max_payload_size_mb=30.0)).
MAX_PAYLOAD_SIZE_MB = 30.0


@pytest.mark.parametrize("example_id", [
    entry.id for group in build_example_catalog() if group.id == "examples" for entry in group.entries
])
def test_example_imports_and_computes_through_interface_path(example_id, monkeypatch):
    monkeypatch.setenv("USE_BOAVIZTAPI_PACKAGE", "1")
    imported = SystemImportService(max_payload_size_mb=MAX_PAYLOAD_SIZE_MB).import_system(
        get_example_system_data(example_id), library_file_name=None)

    class_obj_dict, _, _ = load_system_document(imported)
    system = next(iter(class_obj_dict["System"].values()))
    assert not isinstance(system.total_footprint, EmptyExplainableObject), (
        f"Example {example_id} produced an empty total_footprint")
