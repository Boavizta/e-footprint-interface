# Object library picking — gates (for the user, after the run)

## Standing calls

- The run delivers the four lots in the delivery's order, with nobody consulted: slot-store,
  panel-and-load, library-files, add-and-journey.
- No lot holds an evidence gate. Nothing waits on a reading the run cannot produce.
- `pyproject.toml` and `poetry.lock` held an uncommitted path dependency on `../e-footprint` before
  the run. The run leaves both as they were, uncommitted, and tests against that checkout
  (`713b1f91 [V27.4.0] Object library`). See "Post-run operations".
- The approval run on 2026-12-10 at `d0a45c25` was in the working tree, uncommitted. The run
  committed it as it stood (`b65d5129`), before the first lot.
- **A place the plan gains after the approval cannot be marked built before the next approval.**
  The check refuses a `built` call at a place the approval does not hold, and a refused check
  refuses the approval. The four places that the `Changed:` of `plan.md` § `#library-in-model-file`
  added were built by library-files, and their marks taken off (`3c7aaa38`): the paragraph names
  the functions and the commit instead. A point for the harness, not for this feature.

## Checklist

## Post-run operations

1. **The `efootprint` dependency.** The committed `pyproject.toml` pins `efootprint` 27.3.0, which
   has no object library: the delivered code imports from 27.4.0. Before the branch is used from a
   clean checkout, either commit the path dependency that is in the working tree
   (`git add pyproject.toml poetry.lock`), or pin 27.4.0 once it is on PyPI
   (`poetry add "efootprint[viz,boaviztapi]==27.4.0"`). The published pin is what reaches `main`
   (`RELEASE_PROCESS.md`).

## Evidence

## Watch in normal use

- **A flaky browser test.** Under `-n 4`, during the gate of panel-and-load,
  `tests/e2e/test_toolbar.py` gave two Playwright timeouts
  (`test_import_json_into_empty_model_adds_objects`, and `test_change_system_name` at its setup).
  The file alone passed (8), and the same set under `-n 4` passed on a second run (58). Not
  retried to pass: flagged here, as `specs/testing.md` § "Flakiness" asks.
  The gate of library-files saw the same kind again, on a server of its own just started: three
  setup errors under `-n 4` (`test_toolbar.py::test_reboot_clears_model`,
  `test_toolbar.py::test_import_json_replaces_existing_model`,
  `test_model_comparison.py::test_delayed_count_save_locks_buttons_until_it_ends`), with broken
  pipes in the server's log. The first passed alone, and the two files passed under `-n 4` on a
  second run (26).

## Parked

## Found on the way

- **The reference system data says `efootprint` 27.3.0, the library checkout is at 27.4.0.**
  `tests/integration/test_efootprint_version.py::test_default_reference_system_data_has_current_efootprint_version`
  fails (`'27.3.0' == '27.4.0'`). Confirmed by a run of the lot gate of slot-store (1261 passed,
  this one failed). No lot touches the reference data or the version: it follows the library's
  release, with the pin of "Post-run operations".

- **The in-memory repository keeps a slot's metadata through a replacement of its model.**
  `InMemoryWorkspaceRepository.repository_for(slot)` gives the same instance each time, so a
  reset through it writes back the settings and the library it held, where the session
  repository, fresh at each request, drops them. Read by the reviewer of slot-store, not run. It
  held for `interface_config` before the lot; the lot adds the library to it. Only the
  integration tests use that repository.

- **The library sorts its entries case-sensitively.** `ObjectLibrary.entries`
  (`../e-footprint/efootprint/api_utils/object_library.py`) uses a plain `sorted`, so the panel
  lists "Team GPU inference server" before "Team database server". Seen in a browser by the
  reviewer of panel-and-load. The panel takes the library's order as it comes: a re-sort here
  would differ from the order the library saves and downloads in. The fix is the library's
  (`key=str.casefold` in `entries`), with mixed-case names in
  `tests/unit_tests/adapters/presenters/test_object_library_presenter.py`, whose names all open
  with the same case today.

- **The library reads any document as a library.** `load_object_library`
  (`../e-footprint/efootprint/api_utils/object_library.py`) accepts `{}`, `{"foo": 1}` or a bare
  `efootprint_version` as an empty library. Probed by the reviewer of library-files: the Object
  library panel answers 200 and replaces the model's library with an empty one. Open a file sends
  every document without System to Object library, as the plan says, so a file that is neither
  is taken there in silence. The fix is the library's: refuse a document with no e-footprint
  class and no version. No guard was written here.

## Leads for the global review

From slot-store:

- `model_builder/adapters/repositories/workspace_base.py`,
  `model_builder/domain/services/system_import_service.py`: the library's two key names have two
  homes once SLOT_METADATA_KEYS gains them (`object_library_of`, `write_object_library`). One
  constant for the pair?
- `model_builder/adapters/repositories/workspace_base.py`: the docstring of
  `with_fresh_system_id` lists the metadata keys by hand, stale once library-files adds two.
- `tests/unit_tests/domain/services/test_empty_model_predicate.py`,
  `tests/unit_tests/adapters/views/test_views_simplified_inputs.py`: still spell the old key pair
  by hand.
- `model_builder/adapters/repositories/session_system_repository.py`: a save from a repository
  that read earlier writes its held library back, so a load in one tab is lost to a save in
  another. The race `interface_config` already has.

From panel-and-load:

- `model_builder/urls.py`: the four routes are appended after `urlpatterns`, each under its
  `built` call, which cannot sit in the list literal. Fold them back into the list at the archive,
  once the strip took the calls off.
- `model_builder/adapters/presenters/object_library_presenter.py`: a render of the panel runs
  `load_object_library` and one `make` an entry. Accepted for a few entries; check that the add
  response of add-and-journey does not render the panel again.
- `model_builder/adapters/views/views_object_library.py`: the open view and the load view render
  the same template from the same context. One render helper once the add view is in? No
  integration test calls `open_object_library_panel` itself.
- `js_tests/build_fixtures.py`: one blank line before `def render_toolbar`, and the continuation
  indent of `OBJECT_LIBRARY_CASES`.
- ~~slot-store: `save_slot_metadata` writing the library alone has no test.~~ Crossed by
  `test_a_library_file_replaces_the_model_library`, whose fresh repository leaves
  `interface_config` unread (`37781758`).

From library-files:

- `model_builder/adapters/views/views.py`: the single-model branch of `upload_json` repeats the
  steps of `prepare_system_for_session` (upgrade, import, distinctify, `ModelWeb`). It did before
  the delivery; where the library is handed to the repository now differs between the two.
- `model_builder/application/use_cases/object_library.py`,
  `model_builder/domain/services/system_import_service.py`: a loaded library is stored at the
  current version (`object_library_to_json`), one opened in a model's file at its file's version,
  upgraded again at each read. A malformed `object_library` in a model's file is accepted on open
  and fails when the panel reads it.
- `model_builder/templates/model_builder/components/download_menu.html`: the single-link branch
  carries no `hx-swap-oob`. No out-of-band render reaches it today (a switch has two models, a
  load a library); one that did would land in the main target.
- `tests/integration/test_object_library.py`: the `LIBRARY` fixture is not a document
  `load_object_library` reads. Enough for persistence; does add-and-journey's test need a real one
  beside it, or in its place?
- `model_builder/adapters/views/views_object_library.py`: it imports
  `rendered_download_menu_oob` from `views_workspace`.

From add-and-journey:

- `model_builder/application/use_cases/object_library.py`: an add runs `load_object_library` on
  the whole document, which rebuilds every entry to copy one. `ObjectLibrary.make` needs a loaded
  library: a make of one entry from the document would be the library's to offer.
- `model_builder/adapters/views/views_object_library.py`: an add from a panel gone stale in a
  second tab (an entry no longer there, a library taken off) reaches the generic modal on a
  `KeyError` or a `TypeError`. The other views answer a stale tab the same way.
- `model_builder/templates/model_builder/side_panels/object_library.html`: the button's
  `hx-target` is chosen by `kind.id == 'servers'`, a second spelling of which list a kind's card
  joins, beside the add forms' `#server-list` and `#edge-devices-list`.
- `tests/e2e/journeys/test_add_a_server_from_the_library.py`: the add has no browser test but the
  journey. That the panel stays open is held by the second click of "An entry added twice"; that
  an edge device joins its own list is masked by the first edge device's redraw of the canvas.
- `tests/integration/test_object_library.py`: the add's test reads the library back through a
  fresh repository, Redis first, never the Postgres payload. A probe saw both keep it.

## End-of-run gate

## Spend
