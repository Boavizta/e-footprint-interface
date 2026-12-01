"""What a response leaves the cards linked to, after a change of a group moved the card a link points at."""
import json
from html.parser import HTMLParser

import numpy as np
import pytest
from efootprint.abstract_modeling_classes.source_objects import SourceRecurrentValues, SourceValue
from efootprint.api_utils.system_to_json import system_to_json
from efootprint.builders.hardware.edge.edge_computer import EdgeComputer
from efootprint.builders.usage.edge.recurrent_edge_process import RecurrentEdgeProcess
from efootprint.constants.countries import Countries
from efootprint.constants.units import u
from efootprint.core.hardware.edge.edge_device import EdgeDevice
from efootprint.core.hardware.edge.edge_device_group import EdgeDeviceGroup
from efootprint.core.hardware.edge.edge_storage import EdgeStorage
from efootprint.core.hardware.network import Network
from efootprint.core.system import System
from efootprint.core.usage.edge.edge_function import EdgeFunction
from efootprint.core.usage.edge.edge_usage_journey import EdgeUsageJourney
from efootprint.core.usage.edge.edge_usage_pattern import EdgeUsagePattern
from efootprint.core.usage.edge.recurrent_edge_device_need import RecurrentEdgeDeviceNeed
from efootprint.core.usage.edge.recurrent_edge_storage_need import RecurrentEdgeStorageNeed
from pint import Quantity

from comprehension_harness.python.declare import reproduces
from model_builder.adapters.repositories import InMemorySystemRepository, SessionSystemRepository
from model_builder.domain.entities.web_core.model_web import ModelWeb
from tests.fixtures.system_builders import create_hourly_usage


@pytest.fixture
def linked_devices_data():
    """A rack that holds a used computer, an unused one and a shelf with a used sensor; a used computer and an unused
    sensor that no group holds. The needs of one edge function use the three."""
    def computer(name):
        return EdgeComputer.from_defaults(name, storage=EdgeStorage.from_defaults(f"{name} storage"))

    def once(*members):
        return {member: SourceValue(1 * u.dimensionless) for member in members}

    racked, loose, storage = computer("Racked"), computer("Loose"), EdgeStorage.from_defaults("Sensor storage")
    sensor = EdgeDevice.from_defaults("Sensor", components=[storage])
    storage_need = RecurrentEdgeStorageNeed(
        "Sensor storage need", edge_component=storage,
        recurrent_need=SourceRecurrentValues(Quantity(np.zeros(168, dtype=np.float32), u.GB_stored)))
    edge_function = EdgeFunction("Edge function", recurrent_server_needs=[], recurrent_edge_device_needs=[
        RecurrentEdgeProcess.from_defaults("Racked need", edge_device=racked),
        RecurrentEdgeProcess.from_defaults("Loose need", edge_device=loose),
        RecurrentEdgeDeviceNeed(
            "Sensor need", edge_device=sensor, recurrent_edge_component_needs=[storage_need])])
    edge_usage_pattern = EdgeUsagePattern(
        "Edge usage pattern",
        edge_usage_journeys=[EdgeUsageJourney.from_defaults("Edge usage journey", edge_functions=[edge_function])],
        network=Network.wifi_network(), country=Countries.FRANCE(), hourly_deployment_starts=create_hourly_usage())
    shelf = EdgeDeviceGroup("Shelf", edge_device_counts=once(sensor))
    rack = EdgeDeviceGroup("Rack", sub_group_counts=once(shelf), edge_device_counts=once(racked, computer("Member")))
    system = System("Linked system", usage_patterns=[], edge_usage_patterns=[edge_usage_pattern])
    assert rack in racked.parent_groups
    model_web = ModelWeb(InMemorySystemRepository(initial_data=system_to_json(system, save_computed_state=False)))
    model_web.add_new_efootprint_object_to_system(EdgeDevice.from_defaults("Spare", components=[]))
    return model_web.to_json(save_computed_state=False)


class _Cards(HTMLParser):
    """The ids of a page or a response, and what each element that has a line names as its ends."""

    def __init__(self, html):
        super().__init__()
        self.ids, self.links = set(), {}
        self.feed(html)

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        self.ids.add(attrs.get("id") or "")
        if "data-link-to" in attrs:
            self.links[attrs["id"]] = attrs["data-link-to"]


@reproduces("bug-fixes-2026-10#links-follow-moved-cards: a change of a group that moves a linked card sends the cards "
            "that link to it their new links")
@pytest.mark.django_db
def test_a_moved_card_s_new_place_reaches_the_cards_that_link_to_it(client, linked_devices_data, settings):
    settings.STORAGES = {**settings.STORAGES, "staticfiles": {
        "BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"}}
    ids = {obj["name"]: object_id for objects in linked_devices_data.values() if isinstance(objects, dict)
           for object_id, obj in objects.items()}
    rack, shelf, racked, loose = (ids[name] for name in ("Rack", "Shelf", "Racked", "Loose"))
    rack_devices = {racked: 1, ids["Member"]: 1}
    used_devices = {"Racked": "EdgeComputer", "Loose": "EdgeComputer", "Sensor": "EdgeDevice"}
    changes = {
        "delete rack": (f"delete-object/{rack}/", {}),
        "delete shelf": (f"delete-object/{shelf}/", {}),
        "unlink": (f"unlink-dict-entry/{rack}/{racked}/", {}),
        "link": (f"link-dict-entry/{loose}/", {"parent_id": rack}),
        "create group": ("add-object/EdgeDeviceGroup/", {
            "type_object_available": "EdgeDeviceGroup", "EdgeDeviceGroup_name": "Annex",
            "EdgeDeviceGroup_sub_group_counts": "{}",
            "EdgeDeviceGroup_edge_device_counts": json.dumps({loose: 1})}),
        "edit group": (f"edit-object/{rack}/", {
            "EdgeDeviceGroup_name": "Rack", "EdgeDeviceGroup_sub_group_counts": json.dumps({shelf: 1}),
            "EdgeDeviceGroup_edge_device_counts": json.dumps({**rack_devices, loose: 1})}),
        "rename group": (f"edit-object/{rack}/", {
            "EdgeDeviceGroup_name": "Tall rack", "EdgeDeviceGroup_sub_group_counts": json.dumps({shelf: 1}),
            "EdgeDeviceGroup_edge_device_counts": json.dumps(rack_devices)}),
        "recount": (f"update-dict-count/{rack}/{racked}/", {"count": "3"}),
        "delete member": (f"delete-object/{ids['Member']}/", {}),
        "delete device": (f"delete-object/{ids['Spare']}/", {}),
    }

    moving, stale, in_vain = [], {}, []
    for change, (url, data) in changes.items():
        SessionSystemRepository(client.session).save_data(linked_devices_data)
        before = _Cards(client.get("/model_builder/").content.decode())
        response = client.post(f"/model_builder/{url}", data)
        sent = _Cards(response.content.decode())
        after = _Cards(client.get("/model_builder/").content.decode())
        if any(f"{class_name}-{ids[name]}" in card_id
               for card_id in after.ids - before.ids for name, class_name in used_devices.items()):
            moving.append(change)
        elif any(ids["Racked need"] in source for source in sent.links):
            in_vain.append(change)
        left = {**before.links, **sent.links}
        names = [name for name in ("Racked need", "Loose need", "Sensor storage need")
                 if any(ids[name] in source and left.get(source) != link for source, link in after.links.items())]
        if names:
            stale[change] = names
    seen = {"a linked card moves": moving, "needs left with their old link": stale,
            "needs sent though no card moves": in_vain}

    assert seen == {"a linked card moves": ["delete rack", "delete shelf", "unlink", "link", "create group",
                                            "edit group"],
                    "needs left with their old link": {}, "needs sent though no card moves": []}
