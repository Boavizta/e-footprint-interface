"""What a copy of a model shows of the card order saved for its source, when it takes a system id of its own."""
import json
import re

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from efootprint.abstract_modeling_classes.source_objects import SourceValue
from efootprint.api_utils.system_to_json import system_to_json
from efootprint.builders.external_apis.ecologits.ecologits_video_external_api import EcoLogitsVideoGenExternalAPI
from efootprint.builders.hardware.edge.edge_appliance import EdgeAppliance
from efootprint.constants.countries import Countries
from efootprint.constants.units import u
from efootprint.core.hardware.edge.edge_device_group import EdgeDeviceGroup
from efootprint.core.hardware.network import Network
from efootprint.core.hardware.server import Server
from efootprint.core.hardware.storage import Storage
from efootprint.core.usage.edge.edge_usage_journey import EdgeUsageJourney
from efootprint.core.usage.edge.edge_usage_pattern import EdgeUsagePattern

from comprehension_harness.python.declare import planned_test, reproduces
from model_builder.adapters.card_order import CARD_ORDER_LIST_IDS
from model_builder.adapters.repositories import InMemorySystemRepository
from model_builder.domain.entities.web_core.model_web import ModelWeb
from tests.fixtures.system_builders import create_hourly_usage


@pytest.fixture
def two_cards_a_list(minimal_system):
    """A model whose canvas has two cards in each of its six lists, and a group that holds a device."""
    edge_journey = EdgeUsageJourney.from_defaults("Edge journey", edge_functions=[])
    minimal_system.edge_usage_patterns = [EdgeUsagePattern(
        "Edge pattern", edge_usage_journeys=[edge_journey], network=Network.wifi_network(),
        country=Countries.FRANCE(), hourly_deployment_starts=create_hourly_usage())]
    model_web = ModelWeb(InMemorySystemRepository(system_to_json(minimal_system, save_computed_state=False)))
    member = EdgeAppliance.from_defaults("Member")
    rack = EdgeDeviceGroup("Rack", edge_device_counts={member: SourceValue(1 * u.dimensionless)})
    for card in (Server.from_defaults("Server", storage=Storage.from_defaults("Disk")), rack, EdgeDeviceGroup("Shelf"),
                 *(EcoLogitsVideoGenExternalAPI.from_defaults(name) for name in ("First API", "Second API")),
                 *(EdgeAppliance.from_defaults(name) for name in ("Camera", "Kiosk")), member):
        model_web.add_new_efootprint_object_to_system(card)
    return model_web.to_json(save_computed_state=False)


def _file(document):
    return {"import-json-input": SimpleUploadedFile("model.e-f.json", json.dumps(document).encode())}


def _open_file(client, document):
    return client.post("/model_builder/upload-json/", _file(document), follow=True).content.decode()


def _add_model(client, source, file=None):
    return client.post("/model_builder/add-model/", {"source": source, **(file or {})}).content.decode()


def _open_beside_the_source(client, document):
    _add_model(client, "blank")
    return _open_file(client, document)


def _canvases(html):
    """The ids a drag would save, by list, for each model of a page: a card's data-id, or its id when it has none. A
    nested card's id does not start with `sys-`."""
    lists = []
    for list_id, card_id, attributes in re.findall(r'data-canvas-id="([\w-]+)"|<div id="(sys-[^"]+)"([^>]*)>', html):
        if list_id in CARD_ORDER_LIST_IDS:
            lists.append((list_id, []))
        elif card_id:
            data_id = re.search(r'\bdata-id="([^"]+)"', attributes)
            lists[-1][1].append(data_id[1] if data_id else card_id)
    size = len(CARD_ORDER_LIST_IDS)
    return [dict(lists[start:start + size]) for start in range(0, len(lists), size)]


@reproduces("bug-fixes-2026-10#copies-keep-card-order: a copy that takes a system id of its own shows its cards in "
            "the order saved for its source")
@pytest.mark.django_db
def test_a_copy_with_a_new_system_id_keeps_the_saved_card_order(client, two_cards_a_list):
    canvas, = _canvases(_open_file(client, two_cards_a_list))
    saved = {list_id: card_ids[::-1] for list_id, card_ids in canvas.items()}
    client.post("/model_builder/save-card-order/", json.dumps(saved), content_type="application/json")
    document = json.loads(client.get("/model_builder/download-json/").content)
    object_ids = [object_id for objects in document.values() if isinstance(objects, dict) for object_id in objects]
    saved_objects = {list_id: [next(object_id for object_id in object_ids if f"-{card_id}".endswith(f"-{object_id}"))
                               for card_id in card_ids] for list_id, card_ids in saved.items()}

    def lists_in_order(html):
        """How many of the six lists show their two cards in the saved order, for each model of a page."""
        return [sum(len(canvas[list_id]) == len(objects) == 2 and all(map(str.endswith, canvas[list_id], objects))
                    for list_id, objects in saved_objects.items()) for canvas in _canvases(html)]

    # A page of two models gives the source's lists, then its copy's.
    seen = {"never saved": lists_in_order(_open_file(client.__class__(), two_cards_a_list)),
            "source reloaded": lists_in_order(client.get("/model_builder/").content.decode()),
            "file opened alone": lists_in_order(_open_file(client.__class__(), document))}
    copies = {"duplicate": lambda session: _add_model(session, "duplicate"),
              "file added": lambda session: _add_model(session, "import", _file(document)),
              "file opened": lambda session: _open_beside_the_source(session, document),
              "file of both": lambda session: _open_file(session, {"models": [document, document]})}
    for copy, make in copies.items():
        session = client.__class__()
        _open_file(session, document)
        seen[copy] = lists_in_order(make(session))

    assert seen == {"never saved": [0], "source reloaded": [6], "file opened alone": [6],
                    "duplicate": [6, 6], "file added": [6, 6], "file opened": [6, 6], "file of both": [6, 6]}


@planned_test("bug-fixes-2026-10#copies-keep-card-order: a file whose order holds HTML ids opens in the natural order, "
              "and the next drag saves object ids")
def test_a_file_whose_order_holds_html_ids_opens_in_the_natural_order():
    pass
