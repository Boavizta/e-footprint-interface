"""Renderer registry for `OobRegion` descriptors emitted by domain hooks.

Each renderer takes `(model_web, params_dict)` and returns an HTML string containing one
or more `hx-swap-oob` elements. `render_oob_regions` deduplicates and concatenates them.
"""
from typing import Callable, Dict, Iterable

from django.template.loader import render_to_string

from model_builder.adapters.card_order import ordered_card_lists
from model_builder.domain.oob_region import OobRegion
from model_builder.narrate import planned


def _render_edge_device_lists(model_web, params) -> str:
    del params
    planned("bug-fixes-2026-10#edge-lists-keep-their-elements:inner-swap",
            "Each list's inner HTML is swapped, its wrapper left with no id and no class, and the classes variable "
            "goes.",
            lambda: {"slot": getattr(model_web.repository, "slot", 0)})
    classes = "list-group d-flex flew-column w-75 ms-25"
    context = {"model_web": model_web, "slot_entry": ordered_card_lists(model_web)}
    groups_html = render_to_string(
        "model_builder/object_cards/partials/root_edge_device_groups_list.html",
        context,
    )
    devices_html = render_to_string(
        "model_builder/object_cards/partials/ungrouped_edge_devices_list.html",
        context,
    )
    return (
        f"<div id='edge-device-groups-list' class='{classes}' "
        f"hx-swap-oob='outerHTML:#edge-device-groups-list'>{groups_html}</div>"
        f"<div id='edge-devices-list' class='{classes}' "
        f"hx-swap-oob='outerHTML:#edge-devices-list'>{devices_html}</div>"
    )


def render_card_swap(card) -> str:
    planned("bug-fixes-2026-10#redrawn-cards-keep-their-id:card-swap",
            "Renders the card's template with its web id as swapped_card_id, so that its root alone carries the swap.")
    raise NotImplementedError("planned: bug-fixes-2026-10#redrawn-cards-keep-their-id")


def _render_edge_journeys(model_web, params) -> str:
    planned("bug-fixes-2026-10#links-follow-moved-cards:region",
            "Sends each edge usage journey's card, drawn by `render_card_swap`.")
    raise NotImplementedError("planned: bug-fixes-2026-10#links-follow-moved-cards")


def _render_dict_membership_section(model_web, params) -> str:
    from model_builder.adapters.forms.form_context_builder import FormContextBuilder

    object_id = params["object_id"]
    web_obj = model_web.get_web_object_from_efootprint_id(object_id)
    context = FormContextBuilder.build_dict_membership_section_context(web_obj)
    section_html = render_to_string(
        "model_builder/side_panels/edit/dict_membership_section.html", context)
    return f"<div hx-swap-oob='outerHTML:#dict-membership-section-{object_id}'>{section_html}</div>"


def _render_list_membership_section(model_web, params) -> str:
    from model_builder.adapters.forms.form_context_builder import FormContextBuilder

    object_id = params["object_id"]
    web_obj = model_web.get_web_object_from_efootprint_id(object_id)
    context = FormContextBuilder.build_list_membership_section_context(web_obj)
    section_html = render_to_string(
        "model_builder/side_panels/edit/list_membership_section.html", context)
    return f"<div hx-swap-oob='outerHTML:#list-membership-section-{object_id}'>{section_html}</div>"


def _render_model_canvas(model_web, params) -> str:
    del params
    from model_builder.adapters.ui_config.canvas_help_info import build_canvas_class_help_info
    # @planned bug-fixes-2026-10#edge-lists-keep-their-elements The comment says that htmx swaps every match, and that
    # this slot's canvas alone has the id.

    # A mutation always targets the active slot's repository, so the canvas to refresh is the active
    # slot's. HTMX OOB resolves first-match-by-id, so emitting #model-canva-{active} is what keeps a
    # mutation on the active model from landing in the parked canvas.
    slot = getattr(model_web.repository, "slot", 0)
    # The active canvas always carries the canonical (unsuffixed) structural ids; a mutation only ever
    # targets the active slot, so this re-render is the active canvas (slot_suffix="", is_active=True).
    content = render_to_string(
        "model_builder/components/model_canvas_content.html",
        {"model_web": model_web, "class_help_info": build_canvas_class_help_info(),
         "slot_suffix": "", "is_active_canvas": True, "slot_entry": ordered_card_lists(model_web)})
    return (f"<div id='model-canva-{slot}' class='d-flex flex-row' "
            f"hx-swap-oob='innerHTML:#model-canva-{slot}'>{content}</div>")


def build_quick_total_context(model_web):
    constraint = model_web.creation_constraints["__results__"]
    return str(model_web.system.total_footprint.sum()) if constraint["enabled"] else ""


def _render_results_buttons(model_web, params) -> str:
    del params
    context = {"model_web": model_web, "oob": True, "quick_total": build_quick_total_context(model_web)}
    bar_html = render_to_string(
        "model_builder/components/results_bar_button.html", context)
    toolbar_html = render_to_string(
        "model_builder/components/show_results_toolbar_button.html", context)
    return bar_html + toolbar_html


def _render_edge_modeling_toggle(model_web, params) -> str:
    from django.conf import settings
    del params
    return render_to_string(
        "model_builder/components/edge_modeling_toggle.html",
        {"model_web": model_web, "oob": True,
         "EDGE_MODELING_DOC_URL": getattr(settings, "EDGE_MODELING_DOC_URL", "")},
    )


# @planned bug-fixes-2026-10#links-follow-moved-cards The renderers gain edge_journeys, drawn by
# `_render_edge_journeys`, and model_canvas contains that region.

OOB_REGION_RENDERERS: Dict[str, Callable] = {
    "edge_device_lists": _render_edge_device_lists,
    "edge_modeling_toggle": _render_edge_modeling_toggle,
    "dict_membership_section": _render_dict_membership_section,
    "list_membership_section": _render_list_membership_section,
    "model_canvas": _render_model_canvas,
    "results_buttons": _render_results_buttons,
}

# Maps a region key to the set of region keys whose DOM targets live entirely inside it.
# When both a container and one of its contained regions are emitted, rendering the
# contained region is redundant (and in practice harmful — duplicated subtrees in the
# swap fragment can trigger stale Bootstrap handlers on detached nodes).
REGION_CONTAINS: Dict[str, set] = {
    "model_canvas": {"edge_device_lists"},
}


def oob_regions_cover_all_cards(regions: Iterable[OobRegion]) -> bool:
    """True when the given regions already re-render every object card on the canvas.

    Callers use this to skip redundant per-card outerHTML swaps they would otherwise
    emit inline (the canvas innerHTML swap covers them).
    """
    return any(getattr(r, "key", None) == "model_canvas" for r in regions)


def render_oob_regions(model_web, regions: Iterable[OobRegion]) -> str:
    regions = list(regions)
    present_keys = {r.key for r in regions}
    contained_keys = {k for key in present_keys for k in REGION_CONTAINS.get(key, set())}
    seen = set()
    html = ""
    for region in regions:
        if region in seen or region.key in contained_keys:
            continue
        seen.add(region)
        html += OOB_REGION_RENDERERS[region.key](model_web, region.params_dict)
    return html
