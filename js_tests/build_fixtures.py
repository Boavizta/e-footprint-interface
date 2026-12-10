"""Render Django partials used by jest tests into static HTML fixtures.

Run ahead of `jest` so the JS tests load real template output instead of a
hand-rolled approximation. The npm `jest` script chains this in front of jest;
running it directly works too:

    poetry run python js_tests/build_fixtures.py

To add a fixture, append an entry to the relevant manifest below — keep them
flat, duplication is fine. Naming convention: `<domain>_<shape>` so both the
fixture file and the test reference are self-describing.
"""

import json
import os
import sys
from pathlib import Path
from types import SimpleNamespace

import django

REPO_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO_ROOT))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "e_footprint_interface.settings")
django.setup()

from django.template.loader import render_to_string  # noqa: E402

from model_builder.domain.entities.web_core.usage.usage_pattern_web_base_class import GROWTH_DURATION_LIMITS  # noqa: E402

OUT_DIR = REPO_ROOT / "js_tests" / "fixtures"


# ---------------------------------------------------------------------------
# source_metadata.test.js — confidence_badge.html + source.html (+ source_editor.html via include)
# ---------------------------------------------------------------------------

SRC1 = {"id": "src1", "name": "ADEME 2024", "link": "https://ademe.fr"}
HYPOTHESIS = {"id": "hypothesis", "name": "e-footprint hypothesis", "link": ""}
USER_DATA = {"id": "user_data", "name": "user data", "link": ""}
AUTOMATIC_REPLACEMENT = {"id": "automatic_replacement", "name": "automatic replacement", "link": ""}
SENTINELS = [USER_DATA, HYPOTHESIS]


def metadata_field(web_id="Compute_cpu_cores", confidence=None, source=None, comment="", available_sources=()):
    return {
        "web_id": web_id,
        "metadata": {
            "confidence": confidence,
            "comment": comment,
            "source": source,
            "available_sources": list(available_sources),
        },
    }


# A value is either a single field dict or a list of field dicts (rendered
# back-to-back into one fixture, for tests that mount sibling fields).
SOURCE_METADATA_CASES = {
    "field_empty": metadata_field(),
    "field_high_no_source": metadata_field(confidence="high"),
    "field_src_listed": metadata_field(available_sources=[SRC1]),
    "field_src_selected_with_comment": metadata_field(source=SRC1, comment="vetted note", available_sources=[SRC1]),
    "field_unlisted_source": metadata_field(
        source={"id": "abc123", "name": "Internal", "link": ""},
        available_sources=[SRC1],
    ),
    "field_hypothesis_with_comment": metadata_field(source=HYPOTHESIS, comment="keep me", available_sources=SENTINELS),
    "field_src_with_sentinels": metadata_field(source=SRC1, available_sources=[SRC1, *SENTINELS]),
    "field_high_hypothesis": metadata_field(confidence="high", source=HYPOTHESIS, available_sources=SENTINELS),
    "field_high_automatic": metadata_field(confidence="high", source=AUTOMATIC_REPLACEMENT,
        comment="Replacement history", available_sources=[*SENTINELS, AUTOMATIC_REPLACEMENT]),
    "two_empty_fields": [metadata_field(web_id="FieldA"), metadata_field(web_id="FieldB")],
    "automatic_and_manual_fields": [
        metadata_field(web_id="FieldAutomatic", source=AUTOMATIC_REPLACEMENT,
                       available_sources=[USER_DATA, AUTOMATIC_REPLACEMENT]),
        metadata_field(web_id="FieldManual", source=USER_DATA,
                       available_sources=[USER_DATA, AUTOMATIC_REPLACEMENT]),
    ],
}


def render_metadata_field(field_ctx):
    web_id = field_ctx["web_id"]
    metadata = field_ctx["metadata"]
    return render_to_string(
        "model_builder/side_panels/dynamic_form_fields/confidence_badge.html",
        {
            "conf_dom_id": web_id,
            "conf_name_prefix": web_id,
            "conf_current": metadata["confidence"],
        },
    ) + render_to_string(
        "model_builder/side_panels/dynamic_form_fields/source.html",
        {
            "source_dom_id": web_id,
            "source_name_prefix": web_id,
            "source_meta_source": metadata["source"],
            "source_meta_comment": metadata["comment"],
            "source_meta_available": metadata["available_sources"],
        },
    )


# ---------------------------------------------------------------------------
# source_metadata.test.js — source_table_row_editor.html (in-form source editor)
# ---------------------------------------------------------------------------

ROW_EDITOR_AVAILABLE = [SRC1, USER_DATA]


def row_editor(prior_source, prior_comment="", available_sources=ROW_EDITOR_AVAILABLE):
    return {
        "prior_source": prior_source,
        "prior_comment": prior_comment,
        "available_sources": list(available_sources),
    }


ROW_EDITOR_CASES = {
    # priorId is in the available list (sentinel) — init keeps the select on it.
    "row_editor_listed_user_data": row_editor(prior_source=USER_DATA),
    # priorId is in the available list (a known source) — init keeps the select on it.
    "row_editor_listed_src1": row_editor(prior_source=SRC1),
    "row_editor_automatic": row_editor(
        prior_source=AUTOMATIC_REPLACEMENT, available_sources=[USER_DATA, AUTOMATIC_REPLACEMENT]),
    # priorId isn't in the available list — init flips the select to __custom__ + prefills name/link.
    "row_editor_unlisted_custom": row_editor(prior_source={"id": "abc123", "name": "Internal", "link": ""}),
}


def render_row_editor(case_ctx):
    src = case_ctx["prior_source"]
    eq = SimpleNamespace(
        web_id="row1",
        comment=case_ctx["prior_comment"],
        source=SimpleNamespace(id=src["id"], name=src["name"], link=src["link"]),
        modeling_obj_container=SimpleNamespace(efootprint_id="obj1"),
    )
    return render_to_string(
        "model_builder/result/source_table_row_editor.html",
        {
            "eq": eq,
            "field_name_prefix": "Server_compute",
            "available_sources": [
                SimpleNamespace(id=s["id"], name=s["name"], link=s["link"]) for s in case_ctx["available_sources"]
            ],
            "edit_object_url": "/edit/obj1/",
        },
    )


# ---------------------------------------------------------------------------
# source_metadata.test.js — source_table_row.html display cells
# ---------------------------------------------------------------------------

SOURCE_TABLE_ROW_CASES = {
    "source_table_row_listed_user_data": row_editor(prior_source=USER_DATA),
    "source_table_row_listed_src1": row_editor(prior_source=SRC1, prior_comment="old note"),
    "source_table_row_automatic": row_editor(prior_source=AUTOMATIC_REPLACEMENT),
}


def render_source_table_row(case_ctx):
    src = case_ctx["prior_source"]
    eq = SimpleNamespace(
        web_id="row1",
        label="compute",
        display_magnitude="12",
        display_unit="cpu_core",
        confidence=None,
        comment=case_ctx["prior_comment"],
        is_calculated=False,
        attr_name_in_mod_obj_container="compute",
        source=SimpleNamespace(id=src["id"], name=src["name"], link=src["link"]),
        modeling_obj_container=SimpleNamespace(
            efootprint_id="obj1",
            name="Server A",
            class_as_simple_str="Server",
        ),
    )
    return render_to_string(
        "model_builder/result/source_table_row.html",
        {"explainable_quantity": eq},
    )


# ---------------------------------------------------------------------------
# dict_count.test.js — dict_count.html
# ---------------------------------------------------------------------------


def dict_count_field(
    web_id, options, selected=None, count_label=None, ordered=False,
    min_items=0, min_count=0, strictly_positive=False,
):
    selected = selected or {}
    return {
        "web_id": web_id,
        "options": options,
        "selected_json": json.dumps(selected),
        "options_json": json.dumps(options),
        "count_label": count_label,
        "ordered": ordered,
        "min_items": min_items,
        "min_count": min_count,
        "strictly_positive": strictly_positive,
    }


DICT_COUNT_CASES = {
    "dict_count_two_options_empty": dict_count_field(
        web_id="EdgeDeviceGroup_edge_device_counts",
        options=[
            {"value": "device-1", "label": "Device 1"},
            {"value": "device-2", "label": "Device 2"},
        ],
    ),
    "dict_count_steps_preselected": dict_count_field(
        web_id="UsageJourney_uj_steps",
        options=[
            {"value": "step-browse", "label": "Browse"},
            {"value": "step-checkout", "label": "Checkout"},
            {"value": "step-search", "label": "Search"},
        ],
        selected={"step-search": 1, "step-browse": 2, "step-checkout": 0.5},
        count_label="Times per journey",
        ordered=True,
    ),
    "dict_count_required_journey": dict_count_field(
        web_id="UsagePattern_usage_journeys",
        options=[{"value": "journey-1", "label": "Journey 1"}],
        selected={"journey-1": 1},
        count_label="Journeys per pattern occurrence",
        min_items=1,
        strictly_positive=True,
    ),
    "dict_count_untrusted_label": dict_count_field(
        web_id="Test_counts",
        options=[{"value": "unsafe", "label": '<img src=x onerror="alert(1)">'}],
        selected={"unsafe": 1},
    ),
}


def render_dict_count(field_ctx):
    return render_to_string(
        "model_builder/side_panels/dynamic_form_fields/dict_count.html",
        {"field": field_ctx},
    )


SELECT_MULTIPLE_CASES = {
    "select_multiple_required_bundle": {
        "web_id": "EdgeUsagePattern_edge_usage_journeys",
        "label": "Edge usage journeys",
        "tooltip": None,
        "ordered": False,
        "min_items": 1,
        "selected": [{"value": "bundle-1", "label": "Bundle 1"}],
        "unselected": [{"value": "bundle-2", "label": "Bundle 2"}],
        "selected_json": json.dumps([{"value": "bundle-1", "label": "Bundle 1"}]),
        "unselected_json": json.dumps([{"value": "bundle-2", "label": "Bundle 2"}]),
    },
    "select_multiple_untrusted_label": {
        "web_id": "Test_values",
        "label": "Values",
        "tooltip": None,
        "ordered": False,
        "min_items": 0,
        "selected": [{"value": "unsafe", "label": '<img src=x onerror="alert(1)">'}],
        "unselected": [],
        "selected_json": json.dumps([{"value": "unsafe", "label": '<img src=x onerror="alert(1)">'}]),
        "unselected_json": "[]",
    },
}


def render_select_multiple(field_ctx):
    return render_to_string(
        "model_builder/side_panels/dynamic_form_fields/select_multiple.html",
        {"field": field_ctx},
    )


# ---------------------------------------------------------------------------
# inline_count.test.js — dict_entry_count_unlink.html
# ---------------------------------------------------------------------------

INLINE_COUNT_CASES = {
    "inline_count_autosave": {
        "entry_count": "2.5",
        "min_val": 0,
        "step": "any",
        "parent_name": "Test Journey",
        "parent_efootprint_id": "journey-1",
        "entry_efootprint_id": "step-1",
        "count_only": True,
    },
    "inline_count_strictly_positive": {
        "entry_count": "0.5",
        "min_val": 0,
        "strictly_positive": True,
        "step": "any",
        "parent_name": "Pattern",
        "parent_efootprint_id": "pattern-1",
        "entry_efootprint_id": "journey-1",
        "count_only": True,
    },
}


def render_inline_count(case_ctx):
    return render_to_string(
        "model_builder/object_cards/partials/dict_entry_count_unlink.html",
        case_ctx,
    )


# ---------------------------------------------------------------------------
# dynamic_forms.test.js — select_object.html
# ---------------------------------------------------------------------------

SELECTION_ATTRIBUTION = (
    "Research performed by Sasha Luccioni, Boris Gamazaychikov and Nidhal Jegham, within the GenAI Footprint "
    "Alliance, piloted by Publicis."
)

SELECT_OBJECT_CASES = {
    "select_object_with_attribution": {
        "web_id": "type_object_available",
        "has_selection_attribution": True,
        "options": [
            {"value": "StandardAPI", "label": "Standard API"},
            {"value": "VideoAPI", "label": "Video API", "attribution": SELECTION_ATTRIBUTION},
        ],
    },
}


def render_select_object(field_ctx):
    return render_to_string(
        "model_builder/side_panels/dynamic_form_fields/select_object.html",
        {"field": field_ctx},
    )


# ---------------------------------------------------------------------------
# dynamic_forms.test.js — select_str_input.html conditional catalog cascade
# ---------------------------------------------------------------------------

CONDITIONAL_SELECT_CASES = {
    "conditional_select_catalog": [
        {
            "web_id": "Cls_provider",
            "default": "openai",
            "selected": "openai",
            "options": [
                {"value": "openai", "label": "openai"},
                {"value": "google", "label": "google"},
            ],
        },
        {
            "web_id": "Cls_model_name",
            "default": "sora-2-pro",
            "selected": "sora-2-pro",
            "options": [],
        },
    ],
}


def render_select_str_input(field_ctx):
    return render_to_string(
        "model_builder/side_panels/dynamic_form_fields/select_str_input.html",
        {"field": field_ctx},
    )


# ---------------------------------------------------------------------------
# tour.test.js — onboarding/tour_steps.html (+ the canvas data-tour-target anchors)
# ---------------------------------------------------------------------------

# The real canvas markup is large; for the tour the only load-bearing part is the set of
# data-tour-target anchors tour.js resolves. Render the *real* tour_steps.html (so a step
# attribute rename fails the test) and wrap it in stand-in anchors mirroring the column ids.
_TOUR_TARGET_STANDIN = "".join(
    f'<div data-tour-target="{target}"></div>'
    for target in (
        "usage-journeys",
        "infrastructure",
        "edge-modeling",
        "usage-patterns",
        "results",
        "comparison",
        "help-menu",
    )
)


def render_tour_steps(case_ctx):
    from model_builder.adapters.ui_config.tour_steps import build_tour_steps

    steps_html = render_to_string(
        "model_builder/onboarding/tour_steps.html",
        {"tour_steps": build_tour_steps(is_blank=case_ctx["is_blank"]), "model_is_empty": case_ctx["is_blank"]},
    )
    return _TOUR_TARGET_STANDIN + steps_html


TOUR_CASES = {
    "tour_loaded": {"is_blank": False},
    "tour_blank": {"is_blank": True},
}


# ---------------------------------------------------------------------------
# model_builder_main.test.js — model_canvas_content.html sortable containers
# ---------------------------------------------------------------------------


def render_sortable_canvas(_case_ctx):
    def cards(prefix):
        return [
            SimpleNamespace(web_id=f"{prefix}-first", efootprint_id=f"{prefix}-first"),
            SimpleNamespace(web_id=f"{prefix}-second", efootprint_id=f"{prefix}-second"),
        ]

    slot_entry = {
        "ordered_usage_patterns": cards("up"),
        "ordered_usage_journeys": cards("uj"),
        "ordered_external_apis": cards("api"),
        "ordered_servers": cards("server"),
        "ordered_root_edge_device_groups": cards("group"),
        "ordered_ungrouped_edge_devices": cards("device"),
    }
    status = render_to_string(
        "model_builder/components/workspace_storage_status.html",
        {"data_status": SimpleNamespace(show_workspace_storage_warning=False), "oob": False},
    )
    canvas = render_to_string(
        "model_builder/components/model_canvas_content.html",
        {
            "slot_entry": slot_entry,
            "model_web": SimpleNamespace(creation_constraints={}),
            "slot_suffix": "",
            "is_active_canvas": True,
            "class_help_info": {},
        },
    )
    return status + '<div id="sidePanel"></div>' + canvas


SORTABLE_CANVAS_CASES = {"sortable_canvas_six_lists": {}}


# ---------------------------------------------------------------------------
# model_builder_main.test.js — card highlights on the full builder page (active + parked canvas)
# ---------------------------------------------------------------------------


def render_card_highlight_canvases(_case_ctx):
    """A step shared by two journeys holds job `job` and its prefix-sharing sibling `job-2`. The same
    model is added as a second slot (fresh system id, same object ids) and rendered parked. The expected
    card buttons per canonical web_id come from the wrappers, so a web_id format change fails the test."""
    from efootprint.abstract_modeling_classes.modeling_object import ModelingObject
    from efootprint.abstract_modeling_classes.source_objects import SourceValue
    from efootprint.api_utils.system_to_json import system_to_json
    from efootprint.constants.countries import country_generator, tz
    from efootprint.constants.units import u
    from efootprint.core.hardware.device import Device
    from efootprint.core.hardware.network import Network
    from efootprint.core.hardware.server import Server
    from efootprint.core.hardware.storage import Storage
    from efootprint.core.system import System
    from efootprint.core.usage.job import Job
    from efootprint.core.usage.usage_journey import UsageJourney
    from efootprint.core.usage.usage_journey_step import UsageJourneyStep
    from efootprint.core.usage.usage_pattern import UsagePattern
    from model_builder.adapters.repositories import InMemoryWorkspaceRepository
    from model_builder.adapters.ui_config.canvas_help_info import build_canvas_class_help_info
    from model_builder.adapters.views.views import build_workspace_slots
    from tests.fixtures.system_builders import create_hourly_usage

    ModelingObject._use_name_as_id = True
    try:
        server = Server.from_defaults("server", storage=Storage.from_defaults("storage"))
        job = Job.from_defaults("job", server=server)
        step = UsageJourneyStep.from_defaults("step", jobs=[job, Job.from_defaults("job-2", server=server)])
        journey = UsageJourney("journey 1", uj_steps=[step])
        usage_pattern = UsagePattern(
            "usage pattern",
            usage_journeys={journey: SourceValue(1 * u.dimensionless),
                            UsageJourney("journey 2", uj_steps=[step]): SourceValue(1 * u.dimensionless)},
            devices=[Device.from_defaults("device")], network=Network.from_defaults("network"),
            country=country_generator("country", "TST", SourceValue(100 * u.g / u.kWh), tz("Europe/Paris"))(),
            hourly_occurrences=create_hourly_usage())
        system = System("system", usage_patterns=[usage_pattern], edge_usage_patterns=[])
    finally:
        ModelingObject._use_name_as_id = False

    system_data = system_to_json(system, save_computed_state=False)
    workspace = InMemoryWorkspaceRepository(initial_data=system_data)
    workspace.add_slot(system_data)
    active, parked = build_workspace_slots(workspace)

    def card_buttons(model_web, efootprint_id):
        web_obj = model_web.get_web_object_from_efootprint_id(efootprint_id)
        return web_obj.web_id, [f"button-{card.web_id}" for card in web_obj.mirrored_cards]

    cases = {}
    for label, efootprint_id in (("nested job", job.id), ("mirrored step", step.id), ("root journey", journey.id)):
        canonical, buttons = card_buttons(active["model_web"], efootprint_id)
        cases[label] = {"canonical": canonical, "buttons": buttons,
                        "parked_buttons": card_buttons(parked["model_web"], efootprint_id)[1]}
    unknown_system = cases["nested job"]["canonical"].replace(f"sys-{system.id}-", "sys-unknown-system-", 1)
    cases["unknown system"] = {"canonical": unknown_system, "buttons": [], "parked_buttons": []}

    page = render_to_string("model_builder/model_builder_main.html", {
        "workspace_slots": [active, parked], "model_web": active["model_web"],
        "class_help_info": build_canvas_class_help_info()})
    return page + f'<script type="application/json" id="expected-highlight-ids">{json.dumps(cases)}</script>'


CARD_HIGHLIGHT_CASES = {"card_highlight_two_canvases": {}}


# ---------------------------------------------------------------------------
# weekly_pattern_builder.test.js — composite builder + weekly editor templates
# ---------------------------------------------------------------------------

WEEKLY_PATTERN_CASES = {
    "weekly_pattern_default": {
        "web_id": "RecurrentEdgeProcess_recurrent_compute_needed",
        "attr_name": "recurrent_compute_needed",
        "selected_builder": "constant",
        "show_builder_selector": True,
        "can_be_negative": False,
        "builders": [
            {
                "identifier": "constant",
                "label": "Constant value",
                "template_name": "recurrent_quantities_from_constant.html",
                "default": {"constant_value": "3", "constant_unit": "cpu_core"},
            },
            {
                "identifier": "weekly_pattern",
                "label": "Weekly pattern",
                "template_name": "recurrent_quantities_from_weekly_pattern.html",
                "default": {
                    "unit": "cpu_core",
                    "profiles": [
                        {"name": "weekday", "days": [0, 1, 2, 3, 4], "baseline": "3", "ranges": []},
                        {"name": "weekend", "days": [5, 6], "baseline": "3", "ranges": []},
                    ],
                },
            },
        ],
    },
}


def render_weekly_pattern(field_ctx):
    return (
        '<form id="sidePanelForm">'
        + render_to_string(
            "model_builder/side_panels/dynamic_form_fields/recurrent_timeseries_builder.html",
            {"field": field_ctx},
        )
        + '<button type="submit">Save</button></form>'
    )


HOURLY_PREVIEW_CASES = {
    "hourly_preview_default": {
        "web_id": "UsagePattern_hourly_occurrences",
        "attr_name": "hourly_occurrences",
        "default": {
            "start_date": "2025-01-01",
            "modeling_duration_value": "2",
            "modeling_duration_unit": "year",
            "initial_volume": "1000",
            "initial_volume_timespan": "month",
            "net_growth_rate_in_percentage": "10",
            "net_growth_rate_timespan": "year",
        },
        "subfields_ui_config": {"initial_volume": {"label": "Initial volume", "tooltip": None}},
        "duration_limits": GROWTH_DURATION_LIMITS,
    }
}


def render_hourly_preview(field_ctx):
    return (
        '<div id="sidePanelContent"><form id="sidePanelForm">'
        + render_to_string(
            "model_builder/side_panels/dynamic_form_fields/hourly_quantities_from_growth.html",
            {"field": field_ctx},
        )
        + "</form></div>"
        + render_to_string("model_builder/side_panels/timeseries_chart.html")
    )


TIMESERIES_PREVIEW_CASES = {
    "timeseries_preview_success": {
        "preview_id": "RecurrentEdgeProcess_recurrent_compute_needed__preview",
        "request_sequence": "2",
        "success": True,
        "status": "",
        "errors_json": "[]",
        "chart_config_json": json.dumps(
            {
                "type": "line",
                "data": {"labels": ["Mon 00:00", "Mon 01:00"], "datasets": [{"data": [1, 2]}]},
                "options": {"responsive": True},
            }
        ),
    },
    "timeseries_preview_error": {
        "preview_id": "RecurrentEdgeProcess_recurrent_compute_needed__preview",
        "request_sequence": "3",
        "success": False,
        "status": "Fix the highlighted errors to refresh the preview; the last valid chart is retained.",
        "errors_json": json.dumps(
            [{"path": "profiles[0].baseline", "code": "invalid_number", "message": "Invalid baseline."}]
        ),
        "chart_config_json": "",
        "chart_configs_json": "",
    },
    "timeseries_preview_hourly_success": {
        "preview_id": "UsagePattern_hourly_occurrences__preview",
        "request_sequence": "2",
        "success": True,
        "status": "",
        "errors_json": "[]",
        "chart_config_json": "",
        "chart_configs_json": json.dumps(
            {
                "month": {
                    "type": "bar",
                    "data": {"labels": ["2025-01", "2025-02"], "datasets": [{"data": [10, 20]}]},
                    "options": {"responsive": True},
                },
                "year": {
                    "type": "bar",
                    "data": {"labels": ["2025", "2026"], "datasets": [{"data": [30, 40]}]},
                    "options": {"responsive": True},
                },
            }
        ),
    },
}


def render_timeseries_preview(case_ctx):
    return render_to_string("model_builder/side_panels/timeseries_preview.html", case_ctx)


# ---------------------------------------------------------------------------
# support.test.js — support.html progressive-enhancement content
# ---------------------------------------------------------------------------

SUPPORT_CASES = {
    "support_panel_with_model": {
        "standalone": False,
        "has_saved_model": True,
        "download_model_url": "/model_builder/download-json/",
        "github_bug_url": "https://github.com/example/issues/new?title=bug",
        "github_feedback_url": "https://github.com/example/issues/new?title=feedback",
        "email_bug_url": "mailto:feedback@example.com?subject=bug",
        "email_feedback_url": "mailto:feedback@example.com?subject=feedback",
    },
}


def render_support(case_ctx):
    return render_to_string("model_builder/support.html", case_ctx)


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

def render_simplified_workspace(case):
    toolbar_context = {"model_web": {"creation_constraints": {"__results__": {"enabled": True}}}, **case}
    objects = []
    for owner, attrs in [("api", ["provider", "model"]), ("job", ["count"]), ("other", ["lifespan"])]:
        fields = []
        for attribute in attrs:
            dom_id = f"si-test-{owner}-{attribute}"
            dependencies = {"provider": ["si-test-api-model"], "model": ["si-test-job-count"]}
            fields.append({"address": {"object_id": owner, "attribute": attribute}, "dom_id": dom_id,
                           "editor": {"label": attribute.capitalize()}, "preview": "Current value",
                           "setting": {"included": False, "help": "Retained Help"},
                           "dependents": dependencies.get(attribute, [])})
        objects.append({"object_id": owner, "dom_id": f"si-test-object-{owner}", "name": owner.capitalize(),
                        "fields": fields, "selected_count": 0, "open": owner == "api"})
    return render_to_string("model_builder/simplified_inputs/workspace.html", {
        "system_id": "test", "slot": 0, "configure": case.get("configure", True),
        "title": "Title", "guidance": "Guidance",
        "groups": [{"object_type": "External API", "dom_id": "si-test-type-api", "objects": objects}]}) + render_to_string(
            "model_builder/simplified_inputs/exit_dialog.html") + (render_to_string(
            "model_builder/upload_download_reboot_model_tooltips.html", toolbar_context) if case.get("toolbar") else "")


def render_simplified_bookmark(field):
    return render_to_string("model_builder/simplified_inputs/bookmark.html", {"field": field})


def render_simplified_editor(case):
    field = {"dom_id": "si-test-server-lifespan", "address": {"object_id": "server", "attribute": "lifespan"},
             "editor": {"web_id": "si-test-server-lifespan-value", "input_type": "explainable_quantity",
                        "label": "Lifespan", "default": 5, "step": 1, "unit": "year",
                        "metadata": metadata_field(source=HYPOTHESIS, comment="Preserve comment")["metadata"]}}
    context = {"quick_total": "20 kg", "model_web": {"creation_constraints": {"__results__": {"enabled": True}}}}
    context.update(case)
    return (
        render_to_string("model_builder/simplified_inputs/editor.html", {"field": field, "outcome": case.get("outcome")})
        + render_to_string("model_builder/components/results_bar_button.html", context)
        + render_to_string("model_builder/upload_download_reboot_model_tooltips.html", context)
    )


def render_simplified_creation(object_type):
    from model_builder.adapters.forms.form_context_builder import FormContextBuilder
    from model_builder.adapters.repositories import InMemorySystemRepository
    from model_builder.domain.efootprint_to_web_mapping import EFOOTPRINT_CLASS_STR_TO_WEB_CLASS_MAPPING
    from model_builder.domain.entities.web_core.model_web import ModelWeb
    from model_builder.domain.reference_data import DEFAULT_SYSTEM_DATA

    model = ModelWeb(InMemorySystemRepository(initial_data=DEFAULT_SYSTEM_DATA))
    web_class = EFOOTPRINT_CLASS_STR_TO_WEB_CLASS_MAPPING[object_type]
    context = FormContextBuilder(model).build_creation_context(web_class, object_type)
    return render_to_string(f"model_builder/side_panels/add/{web_class.add_template}", context)


SIMPLIFIED_BOOKMARK_CASES = {
    "simplified_bookmarks": [
        {"address": {"object_id": "api", "attribute": attribute}, "attribute": attribute,
         "dom_id": f"bookmark-api-{attribute}",
         "setting": {"included": False, "help": "Old saved help"}, "required_by": None}
        for attribute in ("provider", "model_name")
    ],
    "simplified_bookmark_empty": {
        "address": {"object_id": "storage", "attribute": "storage_capacity"}, "attribute": "storage_capacity",
        "dom_id": "bookmark-storage-capacity",
        "setting": {"included": False, "help": ""}, "required_by": None},
}


OPTIONAL_QUANTITY_CASES = {
    "optional_quantity_fixed": {"web_id": "Server_fixed_nb_of_instances", "default": "3", "step": "1",
        "unit": "concurrent", "hide_unit": True, "empty_controller_id": "Server_server_type",
        "empty_controller_value": "on-premise", "empty_only_for": ["autoscaling", "serverless"]},
}


def render_optional_quantity(field):
    controller = render_to_string("model_builder/side_panels/dynamic_form_fields/select_str_input.html", {"field": {
        "web_id": "Server_server_type", "selected": "on-premise", "options": [
            {"label": "On premise", "value": "on-premise"}, {"label": "Autoscaling", "value": "autoscaling"},
            {"label": "Serverless", "value": "serverless"}]}})
    quantity = render_to_string("model_builder/side_panels/dynamic_form_fields/optional_explainable_quantity.html",
                               {"field": field})
    return f"<form>{controller}{quantity}</form>"


# ---------------------------------------------------------------------------
# object_library.test.js — side_panels/object_library.html
# ---------------------------------------------------------------------------

def library_entry(name):
    return {"name": name, "class_label": "Server", "values": [], "sources": [], "parts": []}


OBJECT_LIBRARY_CASES = {
    "object_library_panel": {
        "header_name": "Object library",
        "file_name": "team-hardware.json",
        "kinds": [
            {"id": "servers", "label": "Servers", "count": 2,
             "entries": [library_entry("Team database server"), library_entry("Team GPU server")]},
            {"id": "edge-devices", "label": "Edge devices", "count": 1, "entries": [library_entry("Store kiosk")]},
        ],
    },
}


def render_object_library(case_ctx):
    return render_to_string("model_builder/side_panels/object_library.html", case_ctx)


def render_toolbar(case):
    return render_to_string("model_builder/upload_download_reboot_model_tooltips.html", {
        "model_web": {"creation_constraints": {"__results__": {"enabled": True}}}, **case})


GROUPS = [
    ({"toolbar_ai": {"AI_BOOTSTRAP_AVAILABLE": True}, "toolbar_without_ai": {},
      "toolbar_workspace": {"AI_BOOTSTRAP_AVAILABLE": True, "workspace_slots": [{}, {}]}}, render_toolbar),
    ({"input_repair_notices": {"notice_text": "Job A: Resolution changed to 480p. — "
        "Job B: <script>unsafe()</script> & resolution changed to 480p."}},
     lambda context: render_to_string("model_builder/components/input_repair_notices.html", context)),
    (OPTIONAL_QUANTITY_CASES, render_optional_quantity),
    ({"simplified_editor": {}, "simplified_editor_saved": {"outcome": "saved"}}, render_simplified_editor),
    ({"simplified_configure": {}, "simplified_saved": {"configure": False},
      "simplified_configure_export": {"toolbar": True},
      "simplified_configure_workspace": {"toolbar": True, "workspace_slots": [{}, {}]}},
     render_simplified_workspace),
    (SIMPLIFIED_BOOKMARK_CASES, render_simplified_bookmark),
    ({"simplified_create_server": "Server", "simplified_create_edge_device": "EdgeDeviceBase"}, render_simplified_creation),
    (SOURCE_METADATA_CASES, render_metadata_field),
    (ROW_EDITOR_CASES, render_row_editor),
    (SOURCE_TABLE_ROW_CASES, render_source_table_row),
    (DICT_COUNT_CASES, render_dict_count),
    (SELECT_MULTIPLE_CASES, render_select_multiple),
    (INLINE_COUNT_CASES, render_inline_count),
    (SELECT_OBJECT_CASES, render_select_object),
    (CONDITIONAL_SELECT_CASES, render_select_str_input),
    (TOUR_CASES, render_tour_steps),
    (SORTABLE_CANVAS_CASES, render_sortable_canvas),
    (CARD_HIGHLIGHT_CASES, render_card_highlight_canvases),
    (WEEKLY_PATTERN_CASES, render_weekly_pattern),
    (HOURLY_PREVIEW_CASES, render_hourly_preview),
    (TIMESERIES_PREVIEW_CASES, render_timeseries_preview),
    (SUPPORT_CASES, render_support),
    (OBJECT_LIBRARY_CASES, render_object_library),
]


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    total = 0
    for cases, render in GROUPS:
        for name, spec in cases.items():
            fields = spec if isinstance(spec, list) else [spec]
            html = "".join(render(f) for f in fields)
            (OUT_DIR / f"{name}.html").write_text(html, encoding="utf-8")
            total += 1
    print(f"Wrote {total} fixtures to {OUT_DIR.relative_to(REPO_ROOT)}/")


if __name__ == "__main__":
    main()
