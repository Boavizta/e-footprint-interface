"""Object library documents and workspace setup for integration tests."""
import json

from django.core.files.uploadedfile import SimpleUploadedFile
from efootprint.api_utils.object_library import ObjectLibrary, object_library_to_json
from efootprint.core.hardware.server import Server
from efootprint.core.hardware.storage import Storage

from model_builder.adapters.repositories import SessionWorkspaceRepository
from model_builder.adapters.views.views import load_system_into_session


LIBRARY = ("team-hardware.json", object_library_to_json(ObjectLibrary([
    Server.from_defaults("Reference server", storage=Storage.from_defaults("Reference SSD"))])))


def seed_model_with_library(client, system_data):
    """The active slot holds ``system_data`` with LIBRARY as its library; returns the slot's repository."""
    session = client.session
    repository = SessionWorkspaceRepository(session).active_repository()
    load_system_into_session(
        repository, {**system_data, "object_library_file_name": LIBRARY[0], "object_library": LIBRARY[1]})
    session.save()
    return repository


def library_upload(file_name, *server_names, model_data=None):
    """An upload of a library file holding a server per name, or of ``model_data`` carrying that library."""
    document = object_library_to_json(ObjectLibrary([
        Server.from_defaults(name, storage=Storage.from_defaults(f"{name} SSD")) for name in server_names]))
    if model_data is not None:
        document = {**model_data, "object_library": document}
    return SimpleUploadedFile(file_name, json.dumps(document).encode(), content_type="application/json")
