"""Exercise the library catalogue through the interface domain service."""
import json

import pytest
from comprehension_harness.python.declare import titled
from efootprint.api_utils.json_to_system import load_system_document
from efootprint.modeling_examples import (
    get_introductory_example, list_how_to_examples, list_how_to_guides, list_introductory_examples,
)

from model_builder.adapters.repositories import InMemorySystemRepository
from model_builder.domain.entities.web_core.model_web import ModelWeb
from model_builder.domain.services import (
    SystemImportService, SCRATCH_ID, UPLOAD_ID, build_example_catalog, get_example_system_data)


def _catalog_entries() -> dict:
    """All loadable example entries keyed by id, flattened across groups.

    Excludes the non-loadable action cards (scratch baseline, json upload).
    """
    return {entry.id: entry
            for group in build_example_catalog()
            for entry in group.entries
            if entry.category not in ("scratch", "upload")}


@titled("library-owned-examples#picker-layout: The Start your own model group precedes the examples")
def test_picker_places_starting_actions_first():
    assert [(group.id, group.title) for group in build_example_catalog()] == [
        ("scratch", "Start your own model"),
        ("examples", "Examples"),
    ]


@titled(
    "library-owned-examples#packaged-scenarios: Cards match library IDs, titles and descriptions in "
    "introductory then how-to order, with each ID appearing once"
)
def test_cards_match_library_catalogue_metadata():
    catalogue_examples = next(group.entries for group in build_example_catalog() if group.id == "examples")
    library_examples = list_introductory_examples() + list_how_to_examples()
    assert [(e.id, e.name, e.description, e.category) for e in catalogue_examples] == [
        (e.id, e.name, e.description, e.category) for e in library_examples
    ]
    assert len({entry.id for entry in catalogue_examples}) == len(catalogue_examples)


@titled(
    "library-owned-examples#documentation-links: E-commerce lists its Tutorial first, "
    "followed by both how-tos in guide registry order"
)
def test_ecommerce_lists_tutorial_then_both_how_tos():
    ecommerce = _catalog_entries()["ecommerce"]
    tutorial = get_introductory_example("ecommerce")
    how_tos = [guide for guide in list_how_to_guides() if guide.example_id == "ecommerce"]
    assert len(how_tos) == 2
    assert [(guide.name, guide.doc_path) for guide in ecommerce.related_guides] == [
        ("Tutorial", tutorial.doc_path),
        *((guide.name, guide.doc_path) for guide in how_tos),
    ]


def test_machine_learning_card_references_its_single_guide():
    ml = _catalog_entries()["machine_learning_workflow"]
    assert [g.doc_path for g in ml.related_guides] == ["machine_learning_workflow.md"]


def test_scratch_group_offers_the_empty_baseline_and_json_upload():
    groups = {group.id: group for group in build_example_catalog()}
    scratch_entries = groups["scratch"].entries
    assert [e.id for e in scratch_entries] == [SCRATCH_ID, UPLOAD_ID]
    assert scratch_entries[0].category == "scratch"
    assert scratch_entries[1].category == "upload"


@pytest.mark.parametrize("example_id", ["scratch", "ecommerce", "ai_chatbot", "iot_industrial",
                                         "machine_learning_workflow"])
def test_get_example_system_data_resolves_a_loadable_system(example_id):
    system_data = get_example_system_data(example_id)
    assert "System" in system_data
    # Exercise the resolved JSON through the library loader so a broken path/payload fails here.
    class_obj_dict, _, _ = load_system_document(system_data)
    assert class_obj_dict["System"]


@titled(
    "library-owned-examples#packaged-scenarios: Every example resolves to the library JSON "
    "its documentation uses [canonical-scenario]"
)
def test_every_card_resolves_to_its_documented_library_scenario():
    packaged_paths = {
        example.id: example.json_path for example in list_introductory_examples() + list_how_to_examples()
    }
    assert set(_catalog_entries()) == packaged_paths.keys()
    for example_id, json_path in packaged_paths.items():
        data = get_example_system_data(example_id)
        assert "System" in data
        assert data == json.loads(json_path.read_text())


def test_machine_learning_example_survives_interface_persistence_round_trip():
    imported = SystemImportService(max_payload_size_mb=30.0).import_system(
        get_example_system_data("machine_learning_workflow"))
    repository = InMemorySystemRepository(initial_data=imported)

    ModelWeb(repository).persist_to_cache()

    reloaded = ModelWeb(repository)
    assert [usage_pattern.name for usage_pattern in reloaded.usage_patterns] == [
        "Annual retraining pattern",
        "Production inference pattern",
    ]


def test_get_example_system_data_unknown_id_raises():
    with pytest.raises(KeyError):
        get_example_system_data("not-an-example")
