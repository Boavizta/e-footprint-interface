"""A model's object library through the views: kept with its model, carried by its file, refused where it does not
belong."""
import html
import json
from unittest.mock import patch

import pytest
from django.core.cache import caches
from django.core.files.uploadedfile import SimpleUploadedFile
from efootprint.api_utils.object_library import ObjectLibrary, object_library_to_json
from efootprint.core.hardware.edge.edge_cpu_component import EdgeCPUComponent
from efootprint.core.hardware.edge.edge_device import EdgeDevice
from efootprint.core.hardware.edge.edge_ram_component import EdgeRAMComponent
from efootprint.core.hardware.server import Server
from efootprint.core.hardware.storage import Storage

from comprehension_harness.python.declare import titled
from model_builder.adapters.repositories import SessionSystemRepository, SessionWorkspaceRepository
from model_builder.adapters.repositories.cache_backend import CacheBackend
from model_builder.adapters.views.views import load_system_into_session

LIBRARY = ("team-hardware.json", object_library_to_json(ObjectLibrary([
    Server.from_defaults("Reference server", storage=Storage.from_defaults("Reference SSD"))])))


def _model_with_library(client, system_data):
    """The active slot holds ``system_data`` with LIBRARY as its library; returns the slot's repository."""
    session = client.session
    repository = SessionWorkspaceRepository(session).active_repository()
    load_system_into_session(
        repository, {**system_data, "object_library_file_name": LIBRARY[0], "object_library": LIBRARY[1]})
    session.save()
    return repository


@titled("object-library-picking#library-slot-store: an edit of the model keeps its library in the Redis and "
        "Postgres payloads")
@pytest.mark.django_db
def test_an_edit_of_the_model_keeps_its_library(client, minimal_system_data):
    repository = _model_with_library(client, minimal_system_data)
    server_id = next(iter(minimal_system_data["Server"]))

    response = client.post(f"/model_builder/edit-object/{server_id}/", {"Server_name": "Renamed server"})

    assert response.status_code == 200
    cache_key = repository._cache_key(create_if_missing=False)
    for alias in (CacheBackend.REDIS_CACHE_ALIAS, CacheBackend.POSTGRES_CACHE_ALIAS):
        payload = caches[alias].get(cache_key)
        assert payload["Server"][server_id]["name"] == "Renamed server"
        assert (payload["object_library_file_name"], payload["object_library"]) == LIBRARY


# A save that read the library back from the stored payload would keep it under the model that replaces the slot's.
@titled("object-library-picking#library-slot-store: a reset of the model leaves it with no library")
@pytest.mark.django_db
def test_a_reset_model_has_no_library(client, minimal_system_data):
    _model_with_library(client, minimal_system_data)

    client.post("/model_builder/reset-model/", HTTP_HX_REQUEST="true")

    repository = SessionWorkspaceRepository(client.session).active_repository()
    assert repository.object_library is None
    cache_key = repository._cache_key(create_if_missing=False)
    for alias in (CacheBackend.REDIS_CACHE_ALIAS, CacheBackend.POSTGRES_CACHE_ALIAS):
        payload = caches[alias].get(cache_key)
        assert "object_library" not in payload
        assert "object_library_file_name" not in payload


def _upload(file_name, document):
    return SimpleUploadedFile(file_name, json.dumps(document).encode(), content_type="application/json")


def _slot_libraries(client):
    workspace = SessionWorkspaceRepository(client.session)
    return [workspace.repository_for(slot).object_library for slot in workspace.list_slots()]


@titled("object-library-picking#library-in-model-file: a downloaded model carries its library, and opening "
        "that file brings back the model and the library [travels-with-the-model]")
@pytest.mark.django_db
def test_a_downloaded_model_carries_its_library(client, minimal_system_data):
    _model_with_library(client, minimal_system_data)

    downloaded = json.loads(client.get("/model_builder/download-json/").content)
    assert (downloaded["object_library_file_name"], downloaded["object_library"]) == LIBRARY
    fresh = client.__class__()
    response = fresh.post("/model_builder/upload-json/", {"import-json-input": _upload("model.e-f.json", downloaded)})

    assert response.status_code == 302
    opened = SessionWorkspaceRepository(fresh.session).active_repository()
    assert opened.object_library == LIBRARY
    assert opened.get_system_data()["System"].keys() == minimal_system_data["System"].keys()
    # A file without library leaves the model it replaces none.
    client.post("/model_builder/upload-json/", {"import-json-input": _upload("other.json", minimal_system_data)})
    assert _slot_libraries(client) == [None]


# The copy's fresh System id and the restore of a comparison file each rebuild a model's document: a key left out of
# either, or a save that strips the keys its repository does not hold yet, loses the library in silence.
@titled("object-library-picking#library-in-model-file: a duplicate keeps its model's library, and a comparison "
        "file brings each model's library back")
@pytest.mark.django_db
def test_a_duplicate_and_a_comparison_file_keep_each_model_library(client, minimal_system_data):
    _model_with_library(client, minimal_system_data)

    client.post("/model_builder/add-model/", {"source": "duplicate"})
    assert _slot_libraries(client) == [LIBRARY, LIBRARY]
    client.post("/model_builder/load-object-library/",
                {"object-library-input": _library_file("copy-hardware.json", "Copy server")})
    comparison = json.loads(client.get("/model_builder/download-workspace/").content)
    fresh = client.__class__()
    fresh.post("/model_builder/upload-json/", {"import-json-input": _upload("comparison.e-f.json", comparison)})

    first, second = _slot_libraries(fresh)
    assert first == LIBRARY
    assert (second[0], list(second[1]["Server"].values())[0]["name"]) == ("copy-hardware.json", "Copy server")


@titled("object-library-picking#library-in-model-file: a library that comes without a file name, in an opened, "
        "added or comparison file, is named after that file")
@pytest.mark.django_db
def test_a_nameless_library_is_named_after_its_file(client, minimal_system_data):
    nameless = {**minimal_system_data, "object_library": object_library_to_json(ObjectLibrary([
        Server.from_defaults("Team server", storage=Storage.from_defaults("Team SSD"))]))}

    client.post("/model_builder/upload-json/", {"import-json-input": _upload("alice.e-f.json", nameless)})
    assert [library[0] for library in _slot_libraries(client)] == ["alice-library.e-f.json"]
    client.post("/model_builder/add-model/",
                {"source": "import", "import-json-input": _upload("bob.json", nameless)})
    assert [library[0] for library in _slot_libraries(client)] == ["alice-library.e-f.json", "bob-library.json"]
    client.post("/model_builder/upload-json/",
                {"import-json-input": _upload("team.e-f.json", {"models": [nameless, nameless]})})
    assert [library[0] for library in _slot_libraries(client)] == ["team-library.e-f.json"] * 2


@titled("object-library-picking#file-kinds-kept-apart: Open a file refuses a library file, the library load "
        "a comparison or library-less model's file, each naming its place [file-kinds-kept-apart]")
@pytest.mark.django_db
def test_each_file_kind_is_refused_where_it_does_not_belong(client, minimal_system_data, settings):
    settings.STORAGES = {**settings.STORAGES,
                         "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"}}
    repository = _model_with_library(client, minimal_system_data)
    stored_model = repository.get_system_data()

    opened = client.post("/model_builder/upload-json/",
                         {"import-json-input": _library_file("team-hardware.json", "Team server")})

    message = opened.content.decode()
    assert "An object library file loads in Object library" in message and "Not a valid" not in message
    refusals = [client.post("/model_builder/load-object-library/", {"object-library-input": SimpleUploadedFile(
        "file.e-f.json", json.dumps(document).encode(), content_type="application/json")}).content.decode()
        for document in ({"models": [minimal_system_data]}, minimal_system_data)]
    refusals = [html.unescape(refusal) for refusal in refusals]
    assert "This file is a comparison of models: it opens with Open a file." in refusals[0]
    assert "This file is a model's file that carries no object library: it opens with Open a file." in refusals[1]
    active = SessionWorkspaceRepository(client.session).active_repository()
    assert (active.object_library, active.get_system_data()) == (LIBRARY, stored_model)


@titled("object-library-picking#file-kinds-kept-apart: +Add refuses a comparison file, saying it opens with Open a "
        "file, and adds no model")
@pytest.mark.django_db
def test_add_model_refuses_a_comparison_file(client, minimal_system_data, settings, monkeypatch):
    monkeypatch.delenv("RAISE_EXCEPTIONS", raising=False)
    settings.STORAGES = {**settings.STORAGES,
                         "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"}}
    repository = _model_with_library(client, minimal_system_data)
    stored_model = repository.get_system_data()

    response = client.post("/model_builder/add-model/", {
        "source": "import", "import-json-input": _upload("team.e-f.json", {"models": [minimal_system_data]})})

    message = html.unescape(response.content.decode())
    assert "This file is a comparison of several models: it opens with Open a file." in message
    workspace = SessionWorkspaceRepository(client.session)
    assert workspace.list_slots() == [repository.slot]
    assert workspace.active_repository().get_system_data() == stored_model


def _library_file(file_name, *server_names, model_data=None):
    """An upload of a library file holding a server per name, or of ``model_data`` carrying that library."""
    document = object_library_to_json(ObjectLibrary([
        Server.from_defaults(name, storage=Storage.from_defaults(f"{name} SSD")) for name in server_names]))
    if model_data is not None:
        document = {**model_data, "object_library": document}
    return SimpleUploadedFile(file_name, json.dumps(document).encode(), content_type="application/json")


@titled("object-library-picking#load-library-file: a library file replaces the model's library: the panel lists "
        "its entries alone, under the file's name")
@pytest.mark.django_db
def test_a_library_file_replaces_the_model_library(client, minimal_system_data):
    _model_with_library(client, minimal_system_data)

    response = client.post("/model_builder/load-object-library/",
                           {"object-library-input": _library_file("new-hardware.json", "Team web server")})

    assert response.status_code == 200
    panel = response.content.decode()
    assert "new-hardware.json" in panel and "Team web server" in panel
    assert "Reference server" not in panel
    file_name, document = SessionWorkspaceRepository(client.session).active_repository().object_library
    assert (file_name, list(document["Server"].values())[0]["name"]) == ("new-hardware.json", "Team web server")


@titled("object-library-picking#load-library-file: a model's file loads the library it carries, named after the "
        "file")
@pytest.mark.django_db
def test_a_model_file_loads_the_library_it_carries(client, minimal_system_data):
    _model_with_library(client, minimal_system_data)
    model_file = _library_file("alice-model.json", "Alice server", model_data=minimal_system_data)

    response = client.post("/model_builder/load-object-library/", {"object-library-input": model_file})

    assert response.status_code == 200
    assert "Alice server" in response.content.decode()
    file_name, document = SessionWorkspaceRepository(client.session).active_repository().object_library
    assert (file_name, list(document["Server"].values())[0]["name"]) == ("alice-model-library.json", "Alice server")

    interface_file = _library_file("alice.e-f.json", "Alice server", model_data=minimal_system_data)
    client.post("/model_builder/load-object-library/", {"object-library-input": interface_file})
    file_name, _ = SessionWorkspaceRepository(client.session).active_repository().object_library
    assert file_name == "alice-library.e-f.json"


# More servers than the model's library holds: the file must outweigh the library it would replace.
BIG_SERVERS = ("Big server", "Bigger server")


@titled("object-library-picking#load-library-file: a library file beyond the session budget is refused with its "
        "size and the budget, the library unchanged [library-within-budget]")
@pytest.mark.django_db
def test_a_library_file_beyond_the_budget_is_refused(client, minimal_system_data):
    repository = _model_with_library(client, minimal_system_data)
    budget_mb = round(sum(repository._index.slot_sizes().values()) / (1024 * 1024) + 0.001, 6)

    with patch.object(SessionSystemRepository, "MAX_PAYLOAD_SIZE_MB", budget_mb):
        response = client.post("/model_builder/load-object-library/",
                               {"object-library-input": _library_file("big-hardware.json", *BIG_SERVERS)})

    assert response.status_code == 413
    file_size_kb = len(_library_file("big-hardware.json", *BIG_SERVERS).read()) / 1024
    message = response.content.decode()
    assert f"This library file ({file_size_kb:.1f} KB)" in message and f"({budget_mb} MB)" in message
    assert SessionWorkspaceRepository(client.session).active_repository().object_library == LIBRARY


@titled("object-library-picking#add-from-library: `add_object_library_entry` adds a library edge device to the "
        "model with its components, under fresh ids")
@pytest.mark.django_db
def test_a_library_edge_device_joins_the_model_with_its_components(client, minimal_system_data):
    load_system_into_session(SessionWorkspaceRepository(client.session).active_repository(), minimal_system_data)
    library = object_library_to_json(ObjectLibrary([EdgeDevice.from_defaults(
        "Team sensor", components=[EdgeRAMComponent.from_defaults("Sensor RAM"),
                                   EdgeCPUComponent.from_defaults("Sensor CPU")])]))
    client.post("/model_builder/load-object-library/",
                {"object-library-input": _upload("team-hardware.json", library)})

    response = client.post("/model_builder/add-object-library-entry/", {"entry_name": "Team sensor"})

    assert response.status_code == 200
    repository = SessionWorkspaceRepository(client.session).active_repository()
    system_data = repository.get_system_data()
    device_id, device = next(iter(system_data["EdgeDevice"].items()))
    component_names = {system_data[class_name][component_id]["name"] for component_id in device["components"]
                       for class_name in ("EdgeRAMComponent", "EdgeCPUComponent")
                       if component_id in system_data.get(class_name, {})}
    assert (device["name"], component_names) == ("Team sensor", {"Sensor RAM", "Sensor CPU"})
    library_ids = {object_id for key, block in library.items() if isinstance(block, dict) for object_id in block}
    assert not library_ids & {device_id, *device["components"]}
    assert repository.object_library == ("team-hardware.json", library)


@titled("object-library-picking#library-download: the library downloads as the document its slot stores, under "
        "its stored file name")
@pytest.mark.django_db
def test_the_library_downloads_as_stored_under_its_file_name(client, minimal_system_data):
    _model_with_library(client, minimal_system_data)

    response = client.get("/model_builder/download-object-library/")

    assert response["Content-Disposition"] == 'attachment; filename="team-hardware.json"'
    assert json.loads(response.content) == LIBRARY[1]


# The menu is drawn by the page, by a load and by a switch: a path left out shows the other model's menu.
@titled("object-library-picking#library-download: the download menu offers the library once loaded, and follows "
        "a switch between a model with one and one without")
@pytest.mark.django_db
def test_the_download_menu_follows_the_library_of_the_active_model(client, minimal_system_data, settings):
    settings.STORAGES = {**settings.STORAGES,
                         "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"}}
    session = client.session
    load_system_into_session(SessionWorkspaceRepository(session).active_repository(), minimal_system_data)
    session.save()
    library_link = 'href="download-object-library/"'
    assert library_link not in client.get("/model_builder/").content.decode()

    client.post("/model_builder/add-model/", {"source": "blank"})
    loaded = client.post("/model_builder/load-object-library/",
                         {"object-library-input": _library_file("team-hardware.json", "Team server")})
    loaded = loaded.content.decode()
    assert library_link in loaded and 'hx-swap-oob="outerHTML:#download-menu"' in loaded
    assert library_link in client.get("/model_builder/").content.decode()

    to_first = client.post("/model_builder/switch-model/", {"slot": 0}).content.decode()
    to_second = client.post("/model_builder/switch-model/", {"slot": 1}).content.decode()
    assert 'id="download-workspace"' in to_first and library_link not in to_first
    assert library_link in to_second
