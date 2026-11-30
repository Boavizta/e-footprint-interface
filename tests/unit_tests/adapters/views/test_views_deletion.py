import re

import pytest
from efootprint.abstract_modeling_classes.source_objects import SourceValue
from efootprint.api_utils.system_to_json import system_to_json
from efootprint.builders.external_apis.ecologits.ecologits_external_api import (
    EcoLogitsGenAIExternalAPI, EcoLogitsGenAIExternalAPIJob)
from efootprint.builders.hardware.edge.edge_appliance import EdgeAppliance
from efootprint.builders.hardware.edge.edge_computer import EdgeComputer
from efootprint.builders.usage.edge.recurrent_edge_process import RecurrentEdgeProcess
from efootprint.builders.usage.edge.recurrent_edge_workload import RecurrentEdgeWorkload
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
from efootprint.core.usage.edge.edge_function import EdgeFunction
from efootprint.core.usage.edge.edge_usage_journey import EdgeUsageJourney
from efootprint.core.usage.edge.edge_usage_pattern import EdgeUsagePattern
from efootprint.core.usage.edge.recurrent_edge_device_need import RecurrentEdgeDeviceNeed
from efootprint.core.usage.edge.recurrent_server_need import RecurrentServerNeed
from efootprint.core.usage.job import Job
from efootprint.core.usage.usage_journey import UsageJourney
from efootprint.core.usage.usage_journey_step import UsageJourneyStep
from efootprint.core.usage.usage_pattern import UsagePattern

from comprehension_harness.python.declare import reproduces
from model_builder.adapters.repositories import SessionSystemRepository
from model_builder.domain.entities.web_core.model_web import ModelWeb
from tests.fixtures.system_builders import create_hourly_usage


@pytest.fixture
def edge_system_data():
    """Edge needs, components, and an external API server, all built through their owning objects."""
    edge_computer = EdgeComputer.from_defaults("Shared edge computer", storage=EdgeStorage.from_defaults("Edge storage"))
    server = Server.from_defaults("Server", storage=Storage.from_defaults("Server storage"))
    edge_function = EdgeFunction(
        "Edge function",
        recurrent_edge_device_needs=[
            RecurrentEdgeProcess.from_defaults("Edge process", edge_device=edge_computer),
            RecurrentEdgeProcess.from_defaults("Sibling edge process", edge_device=edge_computer),
            RecurrentEdgeWorkload.from_defaults("Edge workload", edge_device=EdgeAppliance.from_defaults("Edge appliance"))],
        recurrent_server_needs=[RecurrentServerNeed.from_defaults(
            "Server need", edge_device=edge_computer, jobs=[Job.from_defaults("Upload job", server=server)])])
    edge_usage_pattern = EdgeUsagePattern(
        "Edge usage pattern",
        edge_usage_journeys=[EdgeUsageJourney.from_defaults("Edge usage journey", edge_functions=[edge_function])],
        network=Network.wifi_network(), country=Countries.FRANCE(), hourly_deployment_starts=create_hourly_usage())
    external_api = EcoLogitsGenAIExternalAPI.from_defaults("LLM API")
    usage_pattern = UsagePattern(
        "API usage pattern",
        usage_journeys={UsageJourney("API journey", uj_steps=[UsageJourneyStep.from_defaults(
            "API step", jobs=[EcoLogitsGenAIExternalAPIJob.from_defaults("API job", external_api=external_api)])]):
            SourceValue(1 * u.dimensionless)},
        devices=[Device.from_defaults("API device")],
        network=Network.from_defaults("API network"),
        country=Countries.FRANCE(),
        hourly_occurrences=create_hourly_usage(),
    )
    return system_to_json(
        System("Edge system", usage_patterns=[usage_pattern], edge_usage_patterns=[edge_usage_pattern]),
        save_computed_state=False)


@pytest.fixture
def rack_system_data():
    """A rack that holds a free sensor, a free computer, an empty shelf, and a sensor a need uses."""
    used_sensor = EdgeDevice.from_defaults("Used sensor", components=[])
    edge_function = EdgeFunction(
        "Edge function", recurrent_server_needs=[], recurrent_edge_device_needs=[
            RecurrentEdgeDeviceNeed("Device need", edge_device=used_sensor, recurrent_edge_component_needs=[])])
    edge_usage_pattern = EdgeUsagePattern(
        "Edge usage pattern",
        edge_usage_journeys=[EdgeUsageJourney.from_defaults("Edge usage journey", edge_functions=[edge_function])],
        network=Network.wifi_network(), country=Countries.FRANCE(), hourly_deployment_starts=create_hourly_usage())
    devices = [used_sensor, EdgeDevice.from_defaults("Sensor", components=[]),
               EdgeComputer.from_defaults("Computer", storage=EdgeStorage.from_defaults("Computer storage"))]
    rack = EdgeDeviceGroup(
        "Rack", sub_group_counts={EdgeDeviceGroup("Shelf"): SourceValue(1 * u.dimensionless)},
        edge_device_counts={device: SourceValue(1 * u.dimensionless) for device in devices})
    system = System("Rack system", usage_patterns=[], edge_usage_patterns=[edge_usage_pattern])
    assert rack in used_sensor.parent_groups
    return system_to_json(system, save_computed_state=False)


def _id_by_name(system_data: dict, class_name: str, name: str) -> str:
    return next(object_id for object_id, obj in system_data[class_name].items() if obj["name"] == name)


@pytest.mark.django_db
def test_object_deletion_requires_post_and_confirmation_uses_it(client, minimal_system_data):
    repository = SessionSystemRepository(client.session)
    repository.save_data(minimal_system_data)
    object_id = next(iter(minimal_system_data["UsagePattern"]))
    url = f"/model_builder/delete-object/{object_id}/"
    saved_before = repository.get_system_data()

    confirmation = client.get(f"/model_builder/ask-delete-object/{object_id}/")
    assert f'hx-post="{url}"' in confirmation.content.decode()
    assert 'hx-target="#modal-container"' in confirmation.content.decode()
    assert 'hx-swap="none"' in confirmation.content.decode()
    assert client.get(url).status_code == 405
    assert repository.get_system_data() == saved_before

    response = client.post(url)
    assert response.status_code == 200
    assert "openModalDialog" not in response.headers.get("HX-Trigger-After-Settle", "")
    assert object_id not in SessionSystemRepository(client.session).get_system_data().get("UsagePattern", {})


@pytest.mark.django_db
@pytest.mark.parametrize("class_name,name", [("RecurrentServerNeed", "Server need"),
                                             ("RecurrentEdgeProcess", "Edge process")])
def test_recurrent_need_deletion_rerenders_its_edge_usage_journey_card(client, edge_system_data, class_name, name):
    repository = SessionSystemRepository(client.session)
    repository.save_data(edge_system_data)
    object_id = _id_by_name(edge_system_data, class_name, name)
    sibling_id = _id_by_name(edge_system_data, "RecurrentEdgeProcess", "Sibling edge process")
    journey_id = _id_by_name(edge_system_data, "EdgeUsageJourney", "Edge usage journey")
    journey_web_id = ModelWeb(repository).get_web_object_from_efootprint_id(journey_id).web_id

    response = client.post(f"/model_builder/delete-object/{object_id}/")

    body = response.content.decode()
    assert response.status_code == 200
    assert "openModalDialog" not in response.headers.get("HX-Trigger-After-Settle", "")
    assert f"hx-swap-oob='outerHTML:#{journey_web_id}'" in body
    assert object_id not in body
    assert sibling_id in body
    assert object_id not in SessionSystemRepository(client.session).get_system_data().get(class_name, {})


@pytest.mark.django_db
@pytest.mark.parametrize("class_name,parent_name", [
    ("EdgeComputerCPUComponent", "Shared edge computer"),
    ("EdgeComputerRAMComponent", "Shared edge computer"),
    ("EdgeApplianceComponent", "Edge appliance"),
    ("RecurrentEdgeProcessCPUNeed", "Edge process"),
    ("RecurrentEdgeWorkloadNeed", "Edge workload"),
    ("EcoLogitsGenAIExternalAPIServer", "LLM API"),
])
def test_internally_managed_objects_reject_standalone_edits_and_deletion(
        client, monkeypatch, edge_system_data, class_name, parent_name):
    monkeypatch.delenv("RAISE_EXCEPTIONS", raising=False)
    repository = SessionSystemRepository(client.session)
    repository.save_data(edge_system_data)
    object_names = {
        "EdgeComputerCPUComponent": "Shared edge computer CPU",
        "EdgeComputerRAMComponent": "Shared edge computer RAM",
        "EdgeApplianceComponent": "Edge appliance appliance",
        "RecurrentEdgeProcessCPUNeed": "Edge process CPU need",
        "RecurrentEdgeWorkloadNeed": "Edge workload workload need",
        "EcoLogitsGenAIExternalAPIServer": "LLM API server",
    }
    object_id = _id_by_name(edge_system_data, class_name, object_names[class_name])
    saved_before = repository.get_system_data()

    confirmation = client.get(f"/model_builder/ask-delete-object/{object_id}/").content.decode()
    assert parent_name in confirmation
    assert "Yes, delete" not in confirmation

    deletion = client.post(f"/model_builder/delete-object/{object_id}/")
    assert deletion.status_code != 200
    assert 'id="exception-msg"' in deletion.content.decode()
    assert parent_name in deletion.content.decode()

    edition = client.post(f"/model_builder/edit-object/{object_id}/", {f"{class_name}_name": "Renamed object"})
    assert edition.status_code != 200
    assert 'id="exception-msg"' in edition.content.decode()
    assert parent_name in edition.content.decode()
    assert SessionSystemRepository(client.session).get_system_data() == saved_before


@reproduces("bug-fixes-2026-10#group-membership-never-blocks: a group member is deleted through its confirmation, unless "
            "something other than a group refers to it")
@pytest.mark.django_db
def test_group_members_are_deleted_through_their_confirmation(client, rack_system_data):
    members = {"Sensor": "EdgeDevice", "Computer": "EdgeComputer", "Shelf": "EdgeDeviceGroup",
               "Used sensor": "EdgeDevice"}
    rack_id = _id_by_name(rack_system_data, "EdgeDeviceGroup", "Rack")

    confirmations, still_saved, left_in_rack = [], [], []
    for name, class_name in members.items():
        SessionSystemRepository(client.session).save_data(rack_system_data)
        object_id = _id_by_name(rack_system_data, class_name, name)
        confirmation = client.get(f"/model_builder/ask-delete-object/{object_id}/").content.decode()
        if "Yes, delete" in confirmation:
            confirmations.append(f"{name}: offered")
            client.post(f"/model_builder/delete-object/{object_id}/")
        else:
            holders = re.search(r"is referenced by (.*?)\. To delete it", confirmation).group(1)
            confirmations.append(f"{name}: held by {holders}")
        reopened = ModelWeb(SessionSystemRepository(client.session))
        if object_id in reopened.flat_efootprint_objs_dict:
            still_saved.append(name)
        rack = reopened.flat_efootprint_objs_dict[rack_id]
        left = sorted(member.name for member in [*rack.sub_group_counts, *rack.edge_device_counts])
        left_in_rack.append(f"{name}: {', '.join(left)}")
    seen = {"what each confirmation says": confirmations, "who is still saved": still_saved,
            "who is left in the rack": left_in_rack}

    assert seen == {
        "what each confirmation says": [
            "Sensor: offered", "Computer: offered", "Shelf: offered", "Used sensor: held by Device need"],
        "who is still saved": ["Used sensor"],
        "who is left in the rack": [
            "Sensor: Computer, Shelf, Used sensor", "Computer: Sensor, Shelf, Used sensor",
            "Shelf: Computer, Sensor, Used sensor", "Used sensor: Computer, Sensor, Shelf, Used sensor"],
    }


@reproduces("bug-fixes-2026-10#deleted-member-redraws-lists: deleting a group member redraws the edge lists, and removes no "
            "card the canvas does not hold")
@pytest.mark.django_db
def test_deleting_a_group_member_redraws_the_edge_lists(client, rack_system_data, settings):
    settings.STORAGES = {**settings.STORAGES, "staticfiles": {
        "BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"}}
    members = {"Sensor": "EdgeDevice", "Computer": "EdgeComputer", "Shelf": "EdgeDeviceGroup"}

    on_canvas, not_redrawn, removed_without_a_card = [], [], []
    for name, class_name in members.items():
        SessionSystemRepository(client.session).save_data(rack_system_data)
        object_id = _id_by_name(rack_system_data, class_name, name)
        canvas = client.get("/model_builder/").content.decode()
        if f'id="{class_name}-{object_id}_in_' in canvas:
            on_canvas.append(name)
        body = client.post(f"/model_builder/delete-object/{object_id}/").content.decode()
        if not all(f"hx-swap-oob='outerHTML:#{list_id}'" in body
                   for list_id in ("edge-device-groups-list", "edge-devices-list")):
            not_redrawn.append(name)
        if any(f'id="{removed_id}"' not in canvas
               for removed_id in re.findall(r'<div id="([^"]*)" hx-swap-oob="delete">', body)):
            removed_without_a_card.append(name)
    seen = {"members with a card in the rack": on_canvas, "edge lists not redrawn for": not_redrawn,
            "a card that is not there removed for": removed_without_a_card}

    assert seen == {"members with a card in the rack": ["Sensor", "Computer", "Shelf"],
                    "edge lists not redrawn for": [], "a card that is not there removed for": []}
