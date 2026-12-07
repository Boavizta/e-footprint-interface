"""Unit tests for documentation URLs and starting actions in the example picker."""
from django.test import override_settings
from comprehension_harness.python.declare import titled
from efootprint.modeling_examples import get_introductory_example

from model_builder.adapters.presenters.example_picker_presenter import (
    _doc_url, build_picker_groups)


@override_settings(MKDOCS_BASE_URL="https://docs.example.org/")
def test_doc_url_strips_md_and_joins_a_single_slash():
    assert _doc_url("database_modeling.md") == "https://docs.example.org/database_modeling/"


@override_settings(MKDOCS_BASE_URL="https://docs.example.org")
def test_doc_url_handles_base_without_trailing_slash():
    assert _doc_url("server_to_server_interaction.md") == \
        "https://docs.example.org/server_to_server_interaction/"


@titled(
    "library-owned-examples#documentation-links: Every example has links under the configured docs base, "
    "and Industrial IoT links only to its registered tutorial"
)
@override_settings(MKDOCS_BASE_URL="https://docs.example.org/modeling")
def test_picker_links_use_the_configured_documentation_base():
    examples = next(group["entries"] for group in build_picker_groups() if group["id"] == "examples")
    docs_base = "https://docs.example.org/modeling/"
    for example in examples:
        assert example["guides"]
        assert all(guide["doc_url"].startswith(docs_base) for guide in example["guides"])
        assert example["icon"] is None
        assert "chips" not in example

    entries = {entry["id"]: entry for entry in examples}
    tutorial_path = get_introductory_example("iot_industrial").doc_path.removesuffix(".md")
    assert entries["iot_industrial"]["guides"] == [
        {"name": "Tutorial", "doc_url": f"{docs_base}{tutorial_path}/"},
    ]
    assert [g["doc_url"] for g in entries["ecommerce"]["guides"]] == [
        f"{docs_base}tutorial/",
        f"{docs_base}database_modeling/",
        f"{docs_base}server_to_server_interaction/",
    ]


@override_settings(AI_BOOTSTRAP_ENABLED=True, MISTRAL_API_KEY="offline-test-key")
def test_ai_card_is_presentational_and_in_scratch_group():
    from model_builder.domain.services import build_example_catalog

    group = build_picker_groups()[0]
    assert group["id"] == "scratch"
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
