"""The Object library panel of Modeling actions: open it, load a library file into it, add an entry to the model."""
import json

from django.http import HttpResponse
from django.shortcuts import render
from django.template.loader import render_to_string

from model_builder.adapters.presenters import HtmxPresenter
from model_builder.adapters.presenters.object_library_presenter import library_panel_context
from model_builder.adapters.presenters.simplified_inputs import input_catalog
from model_builder.adapters.repositories import SessionWorkspaceRepository
from model_builder.adapters.views.exception_handling import render_exception_modal, render_exception_modal_if_error
from model_builder.adapters.views.views_workspace import rendered_download_menu_oob
from model_builder.application.use_cases.object_library import add_library_entry, load_library_file
from model_builder.domain.exceptions import FileKindError, PayloadSizeLimitExceeded
from model_builder.narrate import built


def open_object_library_panel(request):
    built("object-library-picking#library-panel:open")
    repository = SessionWorkspaceRepository(request.session).active_repository()
    return render(request, "model_builder/side_panels/object_library.html",
                  context=library_panel_context(repository.object_library))


@render_exception_modal_if_error
def load_object_library_file(request):
    built("object-library-picking#load-library-file:view")
    file = request.FILES["object-library-input"]
    document = json.load(file)
    workspace = SessionWorkspaceRepository(request.session)
    repository = workspace.active_repository()
    try:
        load_library_file(repository, file.name, document)
    except PayloadSizeLimitExceeded as error:
        built("object-library-picking#load-library-file:too-large")
        return render_exception_modal(request, ValueError(
            f"This library file ({file_size_label(file.size)}) would take your modeling past the size budget of "
            f"this instance ({error.limit_mb} MB). The library was not loaded."), status=413, preserve_panels=True)
    except FileKindError as error:
        return render_exception_modal(request, error, status=400, preserve_panels=True)
    built("object-library-picking#library-download:after-load")
    panel = render_to_string("model_builder/side_panels/object_library.html",
                             context=library_panel_context(repository.object_library), request=request)
    return HttpResponse(panel + rendered_download_menu_oob(workspace, repository))


def file_size_label(size_bytes: int) -> str:
    """A file's size as a user reads it: in KB below 1 MB, in MB with one decimal above."""
    if size_bytes < 1024 * 1024:
        return f"{size_bytes / 1024:.1f} KB"
    return f"{size_bytes / (1024 * 1024):.1f} MB"


@render_exception_modal_if_error
def add_object_library_entry(request):
    built("object-library-picking#add-from-library:view")
    repository = SessionWorkspaceRepository(request.session).active_repository()
    try:
        output = add_library_entry(repository, input_catalog, request.POST["entry_name"])
    except PayloadSizeLimitExceeded as error:
        return render_exception_modal(request, error, status=413, preserve_panels=True)
    recompute = bool(request.POST.get("recomputation", False))
    return HtmxPresenter(request, output.model_web).present_created_object(output, recompute=recompute)
