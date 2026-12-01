"""The line to an edge device, after a change of the edge lists, in a server of the test's own process."""
import pytest
from efootprint.abstract_modeling_classes.source_objects import SourceValue
from efootprint.api_utils.system_to_json import system_to_json
from efootprint.builders.hardware.edge.edge_computer import EdgeComputer
from efootprint.builders.usage.edge.recurrent_edge_process import RecurrentEdgeProcess
from efootprint.constants.units import u
from efootprint.core.hardware.edge.edge_device import EdgeDevice
from efootprint.core.hardware.edge.edge_device_group import EdgeDeviceGroup
from efootprint.core.hardware.edge.edge_storage import EdgeStorage
from efootprint.core.usage.edge.edge_function import EdgeFunction
from efootprint.core.usage.edge.edge_usage_journey import EdgeUsageJourney
from playwright.sync_api import TimeoutError as PlaywrightTimeoutError

from comprehension_harness.python.declare import reproduces
from tests.e2e.conftest import load_system_dict_into_browser
from tests.e2e.utils import EMPTY_SYSTEM_DICT, click_and_wait_for_htmx, in_process_page, wait_for_htmx_idle

pytestmark = [pytest.mark.e2e, pytest.mark.django_db(transaction=True), pytest.mark.usefixtures("isolated_bootstrap")]

# Whether a drawn line starts in the journeys' column and ends where a line to the device should: at the middle of
# the left edge of its card, or of the group's card that hides it. Read on the drawn paths, not on the script's lines.
LINE_REACHES = """name => {
    const cards = ".group-entry, .model-builder-card";
    const button = [...document.querySelectorAll("#server-container button[id^='button-']")]
        .find(candidate => candidate.textContent.includes(name));
    let card = button?.closest(cards);
    while (card && !card.getClientRects().length) card = card.parentElement.closest(cards);
    if (!card) return false;
    const target = card.getBoundingClientRect();
    const journeys = document.getElementById("usage-journey-container").getBoundingClientRect();
    return [...document.querySelectorAll("svg.leader-line")].some(line => {
        const path = line.querySelector("path");
        const start = path.getPointAtLength(0), end = path.getPointAtLength(path.getTotalLength());
        return start.x - window.scrollX < journeys.right && Math.abs(end.x - window.scrollX - target.left) < 10
            && Math.abs(end.y - window.scrollY - target.top - target.height / 2) < 10;
    });
}"""


@pytest.fixture
def page(transactional_db, browser_name, browser_type_launch_args):
    with in_process_page(browser_name, browser_type_launch_args, viewport={"width": 1400, "height": 1400}) as page:
        yield page


@pytest.fixture(scope="session")
def base_url(live_server):
    return live_server.url


def linked_devices():
    """A rack that holds a used computer, an unused one and a shelf with a used computer; an empty annex; a used
    computer and an unused sensor that no group holds. The needs of one edge function use the three."""
    def computer(name):
        return EdgeComputer.from_defaults(name, storage=EdgeStorage.from_defaults(f"{name} storage"))

    def once(*members):
        return {member: SourceValue(1 * u.dimensionless) for member in members}

    racked, shelved, loose = computer("Racked PC"), computer("Shelved PC"), computer("Loose PC")
    edge_function = EdgeFunction("Edge function", recurrent_server_needs=[], recurrent_edge_device_needs=[
        RecurrentEdgeProcess.from_defaults(f"Need {device.name}", edge_device=device)
        for device in (racked, shelved, loose)])
    shelf = EdgeDeviceGroup("Shelf", edge_device_counts=once(shelved))
    roots = [EdgeUsageJourney.from_defaults("Edge usage journey", edge_functions=[edge_function]),
             EdgeDeviceGroup("Rack", sub_group_counts=once(shelf),
                             edge_device_counts=once(racked, computer("Member PC"))),
             EdgeDeviceGroup("Annex"), EdgeDevice.from_defaults("Spare sensor", components=[])]
    data = {**EMPTY_SYSTEM_DICT}
    for root in roots:
        for class_name, objects in system_to_json(root, save_computed_state=False).items():
            data[class_name] = {**data.get(class_name, {}), **objects} if isinstance(objects, dict) else objects
    return data


def open_card(builder, name):
    """Open the panel of a card of the infrastructure column, unfolding the rack when it hides the card."""
    button = builder.page.locator("#server-container button[id^='button-']", has_text=name).first
    if not button.is_visible():
        builder.get_edge_device_group_card("Rack").open_accordion()
    click_and_wait_for_htmx(builder.page, button)
    wait_for_htmx_idle(builder.page)


def delete(builder, name):
    open_card(builder, name)
    builder.side_panel.click_delete_button()
    builder.side_panel.confirm_delete()


def unlink(builder, name):
    open_card(builder, name)
    builder.side_panel.remove_dict_membership("Rack")


def link_to_annex(builder, name):
    open_card(builder, name)
    builder.page.locator("#sidePanel select[name='parent_id']").select_option(label="Annex")
    click_and_wait_for_htmx(builder.page, builder.page.locator("#sidePanel button[hx-post*='link-dict-entry']"))


def create_group_with(builder, name):
    builder.click_add_edge_device_group()
    builder.side_panel.fill_field("EdgeDeviceGroup_name", "New group")
    builder.side_panel.add_to_dict_count("EdgeDeviceGroup_edge_device_counts", name)
    builder.side_panel.submit_and_wait_for_close()


def edit_annex_to_hold(builder, name):
    open_card(builder, "Annex")
    builder.side_panel.add_to_dict_count("EdgeDeviceGroup_edge_device_counts", name)
    builder.side_panel.submit_and_wait_for_close()


@reproduces("bug-fixes-2026-10#links-follow-moved-cards: a change of a group that moves a device's card keeps the "
            "line to the device drawn")
def test_the_line_to_a_device_follows_its_card(model_builder_page):
    builder, page = model_builder_page, model_builder_page.page
    page.add_init_script("localStorage.setItem('efootprint.edgeModeling', 'on')")
    data = linked_devices()
    changes = {  # what is done, to what, and the device whose line is looked at
        "delete member": (delete, "Member PC", "Racked PC"),
        "delete device": (delete, "Spare sensor", "Loose PC"),
        "delete rack": (delete, "Rack", "Racked PC"),
        "delete shelf": (delete, "Shelf", "Shelved PC"),
        "unlink": (unlink, "Racked PC", "Racked PC"),
        "link": (link_to_annex, "Loose PC", "Loose PC"),
        "create group": (create_group_with, "Loose PC", "Loose PC"),
        "edit group": (edit_annex_to_hold, "Loose PC", "Loose PC"),
    }

    def is_drawn(device, timeout):
        try:
            page.wait_for_function(LINE_REACHES, arg=device, timeout=timeout)
        except PlaywrightTimeoutError:
            return False
        return True

    seen = {"not drawn before": [], "not drawn after": [], "not drawn after a reload": []}
    for change, (act, name, device) in changes.items():
        load_system_dict_into_browser(builder, data)
        if not is_drawn(device, 5000):
            seen["not drawn before"].append(change)
        act(builder, name)
        # The toast comes once the response is swapped, its first lines removed; the lines are all drawn again at once.
        page.wait_for_function("() => document.getElementById('toast-content').textContent.includes('has been')")
        page.wait_for_function("() => document.querySelector('svg.leader-line') !== null")
        if not is_drawn(device, 2000):
            seen["not drawn after"].append(change)
        page.reload()
        if not is_drawn(device, 5000):
            seen["not drawn after a reload"].append(change)

    assert seen == {"not drawn before": [], "not drawn after": [], "not drawn after a reload": []}
