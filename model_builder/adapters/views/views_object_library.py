"""The Object library panel of Modeling actions: open it, load a library file into it, add an entry to the model."""
from django.shortcuts import render

from model_builder.adapters.presenters.object_library_presenter import library_panel_context
from model_builder.adapters.repositories import SessionWorkspaceRepository
from model_builder.application.use_cases.object_library import add_library_entry, load_library_file
from model_builder.narrate import built, planned


def open_object_library_panel(request):
    built("object-library-picking#library-panel:open")
    repository = SessionWorkspaceRepository(request.session).active_repository()
    return render(request, "model_builder/side_panels/object_library.html",
                  context=library_panel_context(repository.object_library))


def load_object_library_file(request):
    planned("object-library-picking#load-library-file:view",
            "Passes the posted file's name and JSON to `load_library_file`, then renders the panel again, at "
            "load-object-library/.")
    planned("object-library-picking#library-download:after-load",
            "The download menu, now offering the library, is rendered out of band with the panel.")
    planned("object-library-picking#load-library-file:too-large",
            "PayloadSizeLimitExceeded shows a modal giving the file's size and the budget.")
    raise NotImplementedError("planned: object-library-picking#load-library-file")


def add_object_library_entry(request):
    planned("object-library-picking#add-from-library:view",
            "Gives the posted entry name to `add_library_entry` and answers with HtmxPresenter's created-object "
            "response, at add-object-library-entry/.")
    raise NotImplementedError("planned: object-library-picking#add-from-library")
