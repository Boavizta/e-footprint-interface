"""Unit tests for the example-picker presenter.

The presenter is the only place that turns raw catalog entries into picker view
models: it resolves ``showcased_concepts`` tokens to display chips (``{class:X}``
via ``CLASS_UI_CONFIG``, ``CONCEPTS`` keys via their label) and builds mkdocs
deep-link URLs from each entry's how-to ``related_guides``. The e2e render only
smoke-tests that this doesn't crash; these tests pin the actual label/URL mapping
so a wrong chip label or malformed doc link fails here.
"""
from django.test import override_settings
from comprehension_harness.python.declare import planned_test

from model_builder.adapters.ui_config import CLASS_UI_CONFIG
from model_builder.adapters.presenters.example_picker_presenter import (
    _doc_url, _resolve_chip, build_picker_groups)
from model_builder.domain.reference_data.modeling_examples import CONCEPTS


# @planned.remove library-owned-examples#retire-local-example-tests The approved catalogue drops concept chip labels and help targets.
def test_resolve_chip_class_token_uses_class_ui_label_and_help_target():
    chip = _resolve_chip("{class:Server}")
    assert chip == {"label": CLASS_UI_CONFIG["Server"]["label"], "help_class": "Server"}


# @planned.remove library-owned-examples#retire-local-example-tests The approved catalogue drops concept chip labels, including their fallback.
def test_resolve_chip_unknown_class_token_falls_back_to_class_name():
    # CLASS_UI_CONFIG has no entry for a not-yet-configured class: label is the bare name.
    chip = _resolve_chip("{class:NotAConfiguredClass}")
    assert chip == {"label": "NotAConfiguredClass", "help_class": "NotAConfiguredClass"}


# @planned.remove library-owned-examples#retire-local-example-tests The approved catalogue drops the local concept chips and their help targets.
def test_resolve_chip_concept_token_uses_concept_label_and_help_class():
    concept = CONCEPTS["database"]
    chip = _resolve_chip("database")
    assert chip == {"label": concept.label, "help_class": concept.help_class}


@override_settings(MKDOCS_BASE_URL="https://docs.example.org/")
def test_doc_url_strips_md_and_joins_a_single_slash():
    assert _doc_url("database_modeling.md") == "https://docs.example.org/database_modeling/"


@override_settings(MKDOCS_BASE_URL="https://docs.example.org")
def test_doc_url_handles_base_without_trailing_slash():
    assert _doc_url("server_to_server_interaction.md") == \
        "https://docs.example.org/server_to_server_interaction/"


# @planned library-owned-examples#documentation-links Extend `test_build_picker_groups_resolves_chips_and_guide_urls` (no case is added).
@planned_test(
    "library-owned-examples#documentation-links: Every example has links under the configured docs base, "
    "and Industrial IoT links only to its registered tutorial"
)
def test_picker_links_use_the_configured_documentation_base():
    pass


@override_settings(MKDOCS_BASE_URL="https://docs.example.org")
def test_build_picker_groups_resolves_chips_and_guide_urls():
    entries = {entry["id"]: entry
               for group in build_picker_groups()
               for entry in group["entries"]}

    # Introductory examples carry showcased-concept chips.
    ecommerce = entries["ecommerce"]
    assert ecommerce["chips"] and all(chip["label"] for chip in ecommerce["chips"])

    # The e-commerce card surfaces both how-to guides as resolved mkdocs deep links.
    guide_urls = [g["doc_url"] for g in ecommerce["guides"]]
    assert guide_urls == [
        "https://docs.example.org/database_modeling/",
        "https://docs.example.org/server_to_server_interaction/",
    ]
    assert all(g["name"] for g in ecommerce["guides"])

    # An example with no how-to page surfaces no guide link.
    assert entries["ai_chatbot"]["guides"] == []


# @planned library-owned-examples#picker-layout Assert the scratch, file and available prompt cards are the first group in the presented picker.
@override_settings(AI_BOOTSTRAP_ENABLED=True, MISTRAL_API_KEY="offline-test-key")
def test_ai_card_is_presentational_and_in_scratch_group():
    from model_builder.domain.services import build_example_catalog

    group = next(group for group in build_picker_groups() if group["id"] == "scratch")
    assert [entry["category"] for entry in group["entries"]] == ["scratch", "upload", "ai"]
    assert all(entry.category != "ai" for group in build_example_catalog() for entry in group.entries)


@override_settings(AI_BOOTSTRAP_ENABLED=True, MISTRAL_API_KEY="")
def test_ai_card_requires_configured_provider():
    assert all(entry["category"] != "ai" for group in build_picker_groups() for entry in group["entries"])


@override_settings(AI_BOOTSTRAP_ENABLED=True, MISTRAL_API_KEY="offline-test-key")
def test_prompt_card_posts_start_without_becoming_a_loadable_example():
    from django.template.loader import render_to_string

    body = render_to_string("model_builder/onboarding/template_picker.html", {
        "example_picker_groups": build_picker_groups()})
    action = body.split('data-ai-bootstrap-entry="picker"')[1].split(">", 1)[0]
    assert 'hx-post="/model_builder/start-ai-bootstrap/"' in action
    assert 'hx-target="#main-content-block"' in action
    assert 'hx-disabled-elt="button:not(:disabled)"' in action
    assert 'data-confirm-when-model-not-empty=' in action
    assert 'data-example-id=' not in action
    assert 'after-request=' not in action
