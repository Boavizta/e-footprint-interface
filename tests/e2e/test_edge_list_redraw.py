"""What a redraw of the edge lists keeps in the browser, served by the test's own process."""
from copy import deepcopy

import pytest
from efootprint.api_utils.system_to_json import system_to_json
from efootprint.builders.hardware.edge.edge_appliance import EdgeAppliance
from efootprint.core.hardware.edge.edge_device_group import EdgeDeviceGroup
from efootprint.core.hardware.server import Server
from efootprint.core.hardware.storage import Storage
from playwright.sync_api import TimeoutError as PlaywrightTimeoutError

from comprehension_harness.python.declare import reproduces
from tests.e2e.conftest import load_system_dict_into_browser
from tests.e2e.pages.components.object_card import ObjectCard
from tests.e2e.utils import EMPTY_SYSTEM_DICT, add_only_update, in_process_page, wait_for_htmx_idle

pytestmark = [pytest.mark.e2e, pytest.mark.django_db(transaction=True), pytest.mark.usefixtures("isolated_bootstrap")]

SERVERS = ("Blue server", "Green server")
GROUPS = ("Rack", "Shelf")
DEVICES = ("Camera", "Gateway", "Kiosk", "Spare A", "Spare B", "Added")


@pytest.fixture
def page(transactional_db, browser_name, browser_type_launch_args):
    # Tall enough to show both ends of a drag.
    with in_process_page(browser_name, browser_type_launch_args, viewport={"width": 1600, "height": 1800}) as page:
        yield page


@pytest.fixture(scope="session")
def base_url(live_server):
    return live_server.url


@pytest.fixture
def edge_model_builder(model_builder_page):
    """Two servers, the group Rack and five devices of no group: no redraw of the lists redraws the whole canvas."""
    system_data = deepcopy(EMPTY_SYSTEM_DICT)
    for root in [*(Server.from_defaults(name, storage=Storage.from_defaults(f"Disk {name[0]}")) for name in SERVERS),
                 EdgeDeviceGroup("Rack"), *(EdgeAppliance.from_defaults(name) for name in DEVICES if name != "Added")]:
        add_only_update(system_data, system_to_json(root, save_computed_state=False))
    return load_system_dict_into_browser(model_builder_page, system_data)


def _order(builder, slot, names):
    """Those of `names` a model's canvas holds, shown or hidden, in its order: one as often as it has a card."""
    cards = builder.page.locator(f"[data-model-canvas='{slot}'] .model-builder-card button[id^='button-']")
    return ", ".join(name for name in map(str.strip, cards.all_text_contents()) if name in names)


def _card(builder, name):
    return builder.canvas.locator(".model-builder-card").filter(has_text=name)


def _drag_above(builder, name, target_name):
    """Drag a card of the shown canvas above another, and say whether the browser saved an order."""
    source, target = _card(builder, name).bounding_box(), _card(builder, target_name).bounding_box()
    mouse = builder.page.mouse
    try:
        with builder.page.expect_response(lambda response: "save-card-order" in response.url):
            mouse.move(source["x"] + 4, source["y"] + source["height"] / 2)
            mouse.down()
            mouse.move(source["x"] + 8, source["y"] + source["height"] / 2, steps=5)
            # Straight to the target: a card passed on the way would move too, and hold the drag while it does.
            mouse.move(target["x"] + 4, target["y"] + 12)
            mouse.move(target["x"] + 4, target["y"] + 4, steps=15)
            mouse.up()
    except PlaywrightTimeoutError:
        return "not saved"
    wait_for_htmx_idle(builder.page)
    return "saved"


def _delete(builder, name):
    ObjectCard(_card(builder, name)).click_edit_button()
    builder.side_panel.click_delete_button()
    builder.side_panel.confirm_delete()
    wait_for_htmx_idle(builder.page)


def _reload(builder):
    builder.page.reload()
    builder.canvas.wait_for(state="visible")
    wait_for_htmx_idle(builder.page)


@reproduces("bug-fixes-2026-10#edge-lists-keep-their-elements: after a redraw of the edge lists their cards are still "
            "dragged and saved, each model's in its own canvas")
def test_a_redraw_of_the_edge_lists_keeps_their_drag_and_their_canvas(edge_model_builder):
    builder, seen = edge_model_builder, {}

    # One model: the order a drag gave outlives a redraw, and so does the drag.
    _drag_above(builder, "Kiosk", "Camera")
    _delete(builder, "Spare A")
    seen["order after a deletion"] = _order(builder, 0, DEVICES)
    drag = _drag_above(builder, "Gateway", "Kiosk")
    _reload(builder)
    seen["then a drag and a reload"] = f"{drag}: {_order(builder, 0, DEVICES)}"

    panel = builder.click_add_edge_device_group()
    panel.fill_field("EdgeDeviceGroup_name", "Shelf")
    panel.submit_and_wait_for_close()
    seen["groups after a creation"] = _order(builder, 0, GROUPS)
    seen["then a drag"] = f"{_drag_above(builder, 'Shelf', 'Rack')}: {_order(builder, 0, GROUPS)}"

    # Two models, the first redrawn: a server dragged in the second leaves its devices the order they had.
    builder.add_model_by_duplication()
    _drag_above(builder, "Spare B", _order(builder, 1, DEVICES).split(", ")[0])
    second_order = _order(builder, 1, DEVICES)
    builder.switch_to_model(0)
    _delete(builder, "Spare B")
    builder.switch_to_model(1)
    server_drag = _drag_above(builder, "Green server", "Blue server")
    _reload(builder)
    kept = _order(builder, 1, DEVICES) == second_order
    seen["second model's device order"] = f"server drag {server_drag}, {'kept' if kept else 'lost'}"

    # The first redrawn again: a device added to the second, then a redraw there, leave the first as it is.
    builder.switch_to_model(0)
    _delete(builder, "Kiosk")
    builder.switch_to_model(1)
    panel = builder.click_add_edge_device()
    panel.select_object_type("EdgeAppliance")
    panel.fill_field("EdgeAppliance_name", "Added")
    panel.submit_and_wait_for_close()
    seen["device added to the second"] = [f"model {slot}" for slot in (0, 1) if _order(builder, slot, ("Added",))]
    _delete(builder, "Gateway")
    seen["then a redraw there"] = [f"model {slot}" for slot in (0, 1) if _order(builder, slot, ("Added",))]
    seen["first model's devices"] = _order(builder, 0, DEVICES)

    assert seen == {
        "order after a deletion": "Kiosk, Camera, Gateway, Spare B",
        "then a drag and a reload": "saved: Gateway, Kiosk, Camera, Spare B",
        "groups after a creation": "Rack, Shelf",
        "then a drag": "saved: Shelf, Rack",
        "second model's device order": "server drag saved, kept",
        "device added to the second": ["model 1"],
        "then a redraw there": ["model 1"],
        "first model's devices": "Gateway, Camera",
    }
