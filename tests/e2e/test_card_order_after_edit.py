"""The order of the cards that a drag saves once an edit has redrawn some of them, in a server of the test's process."""
import pytest
from efootprint.abstract_modeling_classes.source_objects import SourceValue
from efootprint.api_utils.system_to_json import system_to_json
from efootprint.builders.external_apis.ecologits.ecologits_video_external_api import EcoLogitsVideoGenExternalAPI
from efootprint.builders.hardware.edge.edge_appliance import EdgeAppliance
from efootprint.constants.countries import Countries
from efootprint.constants.units import u
from efootprint.core.hardware.device import Device
from efootprint.core.hardware.edge.edge_device import EdgeDevice
from efootprint.core.hardware.edge.edge_device_group import EdgeDeviceGroup
from efootprint.core.hardware.edge.edge_storage import EdgeStorage
from efootprint.core.hardware.network import Network
from efootprint.core.hardware.server import Server
from efootprint.core.hardware.storage import Storage
from efootprint.core.system import System
from efootprint.core.usage.job import Job
from efootprint.core.usage.usage_journey import UsageJourney
from efootprint.core.usage.usage_journey_step import UsageJourneyStep
from efootprint.core.usage.usage_pattern import UsagePattern

from comprehension_harness.python.declare import planned_test, reproduces
from tests.e2e.conftest import load_system_dict_into_browser
from tests.e2e.utils import add_only_update, click_and_wait_for_htmx, in_process_page, wait_for_htmx_idle
from tests.fixtures.system_builders import create_hourly_usage

pytestmark = [pytest.mark.e2e, pytest.mark.django_db(transaction=True), pytest.mark.usefixtures("isolated_bootstrap")]

KIND_OF_LIST = {"up-list": "pattern", "uj-list": "journey", "external-api-list": "API", "server-list": "server",
                "edge-device-groups-list": "group", "edge-devices-list": "device"}


@pytest.fixture
def page(transactional_db, browser_name, browser_type_launch_args):
    # Tall enough to show both ends of a drag.
    with in_process_page(browser_name, browser_type_launch_args, viewport={"width": 1600, "height": 2400}) as page:
        yield page


@pytest.fixture(scope="session")
def base_url(live_server):
    return live_server.url


def _two_cards_a_list():
    """A first and a second card in each list, in this order, and a third server. The journeys share a
    step, and each has one of its own: a journey that holds every step is redrawn when another is edited. Each group
    holds a device, as one that holds none comes last: the second one's has a storage, whose edit redraws the group's
    card and not the edge lists. No edit of a name here redraws the whole canvas."""
    servers = [Server.from_defaults(f"{rank} server", storage=Storage.from_defaults(f"Disk {rank}"))
               for rank in ("First", "Second", "Third")]
    job = Job.from_defaults("Job", server=servers[0])
    step = UsageJourneyStep.from_defaults("Shared step", jobs=[job])
    journeys = [UsageJourney(f"{rank} journey", uj_steps=[
        step, UsageJourneyStep.from_defaults(f"Step of the {rank.lower()}", jobs=[job])])
                for rank in ("First", "Second")]
    network, device = Network.from_defaults("Network"), Device.from_defaults("Laptop")
    system = System("Card order", edge_usage_patterns=[], usage_patterns=[
        UsagePattern(f"{rank} pattern", usage_journeys={journeys[0]: SourceValue(1 * u.dimensionless)},
                     devices=[device], network=network, country=Countries.FRANCE(),
                     hourly_occurrences=create_hourly_usage()) for rank in ("First", "Second")])
    sensor = EdgeDevice.from_defaults("Grouped sensor", components=[EdgeStorage.from_defaults("Grouped storage")])
    data = {**system_to_json(system, save_computed_state=False)}
    for root in [*journeys, *servers,
                 *(EcoLogitsVideoGenExternalAPI.from_defaults(f"{rank} API") for rank in ("First", "Second")),
                 *(EdgeDeviceGroup(f"{rank} group", edge_device_counts={member: SourceValue(1 * u.dimensionless)})
                   for rank, member in (("First", EdgeAppliance.from_defaults("Grouped kiosk")), ("Second", sensor))),
                 *(EdgeAppliance.from_defaults(f"{rank} device") for rank in ("First", "Second"))]:
        add_only_update(data, system_to_json(root, save_computed_state=False))
    return data


def _orders(builder):
    """The first word of the cards' names, list by list: an edit keeps it."""
    return builder.page.evaluate("""lists => Object.fromEntries(lists.map(list => [list,
        [...document.querySelectorAll(`#${list} .model-builder-card button[id^='button-']`)]
            .filter(button => button.closest(".model-builder-card").querySelector("button[id^='button-']") === button)
            .map(button => button.textContent.trim().split(" ")[0]).join(", ")]))""", list(KIND_OF_LIST))


def _drag_above(builder, name, target_name):
    """Drag a card above another and wait for the order to be saved."""
    cards = builder.canvas.locator(".model-builder-card")
    source, target = cards.filter(has_text=name), cards.filter(has_text=target_name)
    mouse = builder.page.mouse
    with builder.page.expect_response(lambda response: "save-card-order" in response.url):
        # A hover waits until the card no longer moves.
        source.hover(position={"x": 4, "y": source.bounding_box()["height"] / 2})
        box, target_box = source.bounding_box(), target.bounding_box()
        mouse.down()
        mouse.move(box["x"] + 8, box["y"] + box["height"] / 2, steps=5)
        mouse.move(target_box["x"] + 4, target_box["y"] + 12)
        mouse.move(target_box["x"] + 4, target_box["y"] + 4, steps=15)
        mouse.up()
    wait_for_htmx_idle(builder.page)


def _rename(builder, name):
    """Add a word to an object's name in its panel, unfolding the cards that hide its button."""
    button = builder.canvas.locator("button[id^='button-']").filter(has_text=name).first
    folded = button.locator("xpath=ancestor::*[contains(@class, 'accordion-collapse')]").evaluate_all(
        "elements => elements.filter(element => !element.classList.contains('show')).map(element => element.id)")
    for element_id in folded:
        builder.canvas.locator(f"[data-bs-target='#{element_id}']").click()
    click_and_wait_for_htmx(builder.page, button)
    wait_for_htmx_idle(builder.page)
    builder.page.locator("#sidePanel input[id$='_name']").first.fill(f"{name} renamed")
    builder.side_panel.submit_and_wait_for_close()
    button.filter(has_text=f"{name} renamed").wait_for(state="attached")


@reproduces("bug-fixes-2026-10#redrawn-cards-keep-their-id: a drag after an edit saves the place of every card, those "
            "the edit redrew included")
def test_a_drag_after_an_edit_saves_the_place_of_every_card(model_builder_page):
    builder, data = model_builder_page, _two_cards_a_list()

    def misplaced_after(renamed, dragged=None, target=None, **placed):
        """Put the second card of each list first, rename, drag, reload. The lists whose order is then not the one the
        drags gave: `placed` for a kind of card, the second card first for another."""
        load_system_dict_into_browser(builder, data)
        for kind in KIND_OF_LIST.values():
            _drag_above(builder, f"Second {kind}", f"First {kind}")
        for name in renamed:
            _rename(builder, name)
        if dragged:
            _drag_above(builder, dragged, target)
        builder.page.reload()
        builder.canvas.wait_for(state="visible")
        wait_for_htmx_idle(builder.page)
        placed = {"server": "Second, First, Third", **placed}
        return [f"{KIND_OF_LIST[list_id]}: {order}" for list_id, order in _orders(builder).items()
                if order != placed.get(KIND_OF_LIST[list_id], "Second, First")]

    one_a_list = ["Second pattern", "Second journey", "Second API", "Second server", "Grouped storage", "Second device"]
    third_server = {"dragged": "Third server", "target": "First server", "server": "Second, Third, First"}
    seen = {
        "a drag, no edit": misplaced_after([], **third_server),
        "an edit in each list, no drag": misplaced_after(one_a_list),
        "an edit in each list, then a drag": misplaced_after(one_a_list, **third_server),
        "an edit of the journeys' step, then a drag": misplaced_after(["Shared step"], **third_server),
        "a journey renamed, then dragged": misplaced_after(
            ["First journey"], "First journey", "Second journey", journey="First, Second"),
    }

    assert seen == {
        "a drag, no edit": [],
        "an edit in each list, no drag": [],
        "an edit in each list, then a drag": [],
        "an edit of the journeys' step, then a drag": [],
        "a journey renamed, then dragged": [],
    }


@planned_test("bug-fixes-2026-10#redrawn-cards-keep-their-id: an unfolded server is still unfolded once its rename "
              "has redrawn it")
def test_an_unfolded_server_is_still_unfolded_once_renamed():
    pass
