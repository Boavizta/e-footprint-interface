"""Metadata-consistency tests for the introductory example registry.

Mirrors the library's ``HowToExample`` validation: every example's
``json_path`` exists, ``category`` is valid, ``icon`` is present, and every
``showcased_concepts`` token resolves (through ``{class:X}`` validation or the
closed ``CONCEPTS`` mapping). Fails loudly on drift.
"""
import inspect
import json

import pytest

from efootprint.abstract_modeling_classes.contextual_modeling_object_attribute import ContextualModelingObjectAttribute
from efootprint.abstract_modeling_classes.explainable_hourly_quantities import ExplainableHourlyQuantities
from efootprint.abstract_modeling_classes.explainable_recurrent_quantities import ExplainableRecurrentQuantities
from efootprint.api_utils.json_to_system import load_system_document
from efootprint.builders.timeseries import (
    ExplainableHourlyQuantitiesFromFormInputs,
    ExplainableRecurrentQuantitiesFromConstant,
)
from efootprint.modeling_examples import get_introductory_example
from model_builder.domain.reference_data.modeling_examples import (
    CONCEPTS,
    INTRO_EXAMPLES,
    resolve_concept_token,
)
from model_builder.domain.reference_data.modeling_examples.introductory.registry import CATEGORY

_params = pytest.mark.parametrize("tpl", INTRO_EXAMPLES, ids=lambda t: t.id)


# @planned.remove library-owned-examples#retire-local-example-tests The planned catalogue metadata test follows the library registries, which own scenario membership.
def test_at_least_three_introductory_examples():
    # The spec ships e-commerce, AI chatbot and industrial IoT.
    assert {tpl.id for tpl in INTRO_EXAMPLES} >= {"ecommerce", "ai_chatbot", "iot_industrial"}


@_params
# @planned.remove library-owned-examples#retire-local-example-tests The library's packaged JSON loading tests cover the files and the planned catalogue identity test opens them through the interface.
def test_json_path_exists(tpl):
    assert tpl.json_path.is_file(), f"{tpl.json_path} does not exist"


@_params
# @planned.remove library-owned-examples#retire-local-example-tests The library's introductory and how-to input timeseries tests hold editability for every packaged example.
def test_example_input_timeseries_are_editable_builders(tpl):
    with open(tpl.json_path) as f:
        class_obj_dict, _, _ = load_system_document(json.load(f))
    system = next(iter(class_obj_dict["System"].values()))

    checked = []
    for obj in [system, *system.all_linked_objects]:
        obj = obj._value if isinstance(obj, ContextualModelingObjectAttribute) else obj
        init_params = inspect.signature(type(obj).__init__).parameters
        for attr_name in init_params:
            if attr_name in ("self", "name") or not hasattr(obj, attr_name):
                continue
            value = getattr(obj, attr_name)
            if isinstance(value, ExplainableHourlyQuantities):
                assert isinstance(value, ExplainableHourlyQuantitiesFromFormInputs), (
                    f"{tpl.id}: {type(obj).__name__}.{attr_name} on {obj.name!r} must use "
                    "ExplainableHourlyQuantitiesFromFormInputs so it is editable in the interface.")
                checked.append((obj, attr_name))
            elif isinstance(value, ExplainableRecurrentQuantities):
                assert isinstance(value, ExplainableRecurrentQuantitiesFromConstant), (
                    f"{tpl.id}: {type(obj).__name__}.{attr_name} on {obj.name!r} must use "
                    "ExplainableRecurrentQuantitiesFromConstant so it is editable in the interface.")
                checked.append((obj, attr_name))
    assert checked, f"{tpl.id}: expected at least one input timeseries to validate."


@_params
# @planned.remove library-owned-examples#retire-local-example-tests The planned catalogue metadata test holds the library titles and categories. Example icons are retired.
def test_metadata_fields_present(tpl):
    for field_name in ("id", "name", "description", "icon"):
        value = getattr(tpl, field_name)
        assert isinstance(value, str) and value.strip(), f"{tpl.id}.{field_name} must be a non-empty string"
    assert tpl.category == CATEGORY, f"{tpl.id} category must be {CATEGORY!r}"


@_params
# @planned.remove library-owned-examples#retire-local-example-tests The approved catalogue retires concept chips and their metadata.
def test_showcased_concepts_resolve(tpl):
    assert tpl.showcased_concepts, f"{tpl.id} must showcase at least one concept"
    for token in tpl.showcased_concepts:
        # Raises ValueError on an unknown class or concept key.
        assert resolve_concept_token(token)


# @planned.remove library-owned-examples#retire-local-example-tests The planned catalogue metadata test holds uniqueness across both library registries.
def test_example_ids_unique():
    ids = [tpl.id for tpl in INTRO_EXAMPLES]
    assert len(ids) == len(set(ids)), f"Duplicate introductory example ids: {ids}"


# @planned.remove library-owned-examples#retire-local-example-tests The planned catalogue identity test compares the resolved e-commerce payload to its packaged JSON.
def test_ecommerce_uses_library_owned_example_json():
    ecommerce = next(tpl for tpl in INTRO_EXAMPLES if tpl.id == "ecommerce")
    assert ecommerce.json_path == get_introductory_example("ecommerce").json_path


# @planned.remove library-owned-examples#retire-local-example-tests The approved catalogue retires the local concept token resolver.
def test_resolve_concept_token_rejects_unknown_class():
    with pytest.raises(ValueError):
        resolve_concept_token("{class:NotARealEfootprintClass}")


# @planned.remove library-owned-examples#retire-local-example-tests The approved catalogue retires the local concept token resolver.
def test_resolve_concept_token_rejects_unknown_concept():
    with pytest.raises(ValueError):
        resolve_concept_token("definitely_not_a_concept")


# @planned.remove library-owned-examples#retire-local-example-tests The approved catalogue retires the local concept labels and help targets.
def test_concepts_have_labels_and_valid_help_classes():
    for token, concept in CONCEPTS.items():
        assert concept.label.strip(), f"Concept {token!r} must have a non-empty label"
        if concept.help_class is not None:
            # A help_class must point at a real efootprint class.
            assert resolve_concept_token(f"{{class:{concept.help_class}}}")
