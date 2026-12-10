"""A model's object library: loading a library file into the active slot, and adding one of its entries to the
model. The library itself, its entries and its copies are e-footprint's (``efootprint.api_utils.object_library``)."""
from typing import Any, Dict

from efootprint.api_utils.object_library import NotALibraryError, load_object_library, object_library_to_json

from model_builder.application.use_cases.create_object import CreateObjectOutput, persist_created_object
from model_builder.domain.entities.web_core.model_web import ModelWeb
from model_builder.domain.exceptions import FileKindError
from model_builder.domain.interfaces import ISystemRepository
from model_builder.domain.services.system_import_service import is_comparison_document
from model_builder.narrate import built


def load_library_file(repository: ISystemRepository, file_name: str, document: Dict[str, Any]) -> None:
    """Replace the slot's library with the library a file holds, or refuse the file and change nothing."""
    built("object-library-picking#load-library-file:load")
    try:
        library = load_object_library(document)
    except NotALibraryError as error:
        built("object-library-picking#file-kinds-kept-apart:refuse-model-file")
        kind = ("a comparison of models" if is_comparison_document(document)
                else "a model's file that carries no object library")
        raise FileKindError(f"This file is {kind}: it opens with Open a file.") from error
    if "System" in document:
        built("object-library-picking#load-library-file:model-file-name")
        file_name = model_file_library_name(file_name)
    # Written again, the library is at the current e-footprint version: no later read upgrades it.
    repository.object_library = (file_name, object_library_to_json(library))
    repository.save_slot_metadata()


def model_file_library_name(file_name: str) -> str:
    """The name of the library a model's file carries, made of the file's own."""
    built("object-library-picking#load-library-file:name")
    # The interface's files end with .e-f.json, a library's as a model's: the library keeps that extension.
    for extension in (".e-f.json", ".json"):
        if file_name.endswith(extension):
            return f"{file_name[:-len(extension)]}-library{extension}"
    return f"{file_name}-library.json"


def add_library_entry(repository: ISystemRepository, catalog_factory, entry_name: str) -> CreateObjectOutput:
    """Add a copy of the library entry named ``entry_name`` to the model, with its storage or its components."""
    built("object-library-picking#add-from-library:add")
    # The model's read of the slot gives the repository its library: one read of the payload, not two.
    model_web = ModelWeb(repository)
    _, document = repository.object_library
    copy = load_object_library(document).make(entry_name)
    added_obj = model_web.add_new_efootprint_object_to_system(copy)
    return persist_created_object(model_web, catalog_factory, added_obj)
