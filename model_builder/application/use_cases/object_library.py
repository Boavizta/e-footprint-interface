"""A model's object library: loading a library file into the active slot, and adding one of its entries to the
model. The library itself, its entries and its copies are e-footprint's (``efootprint.api_utils.object_library``)."""
from typing import Any, Dict

from efootprint.api_utils.object_library import load_object_library, object_library_to_json

from model_builder.application.use_cases.create_object import CreateObjectOutput
from model_builder.domain.interfaces import ISystemRepository
from model_builder.narrate import built, planned


def load_library_file(repository: ISystemRepository, file_name: str, document: Dict[str, Any]) -> None:
    """Replace the slot's library with the library a file holds, or refuse the file and change nothing."""
    built("object-library-picking#load-library-file:load")
    planned("object-library-picking#file-kinds-kept-apart:refuse-model-file",
            "load_object_library's NotALibraryError, of a comparison file or a model's file carrying no library, is "
            "raised again as FileKindError: the file opens with Open a file.")
    library = load_object_library(document)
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
    planned("object-library-picking#add-from-library:add",
            "ObjectLibrary.make gives a copy, which joins the model with its parts and is persisted as a created "
            "object is.")
    raise NotImplementedError("planned: object-library-picking#add-from-library")
