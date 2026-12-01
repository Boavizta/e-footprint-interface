"""Whether a folded card is still folded once an edit has redrawn it, in a server of the test's process."""
import pytest
from efootprint.abstract_modeling_classes.source_objects import SourceValue
from efootprint.api_utils.system_to_json import system_to_json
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
from efootprint.core.usage.edge.edge_usage_journey import EdgeUsageJourney
from efootprint.core.usage.job import Job
from efootprint.core.usage.usage_journey import UsageJourney
from efootprint.core.usage.usage_journey_step import UsageJourneyStep
from efootprint.core.usage.usage_pattern import UsagePattern

from comprehension_harness.python.declare import reproduces
from tests.e2e.conftest import load_system_dict_into_browser
from tests.e2e.utils import add_only_update, click_and_wait_for_htmx, in_process_page, wait_for_htmx_idle
from tests.fixtures.system_builders import create_hourly_usage

pytestmark = [pytest.mark.e2e, pytest.mark.django_db(transaction=True), pytest.mark.usefixtures("isolated_bootstrap")]


@pytest.fixture
def page(transactional_db, browser_name, browser_type_launch_args):
    with in_process_page(browser_name, browser_type_launch_args, viewport={"width": 1600, "height": 1600}) as page:
        yield page


@pytest.fixture(scope="session")
def base_url(live_server):
    return live_server.url


def _foldable_cards():
    """Two journeys that share a step, an edge journey, and a server, a device and a group that hold something."""
    server = Server.from_defaults("Server", storage=Storage.from_defaults("Disk"))
    step = UsageJourneyStep.from_defaults("Shared step", jobs=[Job.from_defaults("Job", server=server)])
    journeys = [UsageJourney(f"{rank} journey", uj_steps=[step]) for rank in ("First", "Second")]
    data = {**system_to_json(System("Folded cards", edge_usage_patterns=[], usage_patterns=[UsagePattern(
        "Pattern", usage_journeys={journey: SourceValue(1 * u.dimensionless) for journey in journeys},
        devices=[Device.from_defaults("Laptop")], network=Network.from_defaults("Network"),
        country=Countries.FRANCE(), hourly_occurrences=create_hourly_usage())]), save_computed_state=False)}
    member, sensor = (EdgeDevice.from_defaults(name, components=[EdgeStorage.from_defaults(f"{name} storage")])
                      for name in ("Member", "Sensor"))
    for root in (EdgeUsageJourney.from_defaults("Edge journey", edge_functions=[]), sensor,
                 EdgeDeviceGroup("Rack", edge_device_counts={member: SourceValue(1 * u.dimensionless)})):
        add_only_update(data, system_to_json(root, save_computed_state=False))
    return data


def _button(builder, name):
    """The button of an object's card that is on screen: a folded card hides those of what it holds."""
    return builder.canvas.locator("button[id^='button-']:visible").filter(has_text=name).first


def _fold(builder, name):
    """Fold a card, unless it is folded already, and return the id of its content."""
    chevron = _button(builder, name).locator("xpath=preceding-sibling::button[contains(@class, 'chevron-btn')]")
    if chevron.get_attribute("aria-expanded") == "true":
        chevron.click()
    content_id = chevron.get_attribute("data-bs-target").removeprefix("#")
    builder.page.locator(f"[id='{content_id}']").wait_for(state="hidden")
    builder.page.wait_for_function("() => document.querySelector('.collapsing') === null")
    return content_id


def _rename(builder, name):
    click_and_wait_for_htmx(builder.page, _button(builder, name))
    wait_for_htmx_idle(builder.page)
    builder.page.locator("#sidePanel input[id$='_name']").first.fill(f"{name} renamed")
    builder.side_panel.submit_and_wait_for_close()
    _button(builder, f"{name} renamed").wait_for(state="visible")
    wait_for_htmx_idle(builder.page)


@reproduces("bug-fixes-2026-10#folded-journeys-stay-folded: a folded card is still folded, and its button says so, "
            "once an edit has redrawn it")
def test_a_folded_card_is_still_folded_once_redrawn(model_builder_page):
    builder, data = model_builder_page, _foldable_cards()

    def after_renaming(renamed, *folded):
        """What each folded card shows, then what its button says."""
        load_system_dict_into_browser(builder, data)
        contents = {name: _fold(builder, name) for name in folded}
        _rename(builder, renamed)
        return {name: [
            "open" if builder.page.locator(f"[id='{content_id}']").is_visible() else "folded",
            "open" if builder.page.locator(f"[data-bs-target='#{content_id}']").get_attribute("aria-expanded") == "true"
            else "folded"] for name, content_id in contents.items()}

    seen = {
        "a journey": after_renaming("First journey", "First journey"),
        "a step, from another journey": after_renaming("Shared step", "First journey"),
        "an edge journey": after_renaming("Edge journey", "Edge journey"),
        "a group": after_renaming("Rack", "Rack", "Edge journey"),
        "a server": after_renaming("Server", "Server"),
        "a device": after_renaming("Sensor", "Sensor"),
    }

    assert seen == {
        "a journey": {"First journey": ["folded", "folded"]},
        "a step, from another journey": {"First journey": ["folded", "folded"]},
        "an edge journey": {"Edge journey": ["folded", "folded"]},
        "a group": {"Rack": ["folded", "folded"], "Edge journey": ["folded", "folded"]},
        "a server": {"Server": ["folded", "folded"]},
        "a device": {"Sensor": ["folded", "folded"]},
    }
