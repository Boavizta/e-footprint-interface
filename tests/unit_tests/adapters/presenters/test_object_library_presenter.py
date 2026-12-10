"""The Object library panel's view model, read from a library document."""
from efootprint.abstract_modeling_classes.source_objects import Source, SourceValue
from efootprint.api_utils.object_library import ObjectLibrary, object_library_to_json
from efootprint.constants.units import u
from efootprint.core.hardware.edge.edge_cpu_component import EdgeCPUComponent
from efootprint.core.hardware.edge.edge_device import EdgeDevice
from efootprint.core.hardware.server import Server
from efootprint.core.hardware.storage import Storage

from comprehension_harness.python.declare import titled
from model_builder.adapters.presenters.object_library_presenter import library_panel_context


@titled("object-library-picking#library-panel: `library_panel_context` gives servers then edge devices, each "
        "counted, entries in name order with their values, parts and sources")
def test_library_panel_context_lists_each_kind_counted_with_its_entries():
    inventory = Source("Team hardware inventory", None)
    servers = [Server.from_defaults(name, storage=Storage.from_defaults(f"{name} SSD"),
                                    lifespan=SourceValue(5 * u.year, source=inventory))
               for name in ("Team web server", "Team database server")]
    kiosk = EdgeDevice.from_defaults("Store kiosk", components=[EdgeCPUComponent.from_defaults("Kiosk CPU")])
    document = object_library_to_json(ObjectLibrary([*servers, kiosk]))

    context = library_panel_context(("team-hardware.json", document))

    assert context["file_name"] == "team-hardware.json"
    assert [(kind["label"], kind["count"]) for kind in context["kinds"]] == [("Servers", 2), ("Edge devices", 1)]
    server_kind, edge_kind = context["kinds"]
    assert [entry["name"] for entry in server_kind["entries"]] == ["Team database server", "Team web server"]
    database_server = server_kind["entries"][0]
    assert {"label": "lifespan", "value": "5 yr"} in database_server["values"]
    assert "Team hardware inventory" in database_server["sources"]
    assert [part["name"] for part in database_server["parts"]] == ["Team database server SSD"]
    assert database_server["parts"][0]["values"]
    assert [part["name"] for part in edge_kind["entries"][0]["parts"]] == ["Kiosk CPU"]
    assert library_panel_context(None)["file_name"] is None
