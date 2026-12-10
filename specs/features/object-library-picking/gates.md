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

- **Open a file loads a single model by steps of its own.** The single-model branch of
  `upload_json` (`model_builder/adapters/views/views.py`) repeats `load_system_into_session`:
  upgrade, import, distinctify, `ModelWeb`, persist. Read by the global reviewer. It did before
  the delivery; the delivery gave each of the two its own line handing the document's library to
  the repository. One loading path would also hand over `interface_config`, which changes how a
  reset, an example and Start with AI take the session's settings: outside this feature.

- **Your local `tests/integration/test_private_json_files_smoke.py` skips a file that carries a
  library.** It is gitignored, so no commit could change it. It lists the metadata keys by hand
  and reads `object_library` as a class unknown to e-footprint. Build its set from
  `SLOT_METADATA_KEYS`, as `tests/unit_tests/domain/services/test_empty_model_predicate.py` now
  does (`52966be5`).

## Leads for the global review

All settled by the global review.

- ~~The library's key names have two homes.~~ One module, `OBJECT_LIBRARY_KEYS` (`52966be5`).
- ~~The docstring of `with_fresh_system_id`, the key pair spelled by hand in tests.~~
  `52966be5`. `test_views_simplified_inputs.py` is left: its model carries no library.
- ~~A held library written back across tabs.~~ Nothing done: the race `interface_config` has.
- ~~The routes appended after `urlpatterns`.~~ For the archive, below.
- ~~A render of the panel runs one `make` an entry.~~ Nothing done: the add's response never
  renders the panel.
- ~~The open and load views render the same template.~~ Nothing done: two lines, and the
  journey's case holds the panel with no library.
- ~~`js_tests/build_fixtures.py`, its blank line and indent.~~ `718de377`.
- ~~`upload_json` repeats `prepare_system_for_session`.~~ Parked: "Found on the way".
- ~~A library stored at its file's version, a malformed one accepted on open.~~ The import
  stores it as the library writes it again (`2c482a03`); the `LIBRARY` fixture is a real library.
- ~~The single-link branch of `download_menu.html` has no `hx-swap-oob`.~~ Nothing done: no
  out-of-band render reaches it.
- ~~`rendered_download_menu_oob` imported from `views_workspace`.~~ Nothing done: no cycle.
- ~~An add loads the whole library to copy one entry.~~ Nothing done here: a make of one entry
  would be the library's to offer.
- ~~An add from a stale tab reaches the generic modal.~~ Nothing done: as the other views.
- ~~`hx-target` chosen by `kind.id`.~~ Nothing done: the canonical list ids, as the add forms.
- ~~The add has no browser test but the journey; its test reads Redis alone.~~ Nothing done:
  the integration test holds the edge device with its components, and the edit's test asserts
  both payloads for the same save.
- The global review's own: the architecture pages said the export dropdown needs two models
  (`f968c1da`); the add read the slot's payload twice (`1bb7d401`); +Add's refusal of a
  comparison file had no test (`b2ed1b41`).

For the archive, pages that are silent, not false:

- `specs/architecture/persistence.html`: the slot's document carries the library beside
  `interface_config`; `SLOT_METADATA_KEYS` is the one list; `save_slot_metadata` writes the held
  settings and library; a held library against a slot not read yet; the library's download.
- `specs/architecture/workspace.html`: a duplicate, a re-id and a comparison file carry each
  model's library through `SLOT_METADATA_KEYS`; a nameless library is named after its file.
- `specs/architecture/rendering.html`: the Object library side panel, its routes and
  `object_library.js`; the add answers with the created-object response, the panel left open;
  the export menu swapped out of band on a switch and on a load.
- `specs/architecture/forms-and-relationships.html`: `persist_created_object`, the shared end of
  a creation and of the library's add.
- `specs/architecture/layers-and-wrappers.html`: the session repository holds the library as it
  holds `interface_config`; `FileKindError` in the import.
- `specs/conventions.md`: the tooltip disposal also runs on `htmx:oobBeforeSwap`.
- `AGENTS.md`: a router row for the Object library.
- `model_builder/urls.py`: fold the four appended routes back into `urlpatterns` once the strip
  took the `built` calls off.

## End-of-run gate

Run at `420c26ca`, on the library checkout the path dependency names.

- `poetry run pytest --ignore=tests/e2e -n 4`: 1273 passed, 1 failed, 4 skipped, 3 xfailed. The
  failure is the one of "Found on the way":
  `tests/integration/test_efootprint_version.py::test_default_reference_system_data_has_current_efootprint_version`,
  `assert '27.3.0' == '27.4.0'`.
- `npm run build:js:dev`, then `npm run jest`: 25 suites, 308 tests passed.
- `poetry run pytest tests/e2e -n 4 --base-url http://127.0.0.1:8001`, against a `runserver`
  started for the run on the settings' default SQLite database: 175 passed, 15 skipped,
  5 xfailed, none failed. No timeout this time (see "Watch in normal use").
- `poetry run pytest tests/e2e/journeys`: 14 passed. `npm run journey:render` wrote the spec
  page (2 screens, 0 cases) and printed 20 accessibility notices on the names of controls of
  other journeys' screens (home, loaded-example, returning-canvas), none on this feature's.
- `npm run map -- check object-library-picking`: the plan passes.

## Spend

```
Usage snapshot: 970 requests · USD API-equivalent (tokens only) · rates 2026-12-01
Known subtotal: 63.5071; unpriced: 0; unattributed: 0
Known tokens: input 2,058; cached 135,132,861; write 2,603,973; output 672,919
Coverage: 0 source errors; 1 registered intervals missing measurements. Standard mode assumed for 0 requests.
  gate: 0.0045 (follow-up 0.0000); 1 requests; claude-haiku-5-5; effort medium
  global-review: 0.1258 (follow-up 0.0000); 1 requests; claude-opus-5-5; effort high
  implementer: 12.5584 (follow-up 2.4043); 269 requests; claude-opus-5-5; effort medium
  light: 0.0109 (follow-up 0.0012); 12 requests; claude-haiku-5-5; effort medium
  main: 19.9412 (follow-up 0.0000); 234 requests; claude-fable-5-2, claude-opus-5-5; effort high, medium
  reviewer: 14.7167 (follow-up 5.6620); 285 requests; claude-opus-5-5; effort high
  reviewer-global: 4.5871 (follow-up 2.2618); 88 requests; claude-opus-5-5; effort high
  supervisor: 11.5624 (follow-up 0.0000); 80 requests; claude-fable-5-2; effort high
Unassigned-to-task overhead: 63.5071. No inference about completed-task quality or subscription limits.
```

The report is the feature's, all stages. Every line but `main` is this run, 43.57 together;
`main` is read as the sessions of the earlier stages, which the run did not check.
