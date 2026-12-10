"""A model's object library: loading a library file into the active slot, and adding one of its entries to the
model. The library itself, its entries and its copies are e-footprint's (``efootprint.api_utils.object_library``)."""
from typing import Any, Dict

from model_builder.application.use_cases.create_object import CreateObjectOutput
from model_builder.domain.interfaces import ISystemRepository
from model_builder.narrate import planned


def load_library_file(repository: ISystemRepository, file_name: str, document: Dict[str, Any]) -> None:
    """Replace the slot's library with the library a file holds, or refuse the file and change nothing."""
    planned("object-library-picking#load-library-file:load",
            "The document is read by load_object_library; object_library_to_json of it, with file_name, is set as "
            "`SessionSystemRepository.object_library` and written by save_slot_metadata.")
    planned("object-library-picking#load-library-file:model-file-name",
            "A model's file gives its library the name `model_file_library_name` makes of the file's.")
    planned("object-library-picking#file-kinds-kept-apart:refuse-model-file",
            "load_object_library's NotALibraryError, of a comparison file or a model's file carrying no library, is "
            "raised again as FileKindError: the file opens with Open a file.")
    raise NotImplementedError("planned: object-library-picking#load-library-file")


def model_file_library_name(file_name: str) -> str:
    """The name of the library a model's file carries, made of the file's own."""
    planned("object-library-picking#load-library-file:name",
            "The file's name gains -library before .json: alice-model.json gives alice-model-library.json.")
    raise NotImplementedError("planned: object-library-picking#load-library-file")


def add_library_entry(repository: ISystemRepository, catalog_factory, entry_name: str) -> CreateObjectOutput:
    """Add a copy of the library entry named ``entry_name`` to the model, with its storage or its components."""
    planned("object-library-picking#add-from-library:add",
            "ObjectLibrary.make gives a copy, which joins the model with its parts and is persisted as a created "
            "object is.")
    raise NotImplementedError("planned: object-library-picking#add-from-library")
