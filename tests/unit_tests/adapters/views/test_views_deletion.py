import re

import numpy as np
import pytest
from efootprint.abstract_modeling_classes.source_objects import SourceRecurrentValues, SourceValue
from efootprint.api_utils.system_to_json import system_to_json
from efootprint.builders.external_apis.ecologits.ecologits_external_api import (
    EcoLogitsGenAIExternalAPI, EcoLogitsGenAIExternalAPIJob)
from efootprint.builders.hardware.edge.edge_appliance import EdgeAppliance
from efootprint.builders.hardware.edge.edge_computer import EdgeComputer
from efootprint.builders.services.video_streaming import VideoStreaming
from efootprint.builders.usage.edge.recurrent_edge_process import RecurrentEdgeProcess
from efootprint.builders.usage.edge.recurrent_edge_workload import RecurrentEdgeWorkload
from efootprint.constants.countries import Countries
from efootprint.constants.units import u
from efootprint.core.hardware.device import Device
from efootprint.core.hardware.edge.edge_device import EdgeDevice
from efootprint.core.hardware.edge.edge_device_group import EdgeDeviceGroup
from efootprint.core.hardware.edge.edge_storage import EdgeStorage
from efootprint.core.hardware.gpu_server import GPUServer
from efootprint.core.hardware.network import Network
from efootprint.core.hardware.server import Server
from efootprint.core.hardware.storage import Storage
from efootprint.core.system import System
from efootprint.core.usage.edge.edge_function import EdgeFunction
from efootprint.core.usage.edge.edge_usage_journey import EdgeUsageJourney
from efootprint.core.usage.edge.edge_usage_pattern import EdgeUsagePattern
from efootprint.core.usage.edge.recurrent_edge_device_need import RecurrentEdgeDeviceNeed
from efootprint.core.usage.edge.recurrent_edge_storage_need import RecurrentEdgeStorageNeed
from efootprint.core.usage.edge.recurrent_server_need import RecurrentServerNeed
from efootprint.core.usage.job import GPUJob, Job
from efootprint.core.usage.usage_journey import UsageJourney
from efootprint.core.usage.usage_journey_step import UsageJourneyStep
from efootprint.core.usage.usage_pattern import UsagePattern
from pint import Quantity

from comprehension_harness.python.declare import titled
from model_builder.adapters.repositories import InMemorySystemRepository, SessionSystemRepository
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
    """A rack that holds a free sensor, a free computer, a shelf, and a sensor a need uses; a sensor the rack and its
    shelf both hold; a sensor no group holds."""
    used_sensor = EdgeDevice.from_defaults("Used sensor", components=[])
    edge_function = EdgeFunction(
        "Edge function", recurrent_server_needs=[], recurrent_edge_device_needs=[
            RecurrentEdgeDeviceNeed("Device need", edge_device=used_sensor, recurrent_edge_component_needs=[])])
    edge_usage_pattern = EdgeUsagePattern(
        "Edge usage pattern",
        edge_usage_journeys=[EdgeUsageJourney.from_defaults("Edge usage journey", edge_functions=[edge_function])],
        network=Network.wifi_network(), country=Countries.FRANCE(), hourly_deployment_starts=create_hourly_usage())
    twin_sensor = EdgeDevice.from_defaults("Twin sensor", components=[])
    devices = [used_sensor, EdgeDevice.from_defaults("Sensor", components=[]),
               EdgeComputer.from_defaults("Computer", storage=EdgeStorage.from_defaults("Computer storage")),
               twin_sensor]
    shelf = EdgeDeviceGroup("Shelf", edge_device_counts={twin_sensor: SourceValue(1 * u.dimensionless)})
    rack = EdgeDeviceGroup(
        "Rack", sub_group_counts={shelf: SourceValue(1 * u.dimensionless)},
        edge_device_counts={device: SourceValue(1 * u.dimensionless) for device in devices})
    system = System("Rack system", usage_patterns=[], edge_usage_patterns=[edge_usage_pattern])
    assert rack in used_sensor.parent_groups
    assert {group.name for group in twin_sensor.parent_groups} == {"Rack", "Shelf"}
    model_web = ModelWeb(InMemorySystemRepository(initial_data=system_to_json(system, save_computed_state=False)))
    model_web.add_new_efootprint_object_to_system(EdgeDevice.from_defaults("Loose sensor", components=[]))
    return model_web.to_json(save_computed_state=False)


@pytest.fixture
def cascades_system_data():
    """A deletion of each kind: cards that go with the object, nested children that stay, parts with no card."""
    def counts(*children):
        return {child: SourceValue(1 * u.dimensionless) for child in children}

    server = Server.from_defaults("Server", storage=Storage.from_defaults("Disk"))
    gpu_server = GPUServer.from_defaults("GPU server", storage=Storage.from_defaults("GPU disk"))
    shared_job, upload = Job.from_defaults("Shared job", server=server), Job.from_defaults("Upload", server=server)
    home = UsageJourneyStep.from_defaults("Home", jobs=counts(Job.from_defaults("Home job", server=server)))
    buy = UsageJourneyStep.from_defaults("Buy", jobs=counts(GPUJob.from_defaults("Render", server=gpu_server), shared_job))
    browse = UsageJourneyStep.from_defaults("Browse", jobs=counts(shared_job))
    sync = UsageJourneyStep.from_defaults("Sync", jobs=counts(upload))
    usage_pattern = UsagePattern(
        "Pattern", usage_journeys=counts(UsageJourney("Shop", uj_steps=counts(home, buy, browse)),
                                         UsageJourney("Visit", uj_steps=counts(home, sync))),
        devices=[Device.from_defaults("Phone")], network=Network.from_defaults("Mobile"), country=Countries.GERMANY(),
        hourly_occurrences=create_hourly_usage())

    storage = EdgeStorage.from_defaults("Sensor storage")
    sensor = EdgeDevice.from_defaults("Sensor", components=[storage])
    storage_need = RecurrentEdgeStorageNeed("Storage need", edge_component=storage, recurrent_need=SourceRecurrentValues(
        Quantity(np.zeros(168, dtype=np.float32), u.GB_stored)))
    device_need = RecurrentEdgeDeviceNeed(
        "Device need", edge_device=sensor, recurrent_edge_component_needs=[storage_need])
    server_need = RecurrentServerNeed.from_defaults(
        "Server need", edge_device=sensor, jobs=counts(
            upload, Job.from_defaults("Alert", server=server), Job.from_defaults("Report", server=server)))
    edge_functions = [
        EdgeFunction("Store", recurrent_edge_device_needs=[device_need], recurrent_server_needs=[]),
        EdgeFunction("Send", recurrent_edge_device_needs=[], recurrent_server_needs=[server_need])]
    edge_usage_pattern = EdgeUsagePattern(
        "Edge pattern", edge_usage_journeys=[EdgeUsageJourney.from_defaults("Edge journey", edge_functions=edge_functions)],
        network=Network.wifi_network(), country=Countries.FRANCE(), hourly_deployment_starts=create_hourly_usage())
    shelf = EdgeDeviceGroup("Shelf", edge_device_counts=counts(EdgeDevice.from_defaults("Probe", components=[])))
    rack = EdgeDeviceGroup("Rack", sub_group_counts=counts(shelf), edge_device_counts=counts(sensor))
    system = System("Cascades system", usage_patterns=[usage_pattern], edge_usage_patterns=[edge_usage_pattern])
    assert sensor.parent_groups == [rack]

    model_web = ModelWeb(InMemorySystemRepository(initial_data=system_to_json(system, save_computed_state=False)))
    video_server = Server.from_defaults("Video server", storage=Storage.from_defaults("Video disk"))
    for unused_object in [video_server, VideoStreaming.from_defaults("Streaming", server=video_server),
                          EdgeComputer.from_defaults("Computer", storage=EdgeStorage.from_defaults("SSD")),
                          EdgeAppliance.from_defaults("Appliance")]:
        model_web.add_new_efootprint_object_to_system(unused_object)
    return model_web.to_json(save_computed_state=False)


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
# @planned bug-fixes-2026-10#redrawn-cards-keep-their-id The swap it looks for is in double quotes.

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


@titled("bug-fixes-2026-10#group-membership-never-blocks: a group member is deleted through its confirmation, unless "
            "something other than a group refers to it")
@pytest.mark.django_db
def test_group_members_are_deleted_through_their_confirmation(client, rack_system_data):
    members = {"Sensor": "EdgeDevice", "Computer": "EdgeComputer", "Shelf": "EdgeDeviceGroup",
               "Used sensor": "EdgeDevice", "Twin sensor": "EdgeDevice"}
    rack_id = _id_by_name(rack_system_data, "EdgeDeviceGroup", "Rack")

    confirmations, still_saved, left_in_rack, still_in_a_group = [], [], [], []
    for name, class_name in members.items():
        SessionSystemRepository(client.session).save_data(rack_system_data)
        object_id = _id_by_name(rack_system_data, class_name, name)
        confirmation = client.get(f"/model_builder/ask-delete-object/{object_id}/").content.decode()
        message = re.search(r'<p id="exception-msg"[^>]*>(.*?)</p>', confirmation).group(1)
        if "Yes, delete" in confirmation:
            plain_question = message.startswith("Are you sure")
            confirmations.append(f"{name}: offered" if plain_question else f"{name}: offered, {message}")
            client.post(f"/model_builder/delete-object/{object_id}/")
        else:
            confirmations.append(f"{name}: {message}")
        reopened = ModelWeb(SessionSystemRepository(client.session))
        if object_id in reopened.flat_efootprint_objs_dict:
            still_saved.append(name)
        rack = reopened.flat_efootprint_objs_dict[rack_id]
        left = sorted(member.name for member in [*rack.sub_group_counts, *rack.edge_device_counts])
        left_in_rack.append(f"{name}: {', '.join(left)}")
        holding_groups = sorted(
            group.name for group in reopened.flat_efootprint_objs_dict.values() if isinstance(group, EdgeDeviceGroup)
            and name in [member.name for member in [*group.sub_group_counts, *group.edge_device_counts]])
        if holding_groups:
            still_in_a_group.append(f"{name}: {', '.join(holding_groups)}")
    seen = {"what each confirmation says": confirmations, "who is still saved": still_saved,
            "who is left in the rack": left_in_rack, "who a group still holds": still_in_a_group}

    assert seen == {
        "what each confirmation says": [
            "Sensor: offered", "Computer: offered", "Shelf: offered",
            "Used sensor: This EdgeDevice is referenced by Device need. To delete it, first delete or reorient these "
            "recurrent edge device needs.",
            "Twin sensor: offered, This EdgeDevice is mirrored 2 times, this action will delete all mirrored "
            "EdgeDevices."],
        "who is still saved": ["Used sensor"],
        "who is left in the rack": [
            "Sensor: Computer, Shelf, Twin sensor, Used sensor", "Computer: Sensor, Shelf, Twin sensor, Used sensor",
            "Shelf: Computer, Sensor, Twin sensor, Used sensor",
            "Used sensor: Computer, Sensor, Shelf, Twin sensor, Used sensor",
            "Twin sensor: Computer, Sensor, Shelf, Used sensor"],
        "who a group still holds": ["Used sensor: Rack"],
    }


# @planned bug-fixes-2026-10#edge-lists-keep-their-elements The swap it looks for is innerHTML. The approval holds this
# test: the edit takes a Changed under #deleted-member-redraws-lists that names its commit.

@titled("bug-fixes-2026-10#deleted-member-redraws-lists: deleting a group member redraws the edge lists, and removes no "
            "card the canvas does not hold")
@pytest.mark.django_db
def test_deleting_a_group_member_redraws_the_edge_lists(client, rack_system_data, settings):
    settings.STORAGES = {**settings.STORAGES, "staticfiles": {
        "BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"}}
    members = {"Sensor": "EdgeDevice", "Computer": "EdgeComputer", "Shelf": "EdgeDeviceGroup",
               "Loose sensor": "EdgeDevice"}

    on_canvas, not_redrawn, removed_without_a_card = [], [], []
    for name, class_name in members.items():
        SessionSystemRepository(client.session).save_data(rack_system_data)
        object_id = _id_by_name(rack_system_data, class_name, name)
        canvas = client.get("/model_builder/").content.decode()
        if f'id="{class_name}-{object_id}_in_' in canvas:
            on_canvas.append(f"{name} in the rack")
        elif re.search(rf'id="sys-[^"]*-{class_name}-{object_id}"', canvas):
            on_canvas.append(f"{name} at the root")
        body = client.post(f"/model_builder/delete-object/{object_id}/").content.decode()
        if not all(f"hx-swap-oob='outerHTML:#{list_id}'" in body
                   for list_id in ("edge-device-groups-list", "edge-devices-list")):
            not_redrawn.append(name)
        if any(f'id="{removed_id}"' not in canvas
               for removed_id in re.findall(r'<div id="([^"]*)" hx-swap-oob="delete">', body)):
            removed_without_a_card.append(name)
    seen = {"where each card is": on_canvas, "edge lists not redrawn for": not_redrawn,
            "a card that is not there removed for": removed_without_a_card}

    assert seen == {"where each card is": ["Sensor in the rack", "Computer in the rack", "Shelf in the rack",
                                           "Loose sensor at the root"],
                    "edge lists not redrawn for": [], "a card that is not there removed for": []}


@titled("bug-fixes-2026-10#confirmation-tells-the-deletion: a delete confirmation names the cards that also go and "
        "the nested children kept, as the deletion does")
@pytest.mark.django_db
def test_delete_confirmation_tells_what_the_deletion_does(client, cascades_system_data):
    shortened = [
        (r"Are you sure you want to delete this \w+ \?", "asks"),
        (r"This \w+ is mirrored (\d+) times, .* break the mirroring link first\.", r"mirrored \1"),
        (r"Also deleted:", "+"), (r"Kept, but removed from this (.*), along with any counts there:", r"| \1 keeps")]
    deletions = {"Rack": "EdgeDeviceGroup", "Shelf": "EdgeDeviceGroup", "Buy": "UsageJourneyStep",
                 "Sync": "UsageJourneyStep", "Send": "EdgeFunction", "Home": "UsageJourneyStep",
                 "Device need": "RecurrentEdgeDeviceNeed", "Video server": "Server", "Pattern": "UsagePattern",
                 "Computer": "EdgeComputer", "Appliance": "EdgeAppliance"}

    seen = {}
    for name, class_name in deletions.items():
        SessionSystemRepository(client.session).save_data(cascades_system_data)
        object_id = _id_by_name(cascades_system_data, class_name, name)
        before = ModelWeb(SessionSystemRepository(client.session)).flat_efootprint_objs_dict
        confirmation = client.get(f"/model_builder/ask-delete-object/{object_id}/").content.decode()
        dialog = re.search(r'<div class="modal-body.*(?=<div class="modal-footer)', confirmation, re.DOTALL).group()
        says = " ".join(re.sub(r"<[^>]+>", " ", dialog).split())
        for full, short in shortened:
            says = re.sub(full, short, says)
        client.post(f"/model_builder/delete-object/{object_id}/")
        after = ModelWeb(SessionSystemRepository(client.session)).flat_efootprint_objs_dict
        gone = sorted(before[gone_id].name for gone_id in before.keys() - after.keys() - {object_id})
        seen[name] = f"{says}; gone: {', '.join(gone) or 'none'}" if object_id not in after else "not deleted"

    assert seen == {
        "Rack": "asks | edge device group keeps Edge device group: Shelf Edge device: Sensor; gone: none",
        "Shelf": "asks | edge device group keeps Edge device: Probe; gone: none",
        "Buy": "asks + GPU job: Render | usage journey step keeps Job: Shared job; gone: Render",
        "Sync": "asks | usage journey step keeps Job: Upload; gone: none",
        "Send": "asks + Recurrent server need: Server need Job: Alert, Report; gone: Alert, Report, Server need",
        "Home": "mirrored 2 + Job: Home job; gone: Home job",
        "Device need": "asks + Recurrent edge storage need: Storage need; gone: Storage need",
        "Video server": "asks + Video streaming application: Streaming; gone: Streaming, Video disk",
        "Pattern": "asks; gone: Germany, Mobile, Phone",
        "Computer": "asks; gone: Computer CPU, Computer RAM, SSD",
        "Appliance": "asks; gone: Appliance appliance",
    }
