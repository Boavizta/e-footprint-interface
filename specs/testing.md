# Testing — e-footprint-interface

This is the canonical testing guide. `tests/AGENTS.md`, `tests/integration/AGENTS.md`, and `tests/e2e/AGENTS.md` are thin pointers to this file.

## Test layers

| Layer | Location | Framework | When to use |
|-------|----------|-----------|-------------|
| JS unit | `js_tests/` | Jest + jsdom | Pure JS logic that can be tested without a browser (math utils, DOM manipulation helpers) |
| Python unit | `tests/unit_tests/` | pytest | Single-class behaviour: entity hooks, form parsing, view parameter mapping, UI config providers |
| Integration | `tests/integration/` | pytest | Cross-layer workflows without a browser: create/edit/delete round-trips, cascade deletion, calculated attributes |
| E2E | `tests/e2e/` | Playwright + pytest | Full user workflows in a real browser; anything involving HTMX swaps, JS interactions, or rendered output |
| Narrative | `tests/narratives/` | pytest | One flow crossed in order through its `narrate` calls, to draw its page; see [Narrative tests](#narrative-tests-testsnarratives) |

## Running tests

```bash
# Python (all)
poetry run pytest

# Specific layer
poetry run pytest tests/unit_tests
poetry run pytest tests/integration
poetry run pytest tests/e2e --base-url http://localhost:8000   # requires running server

# Jest
npm run jest

# VS Code review-link extension (Node's own runner, separate from js_tests/)
node --test tools/vscode-plan-review-links/extension.test.js

# Comprehension tools (vitest and tsc, from the folder's own packages: npm --prefix comprehension_harness ci)
npm --prefix comprehension_harness test
npm --prefix comprehension_harness run typecheck

# Their Python stack (the source index, the title reader, the collector) and the narratives it records
poetry run pytest comprehension_harness/python/tests
poetry run pytest tests/narratives

# The journeys drawn from a run (their own server, one process), then their pages
# (a running `npm run comprehension` draws the pages itself after a run)
poetry run pytest tests/e2e/journeys
npm run journey:render

# Shared-file synchronization script
python3 scripts/test_sync_agent_tooling.py
```

The browser tests take the server's address from `--base-url`, and without it from `base_url` of `pyproject.toml`, `http://localhost:8000`. On another port, name it on both sides: `poetry run python manage.py runserver 127.0.0.1:<port>`, then `poetry run pytest tests/e2e --base-url http://127.0.0.1:<port>`. An agent starts its server on a free port and names it, and checks before the suite that what answers there is this application (`curl -s http://127.0.0.1:<port>/ | grep "<title>e-footprint</title>"`): a port can be held by another server, and a run against it says nothing of the code.

## Key shared fixtures — `tests/fixtures/system_builders.py`

| Fixture | What it provides |
|---------|------------------|
| `minimal_system` | A complete efootprint `System` object |
| `minimal_system_data` | The same system serialized to dict |
| `minimal_repository` | `InMemorySystemRepository` loaded with `minimal_system_data` |
| `minimal_model_web` | `ModelWeb` wrapping `minimal_system` |
| `empty_repository` | `InMemorySystemRepository` with no system |
| `default_system_repository` | Repository with default data and calculated attributes computed |
| `create_hourly_usage()` | Helper returning an `ExplainableHourlyQuantitiesFromFormInputs` |

Both `InMemorySystemRepository` and `SessionSystemRepository` support `interface_config` (in-RAM storage, merged on `save_data()`). Set `repository.interface_config = {...}` before `persist_to_cache()` to test config persistence.

## Python unit tests (`tests/unit_tests/`)

Organised by Clean Architecture layer:

- `domain/entities/` — one test class per web wrapper entity; use snapshot tests for form generation via `assert_creation_context_matches_snapshot()`.
- `application/use_cases/` — test orchestration, hook dispatch, return types.
- `adapters/` — view parameter mapping, form parsing, repository, UI config providers.

## Integration tests (`tests/integration/`)

These are integration tests of the Clean Architecture layer (adapters → use cases → domain), run **without Django** by relying on `InMemorySystemRepository`.

### Goals

- Validate end-to-end flows (create / edit / delete) via:
  - `model_builder.adapters.forms.form_data_parser.parse_form_data`
  - `model_builder.application.use_cases.*`
  - `model_builder.domain.entities.web_core.model_web.ModelWeb`
- Keep tests **easy to write, read, and maintain**.

### Non-goals

- No Django request/session scaffolding.
- No testing of HTML rendering / templates / HTMX responses.

### Form data generation (preferred workflow)

Always build "HTTP-like" form payloads with `tests.fixtures.form_data_builders.create_post_data_from_class_default_values`, then parse them with `parse_form_data(post_data, post_data["type_object_available"])`, and feed the parsed dict to the use case.

`create_post_data_from_class_default_values(...)`:

- Fills scalar quantity defaults as `Class_attr` + `Class_attr__unit`.
- Uses web-wrapper defaults (`*.default_values`) when available.
- Supports nested forms and explainable objects "form_inputs" via `__` overrides.

Patterns:

- **Plain scalar/ids overrides:** pass overrides as clean keys; the helper prefixes them.
  - `create_post_data_from_class_default_values("X", "Job", server=server_id)` becomes `Job_server = server_id`.
- **Nested object forms:** pass `*_form_data` dicts; the helper JSON-encodes them.
  - `create_post_data_from_class_default_values("Server", "Server", Storage_form_data=storage_post_data)`
- **ExplainableObject form inputs:** override with `attr__form_input_key=value`.

### Use case execution

- Pass `input_catalog` from `model_builder.adapters.presenters.simplified_inputs` explicitly so structural changes maintain saved selections.
- Create: `CreateObjectUseCase(repository, input_catalog).execute(CreateObjectInput(...))`
- Edit: `EditObjectUseCase(ModelWeb(repository), input_catalog).execute(EditObjectInput(...))`
- Delete: `DeleteObjectUseCase(ModelWeb(repository), input_catalog).execute(DeleteObjectInput(...))`

### Assertions

Prefer **structure-based** assertions over full JSON equality. Use a helper like `_current_structure(ModelWeb(repo))` (class → set(ids)).

For computed impacts, assert coarse signals:

- "network use footprint increases after increasing data transferred"
- "emissions series is non-empty and non-zero for key categories"

### Dict-based relationships

For testing edge device groups and other dict-based relationships, use the dict mutation view functions directly or build dict-count form payloads. See existing tests in `test_edge_device_groups.py` for patterns.

### View-layer smoke tests for results endpoints

`test_results_views_smoke.py` is the **one exception** to the "no Django request/session scaffolding" non-goal. It parametrizes a handful of minimal-model archetypes (web, edge without server need, edge with server need, edge with device groups), drops each into the session, and hits a real results endpoint (currently `sankey-diagram/`) end-to-end. Purpose: catch view-layer integration failures (session repository, ModelWeb rebuild, parameter shape, real Sankey build) on each archetype shape without paying the cost of a Playwright e2e.

Two patterns are load-bearing and must be preserved when extending:

- **`monkeypatch.setenv("RAISE_EXCEPTIONS", "1")`** — bubbles the underlying view exception for direct diagnostics instead of wrapping it in an HTTP 500 error-modal response.
- **Do not mock `ImpactRepartitionSankey` or other results builders.** The unit tests in `tests/unit_tests/adapters/views/test_sankey_views.py` mock it for speed; this smoke deliberately doesn't, so attribution-path bugs in efootprint surface here.

### Coverage rule for new efootprint API consumption

When a feature reaches into a new public efootprint API (a method/property/dict-attr on a `ModelingObject` subclass that no existing interface test path was already exercising), add either an integration assertion (Clean Architecture layer) or an entry in `test_results_views_smoke.py` (new archetype or endpoint) that exercises the new call site. The library covers `cached_property` automatically via `run_test_materialize_all_cached_properties`, but plain `@property`, methods, and dict lookups need an explicit interface-side touch. The `task-review` skill flags this as a checklist item.

## Narrative tests (`tests/narratives/`)

A narrative test crosses one flow in order so that its page can be drawn
(`npm run comprehension:render`, then its page under `specs/comprehension_harness/narratives/`, which
`specs/comprehension_harness/index.html` lists). The flow tells
itself: `narrate` at each step and `event` at its cause, imported from `model_builder/narrate.py`
and inert outside a test run. The test declares the narrative with `comprehension_harness/python/declare.py`:

- `@narrative("<title>")` on a test class; the first paragraph of its docstring is the summary.
- Its first test is the reference case, the one the page tells step by step, unless another is
  marked `@canonical`. The other tests are variants: a refusal, a failure.
- Assert what the flow gives, as any test does. The steps are recorded, not asserted.

`comprehension_harness/python/collector.py` is loaded for every pytest run and writes what each test crossed
under `node_modules/.cache/comprehension_harness/stories/`, one file a test file; a test that
crosses no call costs nothing. `npm run comprehension:render -- --check` holds a narrative
to its form: every step after a cause, every sentence within its budget, every symbol it names
found. How each declaration is spelled: `.agents/repository.md` § "The stack".

The stack's own tests are `comprehension_harness/python/tests/`, run by CI and by hand when the
stack or `model_builder/narrate.py` changes; a bare `pytest` run leaves them out (`testpaths`). They run its commands as the tools do, on small projects written to a
temporary folder. Four of them hold what production relies on: the calls do nothing and never call
a watch where no collector is installed; their module imports the standard library alone;
`model_builder/narrate.py` is a copy of the reference these two are held on,
`comprehension_harness/python/narrate.py`; and this repository's own source passes the index's
refusals, so a call whose arguments Python would compute in production fails the suite.

## E2E tests (`tests/e2e/`)

The opt-in sequential usage-journey benchmark lives with its modeling evidence in
`specs/e-footprint-modeling/benchmarks/`. It reuses the synchronous Playwright fixtures and page objects; its README
documents local/hosted invocation and the privacy-safe JSON/CSV output contract.

### Philosophy: minimal, non-redundant

Each test should cover a **distinct user workflow**. Avoid redundant tests that are subsets of each other.

- **Bad:** Separate tests for "create one item" and "create multiple items" — the multiple test already covers single creation.
- **Bad:** Testing a UI behavior in isolation when another test already exercises it as part of a workflow.
- **Good:** One test that creates multiple items, implicitly covering single creation.
- **Good:** Testing chart behavior inline while testing usage pattern creation.

Test behavior through the boundary that owns it: parser tests cover decoding, integration tests cover domain validation,
and E2E tests operate visible controls. Mutate hidden transport fields only in an explicitly adversarial scenario.

<!-- @planned bug-fixes-2026-10#edge-lists-keep-their-elements This section and the last sentence of the bug-batch reproductions say that a browser reproduction runs on its own server. -->

### AI bootstrap browser harness

`tests/e2e/test_ai_bootstrap.py` runs against a server of its own: the module uses a transactional test database and
pytest-django's `live_server`, launches synchronous Playwright inside the database fixture lifetime
(`in_process_page` of `tests/e2e/utils.py`), and takes the `isolated_bootstrap` fixture of `tests/e2e/conftest.py`,
which assigns unique in-memory caches and replaces the provider with a local fake. It uses a dummy key and never calls
a paid inference service. Its module-local `base_url` override points to that isolated server; do not run these flows
against the shared development server. The journey tests under `tests/e2e/journeys/` are served the same way and take
the same fixture. The rest of the E2E suite still uses the ordinary local server and can run with `-n 4` after the
AI module has completed.

### Test data: programmatic fixtures

Build test data using efootprint classes, not JSON files. Use `from_defaults()` where available.

```python
@pytest.fixture
def edge_system_in_browser(model_builder_page: ModelBuilderPage):
    edge_device = EdgeComputer.from_defaults("Shared Edge Device", storage=edge_storage)
    process1 = RecurrentEdgeProcess.from_defaults("Process 1", edge_device=edge_device)
    edge_function1 = EdgeFunction("Function 1", recurrent_edge_device_needs=[process1])
    journey1 = EdgeUsageJourney.from_defaults(name="Journey 1", edge_functions=[edge_function1])

    system_data = deepcopy(EMPTY_SYSTEM_DICT)
    system_data.update(system_to_json(journey1, save_calculated_attributes=False))
    add_only_update(system_data, system_to_json(journey2, save_calculated_attributes=False))

    return load_system_dict_into_browser(model_builder_page, system_data)
```

### Journey tests (`tests/e2e/journeys/`)

A journey test walks a flow screen by screen so that its page can be drawn from the run:
`specs/design/journeys-generated/<journey>.html`, gitignored, written by `npm run journey:render`
(`comprehension_harness/README.md` § "The Python stack"). It is a test class under
`@journey("<name>", who=…, wants=…, now=…)`; each test is a case, the first the reference run
and the others its variants, and `screen(page, "<id>", why="…")` marks a screen once what makes
it reached has been waited for. Between two screens the page shows the user's actions and the
`event` and `narrate` calls the server crossed for each.

- **Its job is to show screens, not to hold rules.** A rule stays in the E2E test that asserts
  it; a journey case asserts only what tells it has reached the next screen. A variant is worth
  a case when it is a screen, or a state of one, worth seeing.
- **It runs on a server of the test process**, as the AI bootstrap module does: `page` and
  `base_url` of `tests/e2e/journeys/conftest.py`, and `isolated_bootstrap` for a flow that calls
  the provider. Run the folder alone, in one process: under `-n 4` its cases are skipped, since
  the process that runs a journey rewrites its folder.
- **Two runs write the same captures.** `pinned_server` of that conftest pins what the server
  draws at random, the ids of the objects it creates and the CSRF token; the helper pins the
  browser's clock, time zone and locale, and `VIEWPORT` of that conftest is the one size this
  project's journeys are captured at. A capture that still moves between two runs
  names something else to pin there.
- **A feature that changes a screen of a journey** declares it in the journey test: a planned
  screen with its mockup (`@planned_screen` for one the feature adds), and a `@planned_case` per state worth seeing
  (`.agents/repository.md` § "The stack").

**Key helpers** (from `tests/e2e/utils.py` and `tests/e2e/conftest.py`):

- `EMPTY_SYSTEM_DICT` — minimal valid system dict as starting point.
- `add_only_update(target, source)` — recursively merges dicts, only adding missing keys.
- `load_system_dict_into_browser(model_builder_page, system_data)` — loads system dict into browser session.

**Prefer `from_defaults()`:** most efootprint classes have a `from_defaults()` class method that creates objects with sensible defaults, avoiding verbose `ExplainableQuantity` construction.

### Page Object Model

Use page objects from `tests/e2e/pages/` for all interactions. Add new methods there rather than writing raw Playwright calls in tests.

### HTMX interactions

Use `click_and_wait_for_htmx()` from `tests/e2e/utils.py` for HTMX-triggered clicks. It resolves submit buttons through their
owning HTMX form and waits for the HTTP response. POSTs also wait for the complete response body and for that source's request class
to clear; HTMX releases its temporary control locks at the same moment. Read clicks retain their response-only wait; unrelated pending reads do not
block save completion.
Before clicking it does not wait for pending reads. Controls without HTMX attributes, such as the Simplified-inputs
toggle, are only clicked; assert their rendered outcome.
Use `wait_for_htmx_idle()` when the next action requires a complete request cascade, such as Sources export after the initial
Sankey load. Readiness comes from lifecycle state, not a fixed sleep.
Both helpers wait on the request class alone. Settling classes never persist: HTMX settles synchronously, so they are gone once a
request's swap completes.
Side-panel form submissions use `SidePanelPage.submit_and_wait_for_close()`, which waits for newly swapped content to be
processed before clicking, validates the form response, and waits for HTMX's request class to clear before returning.
Test HTMX behaviour through rendered outcomes (text, attributes, enabled state, request count). Do not dispatch synthetic HTMX
lifecycle events to reproduce a sequence; drive the real request, or assert the rendered result.
Opening Results also starts descendant Sankey configuration requests; wait for that complete HTMX cascade before the next edit.

For rejected Simplified value/provenance saves, assert that the error modal and accepted-field replacement both process,
the field shows `Not saved`, and its submitted value is gone. A rejected focused timeseries Save also closes the panel.
Exports use accepted saved state. Ordinary blur/Enter/provenance autosaves temporarily disable buttons and native
fields in both resident Simplified-input workspaces. The two-model Export toggle cannot newly open while disabled;
the one-model direct link and already-open menu links retain native destinations. Hold a save before persistence to
assert those links download the old accepted state, then check a fresh export after the save ends. Without that hold,
the file can contain the edit if persistence wins the race. A finished save never replays a click made while the toggle was disabled. An idle native-invalid draft can export the previous
saved value without a request; a server-rejected save restores accepted fields and requires dismissal of the error
before a fresh export. Configure export while dirty is blocked in place with a notice; clean Configure export stays on
that screen. Other Configure exits retain Save/Discard/Stay. Workspace exports include accepted values from parked models. The focused export E2E
coverage is in `test_native_export_during_field_save_uses_repository_state` and
`test_disabled_export_toggle_never_replays_after_field_save`; Configure coverage is in
`test_configure_export_blocks_dirty_controls_and_clean_export_stays_open`.

### Edge-paradigm tests

Edge add-buttons are hidden by default (`body.edge-modeling-off`). Tests that click them must opt in via the `edge_modeling_enabled` fixture — typically `@pytest.mark.usefixtures("edge_modeling_enabled")` on the test class.

### First-run guided tour

The once-ever guided tour auto-runs on a fresh `efootprint_onboarding_seen` localStorage flag — which every Playwright context has by default — and its overlay would block the canvas and side panel in unrelated suites. The `model_builder_page` fixture therefore sets the flag (via `add_init_script`) so the tour stays dormant, mimicking a returning user. Tests that exercise the tour itself opt in with `@pytest.mark.onboarding_first_run` (see `test_onboarding.py`), which skips the suppression so the tour auto-runs.

### Test structure

- One test file per domain concept (servers, jobs, usage patterns, etc.).
- Group related tests in classes.
- Use descriptive test names that explain the workflow being tested.
- Mark all E2E tests with `@pytest.mark.e2e`.

## What NOT to test in the interface

Domain computation correctness (carbon math, Sankey flow values, timeseries generation) is tested in the e-footprint library's own test suite. Interface tests cover parameter mapping, response structure, and UI behaviour only.

## Style guardrails

- Keep tests short, linear, and readable.
- Use double quotes for strings.
- Respect 120-character lines and don't systematically break lines between parameters.
- If you must add new test data, extend the generic form builder first rather than writing class-specific builders.

## JS unit tests (`js_tests/`)

Add files here for JS logic that is complex enough to fail silently if broken and that doesn't require a real browser. The jsdom environment is sufficient for DOM manipulation helpers.

Run with `npm run jest`. Jest config is in `package.json` (`"testEnvironment": "jsdom"`).

When a test exercises JS that manipulates a real Django partial, do **not** hand-roll the markup in JS — declare a named case in `js_tests/build_fixtures.py` (`CASES`) and `mount("<fixture-name>")` from the test. The npm `jest` script renders `js_tests/fixtures/*.html` from the actual templates before running jest, so a class rename or attribute change in the template fails its tests instead of silently drifting. Generated fixtures are gitignored. See `source_metadata.test.js` for the pattern.

## Flakiness

If a test fails on the first run but passes on retry, **flag it explicitly** to the developer as a flaky test rather than silently re-running.

### Known artifact: DB-cache writes lost under the parallel harness (SQLite)

Locally the `postgres` cache alias is Django's `DatabaseCache` on **SQLite**. Under the `-n 4`
e2e harness, concurrent writes to the single SQLite file contend on the whole-DB write lock;
`DatabaseCache._base_set` then catches the `DatabaseError` and **silently returns `False`**, so
the write is dropped with no exception. Any feature that hands content between two sequential
requests through this cache can therefore see the second request read `None`. The calculus-graph
iframe is the known case — it shows "Graph content expired" — and `test_calculus_graph.py` retries
the *parent* navigation (which mints a fresh cache key + re-writes) rather than reloading the
single-use iframe URL. This is a local/CI SQLite concurrency artifact, **not** a production bug:
production uses real Postgres (and Redis), which handle concurrent writes to distinct keys fine.
`CacheBackend.set` logs a warning when a DB-cache write is dropped so the loss is observable.

## Bug-batch reproductions

A `bug-fixes` diagnosis commits, for each piece of a confirmed bug's fix, one test that asserts the expected behavior and fails for the diagnosed reason, declared `@reproduces("<feature>#<piece>: <title>")` (`comprehension_harness/python/declare.py`). A run expects its failure, strictly, so the suite stays green until the fix, which declares it `@titled` under the same title and edits none of its lines: the plan's approval holds them. It observes everything it needs, then asserts once, at its end, one value of named observations. Run one unmasked with `pytest --runxfail <test ids>` to read the real failure. An existing passing test is never turned into a reproduction. Jest has no such declaration: a bug that shows in JavaScript is reproduced through a tier that has one, or its diagnostic says why none is written. Rules and exceptions: `.agents/skills/bug-fixes/SKILL.md#the-reproduction`.

The plan page gives each reproduction a debug link, through [Plan Review Links](../tools/vscode-plan-review-links/README.md). It launches the test under Python Debugger using its Poetry environment and `--runxfail`, with output in Terminal and Debug Console; set breakpoints first to inspect variables, or let it finish for the traceback. A debug run writes no story. A reproduction a browser runs requires a running local Django server.

## A probe outside the suite

What no test reaches is run by a script in a scratch folder outside the repository's tree: a reviewer's check of a path, a look at what a response does in a browser. Nothing of it is committed, and it touches neither `db.sqlite3` nor the server a developer runs.

- **Without a browser**, no server and no database: from the repository's root, with `PYTHONPATH=.` and `DJANGO_SETTINGS_MODULE=e_footprint_interface.settings`, the script calls `django.setup()`, builds a `ModelWeb` on an `InMemorySystemRepository`, and calls the use case and the presenter as the integration tests do.
- **A server of its own**: a settings module in the scratch folder imports `e_footprint_interface.settings` whole and sets `DATABASES` to a SQLite file of that folder. With the folder on `PYTHONPATH` and the module's name in `DJANGO_SETTINGS_MODULE`, run `poetry run python manage.py migrate`, then `poetry run python manage.py createcachetable` (the `postgres` cache alias is a table of the database), then `poetry run python manage.py runserver 127.0.0.1:<port> --noreload` on a port nothing holds.
- **A browser**, as the suite drives one: Playwright's synchronous API, a context opened with `base_url` at that server, and a `ModelBuilderPage` of `tests/e2e/pages` on its page, the repository's root on `PYTHONPATH`. What the fixtures set is set by hand in `localStorage`: `efootprint_onboarding_seen` to `true` before the first load, or the guided tour covers the canvas, and `efootprint.edgeModeling` to `on` where the edge add-buttons are clicked.
- **A drag** is a press on the card, some twenty mouse moves to the target and a release, in a viewport tall enough to show both ends; then read the list's order and the status of the save's response. `drag_to` in a 1280×720 window fails on a list below the fold.
- **One test run alone** takes `COMPREHENSION_STORIES=off` in its environment: the run writes no story, where it would otherwise leave the test's file with that one story.
