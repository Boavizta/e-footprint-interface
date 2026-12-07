"""Integration tests for the first-run example-catalog service.

Exercises the merge of the interface-owned introductory registry with the
library's how-to examples and how-to guides (``list_how_to_examples`` /
``list_how_to_guides``) into a single picker group, plus the ``example_id`` →
serialized-System resolution that backs the load endpoint. Runs pure domain — no
Django scaffolding.
"""
import pytest
from comprehension_harness.python.declare import planned_test
from efootprint.api_utils.json_to_system import load_system_document
from efootprint.modeling_examples import list_how_to_examples

from model_builder.adapters.repositories import InMemorySystemRepository
from model_builder.domain.entities.web_core.model_web import ModelWeb
from model_builder.domain.reference_data.modeling_examples import INTRO_EXAMPLES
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


# @planned library-owned-examples#picker-layout Extend `test_catalog_has_a_merged_examples_group_then_scratch` (no case is added).
@planned_test("library-owned-examples#picker-layout: The Start your own model group precedes the examples")
def test_picker_places_starting_actions_first():
    pass


def test_catalog_has_a_merged_examples_group_then_scratch():
    groups = {group.id: group for group in build_example_catalog()}
    assert list(groups) == ["examples", "scratch"]


# @planned library-owned-examples#packaged-scenarios Extend `test_examples_group_lists_introductory_then_how_to_examples` (no case is added).
@planned_test("library-owned-examples#packaged-scenarios: Cards match library IDs, titles and descriptions in introductory then how-to order, with each ID appearing once")
def test_cards_match_library_catalogue_metadata():
    pass


def test_examples_group_lists_introductory_then_how_to_examples():
    groups = {group.id: group for group in build_example_catalog()}
    entries = groups["examples"].entries
    expected = [t.id for t in INTRO_EXAMPLES] + [t.id for t in list_how_to_examples()]
    assert [e.id for e in entries] == expected


# @planned.remove library-owned-examples#retire-local-example-tests The planned catalogue metadata test holds category and the library contract drops chips and example icons.
def test_introductory_entries_carry_their_picker_chips():
    entries = _catalog_entries()
    for t in INTRO_EXAMPLES:
        entry = entries[t.id]
        assert entry.category == "introductory"
        assert entry.icon and entry.showcased_concepts  # carried through for the picker chips


# @planned library-owned-examples#documentation-links Extend `test_ecommerce_card_references_the_database_and_server_to_server_guides` (no case is added).
@planned_test("library-owned-examples#documentation-links: E-commerce lists its Tutorial first, followed by both how-tos in guide registry order")
def test_ecommerce_lists_tutorial_then_both_how_tos():
    pass


def test_ecommerce_card_references_the_database_and_server_to_server_guides():
    """The two guides that share the e-commerce scenario both hang off its one card."""
    ecommerce = _catalog_entries()["ecommerce"]
    assert {g.doc_path for g in ecommerce.related_guides} == {
        "database_modeling.md", "server_to_server_interaction.md"}
    assert all(g.name for g in ecommerce.related_guides)  # display label for the footer link


def test_machine_learning_card_references_its_single_guide():
    ml = _catalog_entries()["machine_learning_workflow"]
    assert [g.doc_path for g in ml.related_guides] == ["machine_learning_workflow.md"]


# @planned.remove library-owned-examples#retire-local-example-tests The planned presenter test checks Industrial IoT's tutorial URL.
# `test_machine_learning_card_references_its_single_guide` covers the single how-to case.
def test_examples_without_a_how_to_page_carry_no_guides():
    entries = _catalog_entries()
    assert entries["ai_chatbot"].related_guides == ()
    assert entries["iot_industrial"].related_guides == ()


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


def test_every_card_resolves_to_a_loadable_example():
    """No card can offer a scenario the load endpoint would 404 on."""
    for example_id in _catalog_entries():
        assert "System" in get_example_system_data(example_id)


# @planned library-owned-examples#packaged-scenarios Extend `test_every_card_resolves_to_a_loadable_example` (no case is added).
@planned_test("library-owned-examples#packaged-scenarios: Every example resolves to the library JSON its documentation uses [canonical-scenario]")
def test_every_card_resolves_to_its_documented_library_scenario():
    pass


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
