# Repository-specific workflow guidance — e-footprint-interface

This file is this repository's own: no synchronization writes it. The skills under
`.agents/skills/` and the roles under `.agents/roles/` are written for any project and read what
is particular to this one here. `AGENTS.md` stays the entry point and wins where the two differ:
its § "Read this first" and § "Where things live" say where the rules, the architecture, the
mission, the features in flight and the parked work are, and none of it is repeated here.

## Documents

What `comprehension_harness/workflow.md` § "Documentation ownership" speaks of is here:

- **Rules**: `specs/constitution.md`, `specs/conventions.md` and `specs/testing.md`. No skill weakens
  a gate.
- **The architecture hub**: `specs/architecture/index.html`. Read it, then only the pages that own
  what the work touches.
- **The design hub**: `specs/design/index.html`. The journeys drawn from a browser test tell what the
  user sees; the hand-drawn ones under `specs/design/journeys/` stay the record of a flow until a
  drawn one replaces it.
- **The other reference documents**: the table of `AGENTS.md` § "Where things live", with `README.md`
  and `INSTALL.md` for a visitor of the repository.

## Feature shaping

Apply
[the mission's eco-design and feature priorities](../specs/mission.md#eco-design-and-feature-choices)
before fixing scope. Prefer lean capabilities and negligible extra user effort over complex
convenience machinery; preserve saved-state correctness, and assess runtime and resource costs
separately.

## Branches and checkouts

- **The integration branch** is `dev`.
- **A checkout of its own**, for a feature built beside another, is a worktree that stands next
  to this checkout, so that `../e-footprint` resolves from it: the path dependency when `dev`
  carries one, and `repositories` of `comprehension.config.json`. Every such worktree imports the
  one library checkout, so library work that two features built side by side rely on is numbered
  before both. Each has its own `db.sqlite3`, and its browser tests a port of their own
  (`specs/testing.md` § "Running tests").

## The stack

The Python stack of the comprehension harness is written to its contract
(`comprehension_harness/stack.md`), and `comprehension.config.json` names its commands. One flow
is narrated, the AI-assisted bootstrap (`tests/narratives/test_ai_bootstrap.py`). Other flows stay
outside narratives unless a guide would materially help the reader, following
`comprehension_harness/workflow.md` § "Narratives". The same flow has a journey drawn from a run,
*Start a modeling with AI* (`tests/e2e/journeys/test_start_a_modeling_with_ai.py`). A feature in flight on `plan.html` and `tasks.md` is finished by hand or
ported; a bug batch is planned in pieces too (`bug-fixes`, `bug-fixes-plan`).

| The method says | Here |
|---|---|
| The calls | `from model_builder.narrate import narrate, event, section, planned, built`, always by name. The file is this project's copy of `comprehension_harness/python/narrate.py`, held identical by a test and never edited here. Standard library only, so `domain/` and `application/` import it; inert unless a test run installed the collector. The sentence is a literal string and the watch a lambda, `narrate("…", lambda: {"count": n})`: the index refuses anything Python would compute in production |
| A place that changes, a place that goes, a shell | `planned("<feature>#<slug>:<place>", "<sentence>")` on existing code, the place a short kebab-case name of the site's own within its piece; `planned.remove("<feature>#<slug>", "<sentence>")` in a function that goes, which names no place. What the place does now, on a `planned(…)` of existing code whose sentence does not say what goes: `today="<what it does now>"`, a literal string. A shell is a new function whose whole body, under an optional docstring, is the `planned("<feature>#<slug>:<place>", …)` call then `raise NotImplementedError("planned: <feature>#<slug>")`. One call a line |
| New code a shell cannot announce | `# @planned <feature>#<slug>:<place> <sentence>` where the code will stand, for a method the product would reach were it a shell: a hook a class is asked for by its name (`can_delete`, `delete_side_effects`), an override of a method that exists. Built, the method holds the `built` call of that tag as its first line. A comment with no place is a line of a doc, a note on a test |
| A place that is code | `built("<feature>#<slug>:<place>")` on a line of its own where the change is, `built` imported from `model_builder.narrate` as `planned` was; in a template, `{% built "<feature>#<slug>:<place>" %}`; in a script or a stylesheet under `theme/`, where no call is read, the comment `// @built <feature>#<slug>:<place>` on the line above the change, announced by a `// @planned <feature>#<slug>:<place> <sentence>` comment where the code will stand. In Python it is a statement of a block that holds something else: never an expression's operand, nor all a block holds, which the strip refuses |
| Evidence of a bug, and what a place should see | `planned.evidence("<feature>#<slug>", "<what is seen here today>", lambda: {…}, expect={…})`, on the line the bug shows at; `expect=` on a `planned(…)` call too. `expect` is a literal dict, a key of the watch each, or a lambda giving one where the right value depends on the crossing. `distinct="<key>"`, or a tuple of keys, on either call: the keys of the watch each crossing should see a value of its own for |
| A call in a template | `{% load narrate %}` of `model_builder/templatetags/narrate.py`, then one tag a line: `{% narrate "…" key=value %}`, `{% event "…" %}`, `{% section "…" %}`, `{% planned "<feature>#<slug>:<place>" "…" key=value expect key=value today "…" %}`, `{% evidence "<feature>#<slug>" "…" key=value expect key=value %}`, `{% built "<feature>#<slug>:<place>" %}`. The pairs are the watch, those after `expect` what the place should see, and the keys after `distinct` those each crossing should see its own value for (`… id=row.id distinct id`), and the literal after `today` what a planned place does now; the tag renders nothing. On a template line that runs, a site is a tag, never a comment |
| A reproduction | `@reproduces("<feature>#<slug>: <title>")` of `declare.py` on a written test that fails today: a run expects the failure, strictly. Built, it becomes `@titled("…")` under the same title. It observes, then asserts once at its end. Several cases: `cases = observed_cases()` of the same `declare.py`, `with cases.see("<case>", {"<key>": <what it should be>}) as seen:` around each, whose body fills `seen` and asserts nothing, then `cases.hold()` as the last line. A plain run reads it XFAIL and hides how it fails: `poetry run pytest <file> --runxfail` runs it as a test like another, and shows the failure. Its helpers, held with it by the approval, are read from its file's text, at its top level: the fixtures its parameters ask for, the functions, classes and constants it names and binds nowhere itself, and what those name in turn. A fixture of a `conftest.py`, an autouse fixture and a mark of the module are not |
| A planned test | `@planned_test("<feature>#<slug>: <title> [<rule-slug>]")` of `comprehension_harness/python/declare.py` on a test function with an empty body, the bracket only when the test owns a rule of `spec.md`: skipped by a run, listed by the plan. In a jest file of `js_tests/`, `test.todo('<feature>#<slug>: <title> [<rule-slug>]')` |
| A written test of a plan | The same title under `@titled("…")` once the body is written: `@planned_test` refuses a body. A test with neither is titled by its function's name, and a parametrized case adds pytest's `[case]`. In jest, `test('<the same title>', …)` |
| A test of a script | The jest files `js_tests/**/*.test.js` are test files of the plan, read by the TypeScript stack's title reader (`otherStack` of `comprehension.config.json`): the lot check holds a jest test added or deleted as it holds a pytest one. A jest test writes no story, so it reaches no site, belongs to no narrative and is no reproduction |
| A narrative, its reference case | A test class under `@narrative("<title>")` of the same `declare.py`, in a file under `tests/narratives/`. `rides_on=("<title>", …)` names the narratives it rides on; `tags=("mechanism",)` labels the inner workings other flows stand on, `tags=("doc",)` documentation generation and authoring. Its summary is the first paragraph of the class docstring. Its reference case is its first test, or the one marked `@canonical`; a reference case is not parametrized |
| What each test crossed | `comprehension_harness/python/collector.py`, a pytest plugin `tests/conftest.py` loads for every run, under pytest-xdist too: one story file a test file under `node_modules/.cache/comprehension_harness/stories/` |
| The source index, the test titles, the strip | `source_index.py`, `titles.py` and `strip.py` of `comprehension_harness/python/`: the three commands of the configuration, standard library only, run as `python3 -m comprehension_harness.python.<name>`. The index reads the Python files of the product folders; a JavaScript file has no call site, and its places are comments |
| A section of a long chain | `section("<headline>")`, a literal string alone, above the first step it heads |
| A narrative a journey tells | `@narrative("<title>")` of `declare.py` on the journey's class, or on a class inside it where only some of its cases tell it, with the narrative's summary as the docstring. It names no `rides_on`: the run shows what it rides on. Its story starts at `seeded(page)` where a case calls it. A cause no code of the app says is `event("The user …")` in the case itself: opening the page is one, said before the `goto`, unless the case opens on its seed. It is recorded by `poetry run pytest tests/e2e/journeys`; the same flow told by a test under `tests/narratives/` stays there |
| A planned narrative | Declare the test class with `@narrative`, and its empty `@planned_test` reference with `@canonical(steps=("<flow>:<step>", …))`. At the code, `narrate.planned("<flow>:<step>", "<sentence>", changes=("<feature>#<piece>:<place>", …))` declares each step; change links are optional. These calls can stand in shells and record nothing. Promote them to `narrate("<sentence>", step="<flow>:<step>")` and keep the ordered reference declaration when the test is written; its body must cross those named steps in order. See `comprehension_harness/README.md` |
| A change of a narrative that runs | Every step of the sequence carries an ID (`narrate("…", step="<flow>:<step>")`) and the written reference test declares the order that runs, `@canonical(steps=(…))`. A step the plan adds is `narrate.planned("<flow>:<new-step>", "<sentence>", changes=(…))` where it will stand; a step it rewords or moves, the same call under the ID of the step that runs; a step it takes off, `narrate.planned.remove("<flow>:<step>", changes=(…))` beside the call that goes. The reference test adds the whole order the plan leaves: `@canonical(steps=(…), planned=(…))`. Each of these declarations links at least one change, `<feature>#<piece>:<place>` or `<feature>#<piece>`. Built: the declarations become `narrate` calls or go, `steps` takes the new order and `planned` goes. See `comprehension_harness/README.md` § "Planning a change of a narrative that runs" |
| A symbol in a sentence | A name the index can place: an import of the file, a local of the function, a top-level declaration. A method or a dotted name stays plain: name its class. A backticked name shaped like a declaration (`CamelCase`, or words joined by `_`) that the index cannot place fails `--check`, so a dict key, a field or a method is written without backticks |
| A journey | A test class under `@journey("<name>", who=…, wants=…, now=…)` of `comprehension_harness/python/journey.py`, in a file under `tests/e2e/journeys/`; `screen(page, "<id>", why="…")` at each screen reached, once what makes it reached has been waited for. Its first test is the reference run, the others its variants. It is served by pytest-django's `live_server`, with the fixtures of `tests/e2e/journeys/conftest.py` (`specs/testing.md` § "Journey tests") |
| A planned screen, a case to write | On a flow that has a journey: `screen(…, planned={"feature": "<feature>", "mockup": "specs/features/<feature>/mockups/<screen>.html", "what": "…"})`, the mockup an edited copy of today's capture, and `@planned_case("<feature>", "<screen>", "<title>")` on a test of the class with an empty body. A screen the feature adds is `@planned_screen("<feature>", "<screen>", from_screen="<the screen it is reached from>", by="<what the user does there>", what="…", mockup="…")` under the class's `@journey`. Written, the case keeps its title under `@titled("<title>")` |
| A control or a screen a plan names | `[[ui:<id>]]` in the prose of `plan.md`, the `id` of an element of a template: the page shows its label, linked to its source. A label the template does not settle, or an id that stands in several templates, is settled once under `review.controls` of `comprehension.config.json`, when the check asks. `[[screen:<journey>#<screen>]]` for a screen of a journey: `npm run map -- journeys` lists the addresses |
| A flow with no journey yet | Its feature's spec is its `spec.md`, and what changes on screen is described against the hand-drawn journey under `specs/design/journeys/`. A journey is written for a flow when a feature changes its screens |
| The tier of a test | Where its file stands: narrative under `tests/narratives/`, browser under `tests/e2e/`, unit otherwise (`tests/unit_tests/`, `tests/integration/`, `js_tests/`) |
| Product code | `model_builder/`, `e_footprint_interface/`, `theme/` |
| The proposed migration of a plan | None is drawn. A change of a Django model is a piece like another, and its migration file is committed with it (constitution §2.5) |

## Commands

| For | Run |
|---|---|
| The map | `npm run map -- <verb> …` (the `code-map` skill) |
| The pages, once; the check | `npm run comprehension:render`; `npm run comprehension:render -- --check`. Both first run the test files that hold a plan's reproduction, those under `tests/e2e/` left out, by `commands.tests` of `comprehension.config.json`: `poetry run pytest` with pytest's limits on an assertion's message raised, so that a page shows the whole of how a reproduction fails |
| The pages served, with the answer buttons | `npm run comprehension`. It also keeps the journey pages and the spec pages drawn from the captures on disk, and its list of pages names a feature whose spec page waits for a journey run, with a button that makes the run |
| The approval, on the reviewer's word only | `npm run comprehension:render -- --approve <feature>` |
| The archive gate | `npm run comprehension:render -- --check --archive <feature>` |
| The strip of an archive, once the gate passes | `npm run comprehension:render -- --strip <feature>`, with `--dry-run` to list what it would take off and write nothing. It edits files under the product folders and `tests/`, and § "Gates" says what runs after it |
| The Python tests that need no browser | `poetry run pytest --ignore=tests/e2e` (`tests/`, by `testpaths`) |
| The tests of what changed | `poetry run pytest <test files>` |
| The browser tests | `poetry run pytest tests/e2e -n 4`, against `poetry run python manage.py runserver` on `http://localhost:8000`, or on the address `--base-url` names: `specs/testing.md` § "Running tests" says how a run uses another port, and how an agent checks that this application answers there before it runs the suite. `tests/e2e/test_ai_bootstrap.py` starts its own server and runs before the rest (`specs/testing.md` § "AI bootstrap browser harness"); the journeys under `tests/e2e/journeys/` are skipped by a parallel run |
| The JavaScript tests | `npm run jest`; `npm run build:js:dev` first after an edit under `theme/static/scripts/` |
| The comprehension tools' own tests and typecheck | `npm --prefix comprehension_harness test`; `npm --prefix comprehension_harness run typecheck`. Their packages are the folder's own, installed by `npm --prefix comprehension_harness ci`: the root `package.json` names none |
| The Python stack's tests, when the stack or `model_builder/narrate.py` changes | `poetry run pytest comprehension_harness/python/tests` |
| The narrative tests | `poetry run pytest tests/narratives` |
| The comments-only check | `python3 scripts/check_comments_only.py`, with `--from <commit>` for another commit than `HEAD` and file names for those alone (§ "Narratives") |
| The journeys, then their pages and the spec pages | `poetry run pytest tests/e2e/journeys`, in one process and with no server started apart, then `npm run journey:render`: `specs/design/journeys-generated/<journey>.html` and `specs/features/<feature>/spec.html`. The captures are not committed, so a fresh checkout has no spec page until the journeys ran there; a running `npm run comprehension` draws the pages itself after a run |
| The review-link extension's routes | `node --test tools/vscode-plan-review-links/extension.test.js` |
| The links of a `plan.html` | `python3 .agents/skills/feature-implement/scripts/vscode_review_links.py <plan.html> --in-place` |
| The ledger | `python3 ai-usage/usage.py collect`, then `python3 ai-usage/usage.py report --owner e-footprint-interface --feature <feature> [--run <x>]` |

Fixtures and environment setup: `specs/testing.md`.

## Gates

- **An edit of a plan or a doc**: the check. Nothing of the product runs for a document, but the
  reproductions of a bug's plan, which the check runs itself.
- **A piece's commit**: the test files of what it changed; `npm run jest` when a script changed.
  One static check, on the Python files it changed:
  `poetry run flake8 --select=E501 --max-line-length=120 <files>`. It lists a file's older long
  lines too: the commit owes those it wrote. No type checker runs here, and no gate runs another
  linter.
- **A lot**: `poetry run pytest --ignore=tests/e2e` and `npm run jest` once, before its last
  commit, and the browser tests of each flow it changes. Not on the last lot of a supervised
  delivery: the end-of-run gate runs them once the global review's fixes are in.
- **The strip of an archive**: `poetry run pytest --ignore=tests/e2e` once, which also rewrites
  the stories of the retitled tests. A browser test it retitled is collected, not run
  (`poetry run pytest <files> --collect-only -q`). A journey it edited is run
  (`poetry run pytest tests/e2e/journeys`), then `npm run journey:render`: the generated journey
  pages draw a planned screen from the last run's captures, and would keep the feature's with a
  mockup that no longer exists.
- **The end of a run**: the full pytest suite (unit, integration, browser) and jest
  (constitution §2.2, §2.3).
- **A Django model changed**: its migration file is committed (§2.5).
- **Production code delivered**: one consolidated entry under `## [Unreleased]` of `CHANGELOG.md`
  in each repository whose production code changed. Each lot adds its part to that entry in its
  last commit, and a review fix that makes a line of it false corrects it. Lots built at the same
  time leave the file alone, since each would edit the same entry: their parts are written in one
  commit once the group is merged. Production changes only: no spec, plan, tooling or test (§2.6).
- **`pyproject.toml` and `poetry.lock`** name `efootprint` from PyPI before a commit reaches
  `main` (§2.4). An edit of them that was there before the work is preserved; the published pin
  is restored deliberately, never as a side effect.
- **Never**: a production service used for validation, a hook skipped with `--no-verify` (§3.2),
  a failing test passed by a retry. A test that fails once and passes on a second run is flagged
  as flaky to the user (`specs/testing.md` § "Flakiness").
- A reviewer's fix is verified narrowly: the test files of what it touched, and the same check of
  its lines' length.
- A commit stages its files by name, and its message opens with a tag of `AGENTS.md` § "Git
  commit style".

## Planning checks

For each interaction a plan follows, say which of these it touches:

- **Constitution §1**: the dependency direction (no Django import in `domain/` or
  `application/`), the repository pattern, the library as the truth of modeling (`ModelWeb`
  exposes it and never re-implements it), HTMX first with a server failure shown as the server
  renders it. A change in how one of them is enforced is a point to confirm, never a side effect.
- **The paths a boundary crosses**: when parsing, validation or rendering moves, the supported
  create, edit, preview, import and export paths all follow.
- **Saved state**: session persistence, and the shape of the saved JSON. A change of that shape
  names its upgrade handler and the test that holds it.
- **HTMX**: which partials and out-of-band swaps a response carries, and what the page shows
  when the response is an error. For an out-of-band swap the plan adds, or sends on more
  responses, what the browser has bound to the elements it replaces (a Sortable on a list, a
  canonical id that a switch of model re-keys by its `data-canvas-id`, a listener, a leader line)
  and whether the swap keeps it: a script has no site, and no server test sees what it loses
  (`specs/architecture/workspace.html`, `specs/architecture/rendering.html`).
- **The library**: a change that needs one there is specified and planned there, in
  `e-footprint`'s own spec and plan of the feature, with its own baseline, commit range and approval. This plan points at it
  (`## Planned elsewhere`) and relies on it; test against the intended library checkout. No
  guard here against what the library should fix. A whole library feature that this one waits
  for is a line of `specs/current.md`, numbered before it and merged to the library's `dev`.
- **A request with no response is out of scope.** It belongs to the parked
  `specs/backlog/network-interruption-message/problem.md`. Work scoped to HTTP responses adds no
  message specific to a timeout or an abort, no reload or retry per field, and no test that
  would establish a no-response policy. It preserves the existing generic request handling and
  surfaces a regression it causes; new network-interruption behaviour waits for an approved
  feature that promotes that backlog item.

## Narratives

What `narrative-write` needs of this repository:

- **Where a trigger enters the code**: an HTMX attribute of a template (`hx-get`, `hx-post`), a
  link or a plain form, or a script (`htmx.ajax`, `fetch`). Its URL, under `/model_builder/` for
  most, is matched by `e_footprint_interface/urls.py`, then `model_builder/urls.py`. Django calls
  the view that URL names, inside the middlewares of `settings.py`: the `event` is the view's
  first statement. A call in a template runs while Django renders the view's response. Outside a
  request, Supervisor runs the management command `purge_expired_session_data`, and gunicorn calls
  the hooks of `gunicorn.conf.py`, which is in no product folder and holds no site.
- **What the recording does not show**:
  - Anything in the browser: JavaScript has no site, and an HTMX attribute runs nothing in a
    narrative test. A confirmation, a swap or a choice a script makes is no step. Nor is the
    request that a response's own markup starts (`hx-trigger="load"`), unless the test sends it.
  - The frames of Django and of the library. Between the test and a view, a stack
    shows only this project's middlewares and view decorators. One middleware,
    `NetworkLatencyMiddleware`, is not installed in production.
  - What a fixture crosses: the page draws the test's own body.
- **What is concurrent**: nothing inside a request. The product code starts no thread and awaits
  nothing, and `gunicorn.conf.py` sets one worker and no thread. Requests can overlap across
  scalers, and the browser can wait for several (`specs/conventions.md` § "JavaScript"); the
  cleanup command has a process of its own. A test sends one request after another.
- **The cap**: a site keeps its first 50 hits in each phase of a test (`MAX_HITS_PER_SITE` of
  `comprehension_harness/python/collector.py`) and counts the rest. The check fails on a
  narrative's case that goes over it in its body, a variant included: no case loops that much
  over a step.
- **What the test stands in for**: it sends its requests with pytest-django's `client`, through
  the real URLs, middlewares and views, with the test database. The client does not check the
  CSRF token. It sends the `HX-Request` header, which some views read, only when the test passes
  `HTTP_HX_REQUEST="true"`. `tests/narratives/test_ai_bootstrap.py` replaces:
  - the provider, the one paid call: `complete_mistral`, where the view imports it, by a `Mock`
    that returns a saved answer, with a dummy key;
  - the static files storage, whose manifest only `collectstatic` writes;
  - with `RAISE_EXCEPTIONS`, the error response of the views that read it: the exception reaches
    the test.
- **What is stale once lines have moved**: not the steps, which the tools find again by their
  sentence, unless two calls of one kind in a file say the same. The lines of a step's callers
  stay those of the last run. `poetry run pytest tests/narratives` records them again, then
  `npm run comprehension:render` draws the pages. The stories of the other tests are refreshed by
  `poetry run pytest --ignore=tests/e2e`.
- **The rules for comments**: `specs/conventions.md` § "Code style" → "Python".
- **The comments-only check** compares each Python file on disk, staged or not, with `HEAD` or
  the commit `--from` names. It exits with 1 when one has more than a change of comments,
  docstrings and blank lines. The script's docstring says what counts as a docstring, and which
  comments and docstrings are code because a tool reads them. It reads Python only: in a
  template, a script or a stylesheet, read the diff. Its tests are
  `tests/unit_tests/test_check_comments_only.py`.

## Lots

What belongs in one lot here:

- A change of a Django model with its migration.
- A change of the saved JSON's shape with its upgrade handler.

What is kept apart: a change in the library is no lot here. It is delivered by the library's
own plan, and a lot that consumes it says so in its reason. Nothing else is particular to this
project: the rules of `spec-tasks` apply.

**A lot marked `parallel`** is built in a worktree that stands next to this checkout
(§ "Branches and checkouts"), on a branch of its own cut from the run's head. From the run's
checkout:

```bash
LOT=<feature>-<lot>; WT=../e-footprint-interface-$LOT
git worktree add -b lot/$LOT $WT HEAD
"$(poetry run python -c 'import sys; print(sys._base_executable)')" -m venv $WT/.venv
cp .env $WT/
(cd $WT && poetry install --with dev && npm ci && npm --prefix comprehension_harness ci \
  && npm run build:js:dev && poetry run python manage.py collectstatic --noinput)
mkdir -p $WT/node_modules/.cache && cp -R node_modules/.cache/comprehension_harness $WT/node_modules/.cache/
```

The virtualenv is made first because Poetry otherwise asks for a `python` the new folder may not
have; it goes with the worktree. Tests fail without the collected static files. The cache, copied
last because `npm ci` empties `node_modules`, holds the stories the lot check reads. Poetry installs the `efootprint` that `poetry.lock` names:
while `dev` needs a later one, run the tests with `PYTHONPATH` set to the absolute path of
`../e-footprint`.

Such a lot holds no Django migration and no change of the saved JSON's shape: two of either number
themselves the same. The one lot of a group that needs the browser tests against a running server is
its first, which stays in the run's checkout.

## Review surfaces

- **FULL**: domain and application boundaries, repositories and session persistence, migrations
  and serialization, authentication and security, the ownership of form parsing or validation,
  HTMX and out-of-band state transitions, a contract between the library and the interface.
- **LIGHT** is open to small display-only templates and styles, copy, docs and tests. A path
  alone does not make a lot hard to implement. A template that holds a posted input, or an id
  that a script, a swap or a form targets, is not display-only.
- The size test counts source only: `-- . ':!tests' ':!js_tests' ':!specs' ':!*.md'`.
- **Added to the checklist**: integration coverage of a newly consumed public API. If the diff
  calls a public method, property or dict attribute of a `ModelingObject` subclass that no
  existing test path reached, say whether the relevant integration fixture has an assertion that
  touches the new call site. `run_test_materialize_all_cached_properties` already covers a new
  `cached_property`; this catches the rest: a plain `@property`, a method, a dict lookup, a new
  shape of behaviour on an existing API (`specs/testing.md` § "Coverage rule for new efootprint
  API consumption").
- **What no test reaches** is run as `specs/testing.md` § "A probe outside the suite" says: a
  script in a scratch folder, a server on settings and a database of its own, on a free port,
  and Playwright as the browser tests use it.

## Autonomy

Granted to a run with nobody there: everything local. The suites, a local development server
for the browser tests, local commits.

Granted too, in a run whose delivery marks lots `parallel`, for a branch `lot/<feature>-<lot>` the
supervisor cut in that run and for nothing else: its merge into the run's own branch, then
`git worktree remove` and `git branch -d` once it is merged, never `--force` nor `-D`. Both commands
refuse when something would be lost; what they refuse is left, and named under "Parked".

Never without the user's word for that instance: anything in production (a deployment, a
production database or service), a paid inference call (the AI bootstrap tests run on a local
fake), a force push, any other branch deletion or a hard reset (constitution §3.3), a change of the
`efootprint` pin.

## Sub-agents and the ledger

- A role's model and effort are pinned in its runtime adapter, `.claude/agents/<role>.md` or
  `.codex/agents/<role>.toml`, and named nowhere else (`specs/agent-tooling.md` § "Agent roles").
- A spawn is labelled `<feature>--impl-lot-<lot>`, `--review-lot-<lot>`, `--review-global`,
  `--gate-full`, `<lot>` being the lot's slug, and `--diag-<bug>` for a diagnosis. The ledger reads
  the feature and the role from the label.
- In Claude Code the label opens the spawn's description, and a spawn takes no name: a named
  agent inherits the session's effort and loses its own. Under Codex, bind the session
  (`specs/agent-tooling.md` § "Attribute current work").
- A stateful test suite and the application database are never shared between parallel agents.

## Diagnosis

- **The repository that drives a batch**: bugs of the library alone are driven from
  `e-footprint`; interface bugs and bugs that cross the two from this repository. The library is
  the truth of modeling: a fix that puts modeling logic in the interface is challenged.
- **The layers open to a reproduction** are those of `specs/testing.md`. The tools run the
  reproductions under `tests/` themselves, by `commands.tests`; those under `tests/e2e/` are left
  to a browser run, each served by the test's own process.

## Archive

- **The tests an archive runs whole first**: those of the end of a run (§ "Gates"), in the
  background while the discussion goes on.
- **An archive runs in any checkout that holds the stories of a test run**: on one that has
  none, `poetry run pytest --ignore=tests/e2e` first. The reproductions its gate and its check
  run, another feature's included, need the test process alone: no server and no shared database.
- **Where a load-bearing decision goes**: the owning page of `specs/architecture/`,
  `specs/conventions.md`, `specs/testing.md`, and the user-journey pages under `specs/design/`.
  It is written as what holds now and why, never as the story of the choice.
- **Where the reason of one object goes**: the docstring of its declaration, or the comment
  beside it for a field, a constant or a template block.
- **The narrative pages a reference doc links to**, in place of prose that told a flow's steps:
  `specs/comprehension_harness/narratives/<slug>.html`, one a narrative, listed by `specs/comprehension_harness/index.html`. They are generated and not
  committed: the link is written by the page's path.
- **What the strip leaves outside the code** is settled before the folder goes: a link into the
  folder from a reference doc, the feature's line of `specs/current.md`.
- **`CHANGELOG.md` and `specs/current.md` stay accurate**: the feature's line goes.
- **Unfinished work** goes to a topic folder of `specs/backlog/`.
- **Never retired with a feature**: a test of a Django migration or of a serialization upgrade.
- A feature that changed both repositories is archived in each, its plan with its code.
