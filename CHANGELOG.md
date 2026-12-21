# Change Log
All notable changes to this project will be documented in this file.
 
The format is based on [Keep a Changelog](http://keepachangelog.com/)
and this project adheres to [Semantic Versioning](http://semver.org/).

## [V1.17.0] - 2026-12-21

### Added
- Modeling actions has an Object library panel. It loads a team's library file, or a model's file that carries a library, and lists its servers and edge devices by name, each kind counted, with a filter on their names. Each entry unfolds to its values, its storage or components, and their sources, under Add to model, which puts a copy of it in the model with its storage or components; the panel stays open, and the first edge device turns Edge modeling on. The library belongs to the model and counts toward the size budget: a file that would exceed it is refused with its size and the budget, and nothing changes.
- Export offers the model's library, under its file name. A downloaded model carries its library: Open a file, +Add's import and a comparison file bring each model's library back, and a library saved without a name by a script takes the file's. Open a file refuses a library file, and Object library a comparison file or a model's file without library, each saying where the file opens.

## [V1.16.4] - 2026-12-14

### Fixed
- AI bootstrap: steps state how many times they call each job, and how many times their journey runs them.
- AI bootstrap: an edge function's server calls state how many times they trigger each job, each count with its own comment, and the counts of an edge device group carry their "Count in group" label.
- AI bootstrap: comments the AI writes on a journey are listed with their text instead of as an ignored field.

## [V1.16.3] - 2026-12-07

### Changed
- Start modeling on the home page opens the example picker. Closing it reveals the active model. The picker puts the starting actions first and keeps Close visible while the library examples and their documentation links scroll.
- All examples in the interface now come from the e-footprint library, to keep single source of truth.

## [V1.16.2] - 2026-12-01

### Changed
- Model loading uses the library’s renamed `load_system_document` API, preserving disconnected objects and interface settings.

### Fixed
- Start with AI uses the library default when an answer gives a server job a zero request duration, repairs field names with clearly identifiable stray text, and drops null comments. The generation summary lists the duration omissions and field renames. If an answer still cannot be read, validated, or built, the provider is asked once for a correction. The description panel shows the possible retry cost and wait, and the summary estimates both calls when a correction succeeds.
- A recurrent constant value is read per hour: its unit box shows the unit then "each hour" (for example "GB_stored each hour"), and its helper says all 168 hours of the canonical week use the value.
- The chart button of an empty entry in a calculated dictionary, such as an edge storage's energy per usage pattern, no longer fails: the entry reads "no value" with its formula and no chart.
- A failing calculated-attribute chart or explanation, delete confirmation, help drawer, Sources table or Sources row editor, or Sankey settings or cards request shows the error modal instead of an empty pane with no error.
- The formula button of a calculated attribute opens its own explanation when several objects are shown in the same panel, instead of another object's.
- A renamed service shows its new name on its card under its server, whether a job uses it or not, instead of keeping its old name until the canvas is redrawn.
- A delete confirmation says what the deletion does: after its question, it names the cards also deleted (such as a step's own jobs or a server's services) and the nested children kept (such as a group's members, or a job another step uses), an item a type, instead of announcing that every child goes. A recurrent edge storage need reads under its own label.
- Lists in the delete confirmation use the same typography as the confirmation text.
- An edge device or a subgroup held by a group can be deleted: it leaves its groups, and only something else that refers to it, such as a need, blocks its deletion. Its card leaves the canvas with no error in the browser's console.

## [V1.16.1] - 2026-11-23

### Changed
- Upgraded efootprint to 27.1.0, installed with its `viz` and `boaviztapi` optional groups. Models saved with an earlier version recompute their results the first time they are opened.
- Data & privacy states that Redis backups are disabled and that the seven-day PostgreSQL backups are encrypted at rest.

## [V1.16.0]

### Added
- Start with AI offers a Web only or Web + edge scope above the description, Web only by default or Web + edge when Edge modeling is on; the guidance and the indicative cost and impact follow the scope chosen. A Web + edge generation builds edge devices, optional device groups, edge functions with their server calls, edge usage journeys and deployments with optional start and end dates; web usage runs until the last deployed device retires, within the 10 years the hourly editor holds and never cut before the end of 2027, and a deployment longer than 10 years keeps the 10 nearest 2027, the installations outside them left out; the summary adds deployment, device and server-call checks. In both scopes, a dated web usage too early for those 10 years to reach the end of 2027 starts later, and a stated web volume is the one of 2027-01-01, or of the usage's own start date when later: a growing usage that starts earlier starts from it discounted by its growth, its comment giving both volumes, and a negative growth is set to 0 and listed. Generated values open on the editors' steps: a volume a whole number per day, month or year, whichever keeps it within 0.5 %, a growth a whole percent, and a device's weekly need to the hundredth. The summary's list of changes made to the AI answer (formerly "Catalog substitutions") also names a web usage or deployment cut to those 10 years, a web usage start moved, a deployment's usage span cut to its devices' shortest lifespan, a device written as a sub-group, counted as that device, and any device no deployment runs, left out of the footprint.

### Fixed
- Start with AI reads a comment the answer writes as a number as its text, instead of refusing the answer.

### Changed
- The recurrent editors' constant and weekly schedule values accept hundredths, instead of tenths.

## [V1.15.0] - 2026-11-17

### Added
- AI-assisted bootstrap (Beta) creates a fresh, editable modeling from a description and shows a temporary review summary when enabled by the server configuration.

### Changed
- Button configuration in the toolbar.

## [V1.14.1]

### Fixed
- Correct cumulative chart precision (#146) and recurrent-need deletion refreshes (#151). Internally managed objects open read-only inspection panels and reject standalone edits or deletion; editable storage saves without rendering absent cards. Journey and component deletion names blocking references, and server responses remove deleted cards without console errors.
- "Open a file" asks for confirmation before replacing a modeling that has content, naming the modeling or both modelings of a comparison.
- Upgrade to e-footprint 27: Calculated-attribute explanations of a reloaded model match those shown before the save: formula operands, direct ancestors and direct children are derived when displayed.

## [V1.14.0] - 2026-10-20

### Added
- Simplified inputs: a per-model view gathering a curated set of inputs for quick editing. Authors choose inputs and guidance text in a grouped Configure view, or bookmark them inline from Modeling panels and Sources. Values, sources, confidence and comments are edited in place, timeseries through a focused builder with live preview, and accepted edits refresh Results. Each modeling remembers its view.
- Conditional choices are repaired automatically when a controlling field changes, following the library rules: explicit choices are kept, implicit ones replaced with recorded provenance, and repairs are listed in the save feedback.

### Changed
- Upgrade efootprint to 26.0.1 (conditional input handling, import upgrade of older EcoLogits video resolutions).
- Ready-made modelings are now called Examples; deep links use `/example/<id>/`.
- Optional quantities use a generic “Leave unset” switch with model-declared units; autoscaling and serverless selections clear fixed counts.
- Source and comment editors in Modeling side panels use a single Close button that stages changes for the panel's Save.
- Changing a value whose source is a hypothesis or automatic replacement marks it as user data, keeping the replacement history in the comment.
- Actions that send a request disable buttons until the response arrives, and view switches show a loader until the new content is ready. Saves show “Saving…”, then “Saved” or “Not saved”.
- Downloads export the saved state directly, without replaying edits; model duplication reuses the cached document.

### Fixed
- Card refreshes during an accordion transition keep its open or closed state.
- Workspace imports validate every incoming modeling and the combined payload size before replacing saved models.
- Copies and System-ID remapping preserve disconnected objects and per-model settings; example deep links keep distinct System IDs in two-model workspaces.
- Value changes no longer drop source, confidence or comment metadata that the request omitted.
- Comparison KPI cards use readable units without floating-point noise.

## [V1.13.0] - 2026-09-15

### Added
- A Feedback page provides safe GitHub and email handoffs, with an optional modeling download that users review and attach themselves.
- A Data & privacy page explains how modeling data is stored, shows workspace usage, and documents hosting, encryption, and backup protections.
- A non-blocking warning appears when a workspace reaches 80% of the shared storage limit.

### Changed
- Redis keeps the latest saved modeling for one hour. PostgreSQL recovery retention can be set from one hour to 14 days, defaults to 12 hours, and expired data is cleaned up hourly.

## [V1.12.1] - 2026-09-08

### Fixed
- Editing an object whose conditional select depends on a hidden relationship now shows the valid choices resolved from that fixed relationship, including resolutions for GenAI video jobs.

## [V1.12.0] - 2026-09-07

### Changed
- Lifecycle terminology is now manufacturing and use throughout the interface, including results, Sankey filters, comparison views, template data, and the local e-footprint integration.
- UI and writing conventions consolidated in specs/design/writing-style-guide.md and applied throughout the project.

### Added
- Web usage-pattern forms can select several journeys and edit a positive, fractional “Journeys per pattern occurrence” weight for each one. Edge usage-pattern forms can select several edge usage journeys and now own deployment starts and usage span; creation preselects the first available journey in both paradigms.
- Pattern cards remain top-level and draw one canvas relationship to every selected journey, so the same journey can be reused by several patterns without cloning or nesting it.

### Changed
- Validation, model hydration, results, Sankey rendering, introductory templates, and production profiling now understand weighted web journeys and shared edge usage journeys. Core calculation and cache profiling is delegated to the library-native memory laboratory.

### Fixed
- Required relationship controls prevent removing the final journey, accept every strictly positive fractional web weight, preserve in-progress selections across HTMX updates, and render relationship labels as text rather than markup.
- Editing one weighted relationship no longer erases the source, confidence, comment, or label of untouched sibling weights.
- Delete actions now wait for in-flight timeseries previews, preventing a preview response from racing with object deletion.

## [V1.11.0] - 2026-09-02

### Added
- Recurrent-quantity fields can now switch losslessly between constant values and weekly patterns. The weekly editor supports named profiles, weekday assignment, baselines, and hourly ranges with inline validation, and preserves the full authored pattern through save, reopen, download, and upload.
- Weekly patterns now have a live 168-hour side preview generated from the unsaved draft by the library-backed server path. Invalid drafts surface on the relevant controls while retaining the last valid chart, and rapid edits cannot let stale responses overwrite newer ones.

### Fixed
- Clearing an inline relationship count now restores the latest valid value without sending repeated invalid updates to the backend.
- 0% Sankey aggregation threshold now persists when Results is closed.
- Sankey aggregation thresholds, including 0%, now persist when Results is closed immediately after a change.

### Changed
- Hourly usage previews now share the same non-persisting server preview path as weekly patterns. Hourly, monthly, and yearly views derive from one exact server-prepared series and switch in the browser without another request, keeping aggregation consistent and previews stable across panel updates.
- Closed-catalog fields such as EcoLogits model names and Boavizta cloud instance types now use native selects instead of editable datalists.

## [V1.10.1]

### Fixed
- Model-builder object-card drag-and-drop order now persists for all six sortable lists across page reloads, both model workspaces, and JSON export/import round trips, without recomputing or reserializing the model after each drag.

## [V1.10.0] - 2026-08-31

### Added
- A configurable, cgroup-aware computation memory guard prevents expensive requests from exhausting the container. At the default 85% limit, interrupted Sankey builds return recoverable guidance instead of an OOM or 5xx response.
- Reproducible production-container memory profiling, including representative model scenarios and regression evidence.
- A production-safe Docker build context that excludes local data, caches, secrets, and profiler artifacts.

### Fixed
- Persist footprints computed by a cold results-chart request so subsequent results and Sankey requests reuse the warm cache without rewriting an already-cached model.
- Legacy edge-model imports, calculated-attribute charts, workspace re-identification, and complete snapshot exports now work with e-footprint 23.
- Model edits now materialize the system total footprint before persistence, so the workspace payload limit accounts for aggregate footprint caches immediately instead of allowing a model that becomes too large to reopen after results are computed.

### Changed
- Upgrade to e-footprint 23.0.0 and its pull-based computation model. Matching Redis snapshots load without recomputation, Postgres keeps a compact inputs-only recovery copy, old sessions recompute lazily, and edits invalidate only affected results.
- Model JSON now has substantially more headroom: for the same standard large-system fixture, the complete cached export fell from 202.8 MB with the previous format to 12.8 MB with schema v23 (15.8× smaller). In an edge-heavy smart-building scenario, the previous format reached 256 MB while adding the third usage pattern, whereas schema v23 represents 10 usage patterns in 52 MB.
- Sankey generation and attributed-footprint calculations use about one-third as much additional peak memory in large-model benchmarks; production-shaped attribution scenarios reduced total process peaks by 2.6–3.8×.
- Together, these gains make models around 5× larger practical on the same computing resources for comparable workloads; exact capacity still depends on model topology and workload.
- Explicit model and workspace downloads materialize complete snapshots; automatic persistence after edits materializes the total footprint for payload validation while leaving other projections lazy.
- Results and Sankey requests reuse persisted footprint caches. Sankey payloads consume canonical kg floats and the stored attribution matrix.
- The Sources table, source picker, and XLSX export now include sourced inputs only; computed EcoLogits and Boavizta provenance is restored on recomputation instead of appearing as editable source data.
- Cyclic garbage collection runs after responses, avoiding calculation-time pauses. Workers recycle above 60% working-set usage by default, independently from the computation guard and excluding reclaimable file cache.
- Runtime timing logs now include CPU, worker, and garbage-collection diagnostics.
- Docker builds no longer require a GitHub token or private dependency rewrite.

## [V1.9.4]

### Fixed
- Comparison paired bar chart: the built-in legend (which interleaved usage and manufacturing items across lines) is replaced by a custom HTML legend. It shows one row per system, each labelled with the real model name, left-aligned and never wrapping.
- Comparison cumulative overlay chart: its built-in legend is replaced by the same left-aligned HTML treatment, with one row per model.
- Single-model results bar chart: edge-device legend capsules are now hidden when the edge-modeling toggle is off. The state is read at render time, so no live update is needed while viewing results.

### Added
- intro-templates: new "GenAI marketing video" introductory template — a marketing team producing a short social video with two GenAI video providers (Google Veo + ByteDance Seedance), prompt-writing LLM calls, local editing, and CDN publishing.
- External API form: show the GenAI Footprint Alliance research attribution when EcoLogits video-generation modeling is selected.

### Changed
- intro-templates: retire the video-generation step from the "AI chatbot" template so video generation is showcased once, in the dedicated GenAI video template. AI chatbot reverts to a pure chat / LLM-routing journey.

## [V1.9.3]

### Fixed
- model-builder: deleting a usage journey step now deletes its jobs. They used to survive it as orphans, invisible on the canvas yet still counted as references, so deleting the server or external API they pointed at was refused with no way to act on it. Fixed library-side in `mod_obj_attributes`; requires an efootprint release carrying that fix.

## [V1.9.2]

### Added
- specs/design folder enumerating all main usage journeys of the interface as html files.
- Surface Documentation link in navbar, home hero and mobile burger.
- interface: live /design catalogue route (real tokens + component partials). A contributor-facing, intentionally-unlinked page at /design that renders the design system live from the app itself — the complement to the static, version-controlled hub in specs/design/.
- Compare view: render form-built timeseries parameter diffs. A form-built timeseries input now arrives from the library diffed at the form-parameter level: the changed parameters come as newline-joined "<label>: <value>" lines in the two value cells.

### Fixed
- side panel: drop to z-2 so toolbar dropdowns aren't trapped behind it.
- intro-templates: reuse canonical default device/network/country objects to avoid duplicated objects.
- Resolve {class:X} tokens in template picker descriptions.
- model-builder: inline count edit no longer clobbers sibling weight inputs. Editing a usage-journey step weight or job weight inline on the canvas re-framed the change as a whole-parent edit and swapped the entire top-level card back via OOB outerHTML. A sibling count input being edited within the 1-2s round-trip was destroyed and refilled with the stale persisted value, losing the user's input. Now count input edition doesn’t swap the entire top-level card anymore.
- model-builder: hide empty parentheses when display_unit is blank, in formula explanations.

## [V1.9.1]

### Changed
- Comparison view performance: opening the ⇄ Compare view now keeps the model builder in place behind
  it instead of replacing it, so returning to a model is instant — no page reload and no model
  reloading from storage. No change to what you see; the comparison is still rebuilt fresh each time it
  is opened.
- Opening ⇄ Compare no longer discards your work: an open side panel (including unsaved edits) now
  survives hidden behind the comparison view, so opening Compare never shows an "unsaved changes"
  warning. Returning to the same model resumes the panel exactly as you left it. Leaving to the *other*
  model still warns about unsaved edits — now anchored on the model you were editing — and continuing
  switches while cancelling keeps you on it.

### Fixed
- CI: replaced the stale `python-version: 3.10.12` pin in `.github/workflows/ci.yml` with a matrix over
  3.12 and 3.13, matching the `python = "^3.12"` constraint declared in `pyproject.toml`. The workflow
  now actually tests the Python versions the interface supports.

## [V1.9.0]

### Added
- Two-model builder: you can now add a second model to compare — by duplicating the current one,
  importing a file, or starting blank — and switch between the two models from a tab strip above the
  builder, with no page reload. Each model has the full builder (create / edit / delete, results,
  import / export) and is edited independently. Both models, their names, and the active selection
  survive a refresh, and you can remove the second model to return to a single-model session.
- Comparison dashboard: with two models present, the ⇄ Compare tab opens a unified comparison view —
  headline totals with the difference (absolute and %), a "what explains the difference" breakdown
  per category and phase (which sums exactly to the headline difference), the emissions-over-time and
  cumulative charts paired on shared scales and a single legend so the two models read against each
  other, and a diff of what changed between the two models' inputs (differences only). The dashboard
  is rebuilt fresh each time it is opened, so an edit to either model is always reflected.
- Guided tour: the first-run builder tour now includes a step introducing model comparison — it points
  at the model tab strip (or the menu on narrow screens) and explains you can add a second model and
  open the Compare view to see both footprints side by side.
- Combined comparison file: with two models present, "Export ▸ Both models" saves a single `.e-f.json`
  file bundling both models and the active selection (the per-model "This model" export is unchanged).
  A single "Open file" upload accepts either format and does the right thing automatically — a
  single-model file replaces the current model, a comparison file restores both models in one action —
  so a comparison file can be opened from any session, including a fresh single-model one. Each model's
  view settings (e.g. Sankey configuration) are preserved through the round-trip.

## [V1.8.0]

### Added
- EcoLogits video-generation external API surfaced in the model builder: the `External API` catalog now offers a `Gen AI video external API` (`EcoLogitsVideoGenExternalAPI`) alongside the LLM one, with a provider → model → resolution cascade and a boolean `Generates audio` toggle. 

### Changed
- Default modeling start date to Jan 1st of the current year.
- Removed auto-scrolling to sankey diagrams when opening the results panel.

## [V1.7.0]

### Added
- Step and job multipliers: you can now say how many times a step runs in a journey, and how many
  times a job runs in a step or recurrent server need. The count shows as an editable "× n" right on
  the canvas — change it and the model recalculates immediately. An entry set to 0 stays in the model
  but dims to show it contributes nothing.
- Journey steps can be reordered (up/down) directly from the journey panel.
- A step's panel now lists the journeys that use it, and a job's panel lists the steps and recurrent
  server needs that use it, each with an inline count, an unlink action, and an "Add to…" picker.

### Changed
- Upgraded to e-footprint V22.0.0. Existing models (saved sessions, uploads, templates) open as
  before and are upgraded automatically.

## [V1.6.6]

### Fixed
- Upgraded to e-footprint V21.1.6 to fix impact attribution logic.

## [V1.6.5]

### Fixed
- Reuse existing system objects instead of duplicating catalog defaults (avoiding duplicating countries when using a model that has created countries from code and hence a different id from interface defaults).
- Upgrade to e-footprint 21.1.5 for small bugfix.

## [V1.6.4]

### Fixed
- In docker-compose.yml pin postgres image to 17 to avoid PG18 data-dir breakage.
- Send canonical web_id in HTMX highlight headers to avoid nginx 502 on heavily-mirrored objects.

### Added
- Introductory modeling templates (classical e-commerce, AI chatbot, industrial IoT) and their typed
  registry — the interface-owned data layer behind the upcoming first-run template picker. The committed
  JSON snapshots are regenerated from Python scenario constructors with `python -m scripts.build_intro_templates`.
- First-run template picker: entering the builder with an empty model overlays a picker offering the
  introductory templates, the library's how-to example systems (with mkdocs deep-links), and
  "Start from scratch". Picking a card loads that working system onto the canvas. A toolbar Help menu
  (Replay tour · Open templates · Documentation) on the home page re-open
  the picker at any time; first-run-seen state is recorded in localStorage.
- First-run guided tour: after a template loads (or "Start from scratch"), a short non-blocking tour
  (driver.js) orients the user to the interface map, the recommended modeling order, and where contextual
  help lives — pointing at real cards on a loaded template and at placeholders (ending on a "create a
  usage journey" suggestion) on a blank start. It auto-runs once ever, is replayable from the Help menu,
  and its help step opens the help drawer while staying clickable. Tour copy is server-provided (resolved
  through the SSOT placeholder provider); no domain-concept prose is duplicated into JS.

### Changed
- Slimmed the default system to a truly empty `System` (the pre-seeded usage journey/step is dropped); it
  becomes the "Start from scratch" baseline.

## [1.6.3] - 2026-05-26

### Fixed
- Upgrade to e-footprint 21.1.3 for a couple bug fixes (reduce recursion depth in Job calculated attributes and increase object id length).

## [1.6.2] - 2026-05-26

### Fixed
- Update results buttons tooltips on constraint situation changes: Two issues kept the disabled-results-button tooltip from reflecting the
current validation state until a full page reload: - bootstrap_widgets.js initialized tooltips via `querySelectorAll` on the htmx:afterSettle scope, which only walks descendants. OOB outerHTML swaps replace the button at its root, so the new element (carrying `data-bs-toggle="tooltip"` on itself) was missed and got no Bootstrap Tooltip instance. - `_recompute_state_and_emit_oob_regions` only emitted the `results_buttons` region on `enabled` flips. When `__results__.enabled` stayed False but the validation `reason` text changed (one invalid configuration to a different invalid configuration), nothing re-rendered and the button kept the stale `title`.
- Upgraded to e-footprint 21.1.2 to fix a bug that happened with some EcoLogits models.
- Reject systems with edge functions that have no recurrent need.
- Reject systems with edge usage journeys that have no edge function

## [1.6.1] - 2026-05-26

### Fixed
- Upgraded to e-footprint 21.1.1 to fix a bug that happened when opening the result panel on an edge modeling without server jobs.

### Added
- Better testing with results view-layer smoke test across model archetypes.

## [1.6.0] - 2026-05-26

### Added
- Internal `modeling_paradigm.py` module with `EDGE_EFOOTPRINT_CLASS_NAMES` and `paradigm_for()`. `ModelWeb` exposes `has_edge_objects`; `ModelingObjectWeb` exposes `modeling_paradigm`.
- Edge modeling navbar toggle on the model-builder toolbar. Hides edge add-buttons by default (per-browser localStorage preference) and latches on when the model contains any edge object. Edge object cards get a small coloured dot for quick mixed-model scanning. Toggle re-renders OOB whenever `has_edge_objects` flips.

### Changed
- Centralised Bootstrap widget initialization in `theme/static/scripts/bootstrap_widgets.js` (new `initBootstrapWidgets(root)` wired to `DOMContentLoaded` and `htmx:afterSettle`, scoped to the swap target). Removed per-module popover init from `edge_modeling_toggle.js` and `help_drawer_utils.js`, and removed the `initDisabledButtonTooltips` helper from `model_builder_main.js`. The pre-existing gap where disabled-button tooltips weren't re-attached after HTMX swaps is fixed as a side effect. `.truncated-text-tooltip` keeps its dedicated init (truncation-guard + zero delay).

## [1.5.0] - 2026-05-21

### Added
- Edit-form fields now show object-type-specific description tooltips sourced from the e-footprint documentation.
- Help drawer: a "?" button on add buttons and on the canvas opens a documentation panel as an overlay on top of the side panel, so an open edit form is preserved when browsing help.
- Interface-side description overrides for Server and External API.

## [1.4.0] - 2026-05-06

### Added
- Source metadata: each user-editable input now carries a confidence level (low / medium / high) and a free-form comment. The metadata travels with the value through serialization, download/upload, and xlsx export. Calculated values intentionally don't carry metadata.
- Source editing from the interface: the source line on each input is now clickable and opens an inline source + comment editor. The source picker is scoped to sources already used in the current modeling (plus the `USER_DATA` / `HYPOTHESIS` sentinels), with a "custom" option to create a new source on the fly. A custom source created in one field is reusable across sibling fields within the same submission.
- Source table: new Confidence and Comment columns. Confidence is an inline-editable badge that autosaves on pick; the row pencil opens an inline source + comment editor with a single Apply.
- xlsx export: new `confidence` and `comment` columns.
- `@render_exception_modal_if_error` on `open_edit_object_panel` and the system-name panel — errors now surface as a modal instead of crashing silently.

### Changed
- Upgrade to e-footprint 21.0.0 for the v21 source schema and source deduplication on JSON load: shared `Source` instances are restored across `to_json` → `from_json_dict` round-trips, so the picker, source table, and xlsx export no longer see phantom duplicates.
- Source table lazy-loads on the first Sources tab click, and its row controls lazy-load on demand.
- Metadata-only edits skip card refresh. Confidence and source/comment edits update the affected source row locally instead of reloading the whole table.
- Hide internal (interface-only) explainable quantities from the source table.
- Use the simpler attribute labels from e-footprint 20.1.0 in the default countries, devices, and networks JSON.
- Remove deprecated tooltips and fields from `field_ui_config.json`.
- Communication strategy moved to e-footprint (internal refactor, no user-facing change).
- Self-host the bootstrap-icons font so all `bi-*` glyphs render reliably.

### Fixed
- Leader-line crash when `htmx:afterSettle` ran on a partially-swapped DOM.
- Edge device deletion when the device has components.
- Source table row-editor Apply: stabilize behavior so confidence + source/comment edits commit reliably without spurious reloads.

## [1.3.4] - 2026-04-27

### Fixed
- Upgrade to e-footprint 20.0.2 to fix upgrade_version_19_to_20 to handle Network’s bandwidth_energy_intensity and Storage’s carbon_footprint_manufacturing_per_storage_capacity.
- Filter to only explainable quantities with source in Sources table.
- Change from re-rendering cards to re-rendering top parent cards, to make sure that rendering is always rightly done, because some cards’ rendering depend on their parents.

### Changed
- Truncate text on sources table to keep rows on one line.

## [1.3.3] - 2026-04-22

### Fixed
- Use upgraded system_dict returned by json_to_system. json_to_system now returns the upgraded system dict as a third value. Consume it in ModelWeb and ProgressiveImportService so class keys added by e-footprint migrations (e.g. RecurrentEdgeStorageNeed from v16->v17)are visible to code that indexes system_data by class name. Fixes KeyError on uploading pre-v17 JSON files that contain storage needs.

## [1.3.2] - 2026-04-22

### Fixed
- Render Value column in Sources tab by wrapping explainable quantities as ExplainableQuantityWeb.
- Let Infrastructure add buttons shrink and truncate on narrow viewports.
- Upgrade to e-footprint 20.0.0 for better handling of information units: bits, bits of ram and bits of storage are now distinct, and units like kWh/GB_stored are now stable instead of collapsing to kWh/10^9.

## [1.3.1] - 2026-04-20

### Fixed
- Edit of grouped edge device / sub-group preserves nested row markup.
- Drop name-only fast path — leaderlines now always reset on edit.
- Add leaderline link metadata to recurrent_edge_component_need_card.html, so their leaderlines to edge device components can be drawn.

### Changed
- Set power per unit and idle power per unit steps to 0.1 for edge components.
- Truncate child Add/Link existing buttons and drop redundant object name inside labeled sections.

## [1.3.0] - 2026-04-17

### Added
- Disabled-instead-of-error UX for gated Add buttons and Results. When a user tries to add an object that requires another object that hasn’t been created yet (for example, trying to add a job before creating any server), the Add button is now disabled and a tooltip explains why, instead of letting the user click on it and then raising an error. The same logic applies for the Results button when trying to compute a model that has missing required objects.

### Fixed
- Add missing "Add component" button and fix re-render for edge devices in groups. Edge devices inside edge device groups were missing the "Add component" button, and creating a component for a grouped device incorrectly replaced the group entry row with the standalone edge device card template. Now the group entry row includes the button, and EdgeComponentWeb declares create_side_effects that trigger a full edge_device_lists OOB re-render when the parent device is grouped.

## [1.2.0] - 2026-04-16

### Added
- Edge device groups by upgrading to e-footprint version 19. This allows to put edge devices into groups with associated counts, along with the possibility of having sub groups. Useful for defining nested structures like for example a building with several floors, each floor having several rooms, and each room having several edge devices.

### Changed
- Improved leaderline logic so leaderlines now automatically resolve to the first visible parent accordion, in case the linked object is in a hidden accordion.
- 

## [1.1.2] - 2026-04-02

### Added
- Dynamic `Initial volume` label and tooltip in `hourly_quantities_from_growth`.

### Fixed
- Preserve quantity precision in edit forms. That way, for models that have been created in e-footprint with more decimals than the interface accepts won’t break.
- Auto-open advanced fields on validation errors, instead of silently failing.

## [1.1.1] - 2026-03-31

### Fixed
- Single quotes in object names breaking hyperscript and JSON parsing.
- EdgeComputer and EdgeAppliance calculated attributes list, and display unit for calculated_attribute_chart.html.
- Upgrade to e-footprint 18.0.0 for various bug fixes, notably timeseries shift because of UTC conversion that created years with very small impact.
- Datalist field (notably model name for External APIs): disable browser autocomplete and clear value on mousedown for unfiltered suggestions on first click.
- Prevent horizontal scroll when opening side panel on desktop.
- Raise SessionExpiredError with clear message when session data is missing.
- Fix job card title class when updating job name.
- Set system total footprint sum as reference for result panel display unit.
- Format values with significant numbers and most appropriate unit in result paned graph tooltips

### Added
- Preserve accordion open/close state across structural card OOB re-renders.
- Add-or-link: offer "Link existing" alongside "Add new" on child object buttons.

## [1.1.0] - 2026-03-30

### Changed
- Hide validation attributes from interface users.
- Implement unified quantity display plan. Now all numerical attributes are displayed with 3 significant numbers, and get a unit appropriate for their magnitude (for example, a power of 0.000001 kWh will be displayed as 1 mWh). This allows for better readability and easier comparison of values.
- Added global sum and mean values in explainable hourly quantities graphs.
- e-footprint logo upgraded to newest version.

### Fixed
- Handle explainable_recurrent_quantities case in ancestor_or_child_list_element.html.
- Calculated attribute chart sizing and flickering issues.

## [1.0.2] - 2026-03-25

### Fixed
- Side panel hidden behind navbar and result bar on mobile. Bump sidePanel z-index above toolbar on mobile/tablet and hide result button when side panel is open via CSS sibling selector.
- Prevent native form submission on sankey card label length input. Pressing Enter on the number input triggered a native form submit instead of an HTMX request, replacing the entire results page. Block native submit and add HTMX input trigger for number inputs.
- Prevent horizontal scrolling on mobile results page.

### Changed
- Lower default Sankey label length and reduce Sankey right space on mobile.

## [1.0.1] - 2026-03-25

### Fixed
- Explicitly load interface config from session on JSON upload without config. When uploading a JSON without interface_config, the repository's _interface_config stayed None, so save_data() skipped persisting it. On the next request, cache data had no config and the session fallback never fired because _interface_config was set to {} (not None) from the cache. Now explicitly loads config from session before saving.
- Refactor css layout for simplification and better mobile experience: more room for results on mobile, and rearranged results source table.


## [1.0.0] - 2026-03-24

### Added
- Sankey diagrams for impact repartition breakdowns.

## [0.14.5] - 2026-03-02

### Fixed
- Upgraded to e-footprint 16.0.6 to fix a bug that occurred when importing e-footprint V15 models with GenAIModel objects.

## [0.14.4] - 2026-02-24

### Fixed
- Result graph js files hashing to avoid caching issues.

## [0.14.3] - 2026-02-24

### Fixed
- Added External APIs to results categories in the results panel.

### Added
- External API server calculated attributes in External API calculated attributes section. 

## [0.14.2] - 2026-02-20

### Fixed
- Upgraded to efootprint 16.0.4 to fix a deletion bug.

## [0.14.1] - 2026-02-20

### Fixed
- Job forms by adding external_api to attributes_to_skip_in_forms and adding a pre_create hook to rename form fields according to job type.
- Don’t include "install service" accordion for servers that don’t have any installable services.

### Changed
- Update to efootprint 16.0.3 for better EcoLogits impact units.

## [0.14.0] - 2026-02-19

### Changed
- The Add external API workflow now creates a native ExternalAPI e-footprint object instead of creating a server with a service. This allows for the integration of native EcoLogits genAI API modeling in the interface.
- Display of EcoLogits code in EcoLogits jobs calculated attributes section.
- Finished migration of all legacy tests.
- Minor UI adjustments.

## [0.13.2] - 2026-02-16

### Fixed
- Fix object ordering (saving model to json reversed object order).
- Make edge devices sortable by dragging and dropping.

### Changed
- Close server accordions when servers have jobs (used to be when they have installed services).

## [0.13.1] - 2026-02-06

### Fixed
- Use cache table instead of session table for calculus graph html caching.

## [0.13.0] - 2026-02-05

### Added
- Possibility to add recurrent server needs to edge functions, to model the interaction between edge devices and web servers.

### Fixed
- Apply initDynamicForm after htmx settle instead of swap, so that opening the same dynamic form twice in a row keeps hidden forms hidden.
- When opening a form that depends on hx-vals while a modified form is open, conserve hx-vals in request so that if user clicks "Yes, continue" in the unsaved warning modal, the initial request is complete and doesn’t result in an error.

## [0.12.2] - 2026-01-27

### Fixed
- Catch Redis write errors when saving system with calculated attributes to avoid breaking model computation and falling back to Postgres when Redis is down (or misconfigured and full).

## [0.12.1] - 2026-01-27

### Changed
- Update to e-footprint 14.3.0 for caching BoaviztAPI calls to reduce latency.

## [0.12.0] - 2026-01-27

### Changed
- Use Redis as hot cache for system with calculated attributes, with Postgres fallback that saves systems without calculated attributes. This greatly improves performance when computing models with many calculated attributes, while having a fallback in case load is too high for Redis or Redis is down.

## [0.11.1] - 2026-01-26

### Fixed
- Don’t save data returned by the ProgressiveImportService because it contains wrong calculus graph data. This service should only be used to estimate the model size and not to update the model data.

## [0.11.0] - 2026-01-26

### Fixed
- If the number of gpu required for a GenAI model is strictly equal to the amount needed, add a gpu to have some margin (otherwise available ram will be 0 on the gpu server, which creates errors).
- Fixed UsagePatternWebBaseClass container and accordion children properties so that usage patterns become deletable again.

### Added
- Json payload size limit set to 30 MB to avoid memory issues on the server when uploading too big models, or editing a model to make it bigger than the limit.

### Changed
- Set number of workers to 1 in production environment to reduce memory footprint.
- Recycle worker when 1.6GB RAM is reached to avoid memory leaks.

## [0.10.12] - 2025-12-19

### Fixed
- Timeseries from growth yearly and monthly limits logic. Updating unit didn’t trigger logic because of updateSource error.

### Changed
- Simplify object_factory.py by removing all its presenter concerns into the form data parser.
- Migrated all Cypress tests to Playwright for better maintainability and performance.

## [0.10.11] - 2025-12-15

### Changed
- Much clean architecture refactoring: improved code structure and separation of concerns for better maintainability and scalability, especially around presentation and form logic.

### Fixed
- Usage pattern edition context: devices should be converted to select_object field.
- Set base_ram_consumption and storage_capacity steps to 0.1.
- Only cleanup created object if it was actually added to system.

## [0.10.10] - 2025-12-08

### Fixed
- When loading a model generated with e-footprint, append its specific objects that have defaults in the interface (for example, countries) to the object list, instead of just retrieving the default object list. In this way, if a particular country has been created in the model, it will be available in the interface instead of only the default countries.

## [0.10.9] - 2025-12-05

### Added
- Static files cache busting for all environments: JS/CSS files now have content hashes in filenames, forcing browsers to fetch new versions on deployment.

### Fixed
- Remove sourcemap references from third-party libraries (chart.js, bootstrap) that were breaking collectstatic.

## [0.10.8] - 2025-12-05

### Fixed
- Robustify leaderline scroll areas event listeners. They would not be activated after json upload.
- Remove unnecessary event listeners in edge device and recurrent edge component need forms.

## [0.10.7] - 2025-12-04

### Fixed
- Stop multiplying event listeners every time initLeaderLines is called (which happens on every object addition/edit). This was causing performance issues and memory leaks when the model got bigger. Now event listeners are only added once thanks to the addition of listener addition tags.

## [0.10.6] - 2025-12-01

### Added
- Increased number of available countries through e-footprint upgrade to 14.1.0.

## [0.10.5] - 2025-11-21

### Changed
- Removed lifespan, power and idle power from EdgeApplianceComponentWeb calculated attributes because they are just copies of the EdgeApplianceWeb ones.

## [0.10.4] - 2025-11-20

### Fixed
- Delete object whose creation triggered an error so that it doesn’t exist without being shown to the user. When creating a RecurrentEdgeProcess that linked an EdgeDevice with lifespan inferior to the EdgeUsageJourney usage span, the RecurrentEdgeProcess wouldn’t be deleted but it wouldn’t be linked to the EdgeFunction either, hence being inaccessible from the user and triggering errors when trying to delete the EdgeDevice.

## [0.10.3] - 2025-11-20

### Fixed
- Update to e-footprint 14.0.4 to fix EdgeAppliance and EdgeComputer deletion bugs.

## [0.10.2] - 2025-11-18

### Fixed
- EdgeAppliance and EdgeComputer calculated attributes. Those objects have hidden components and the hidden components calculated attributes didn’t appear in the parent object calculated attributes list, even though they are important to understand the computation graph.

## [0.10.1] - 2025-11-17

### Fixed
- Fixed RecurrentEdgeComponentNeedWeb deletion logic. It had a legacy custom generate_delete_http_response that is now obsolete because ModelingObjectWeb has a generic self_delete() method that works for all objects. This caused issues when deleting such objects from the interface.

## [0.10.0] - 2025-11-17

### Added
- Upgrade to e-footprint 14.0.0 introduces a new custom edge device object that is made up of components. The edge device needs linking to such objects can specify needs for each component.
- Graph visualisation for timeseries generated with code.

### Changed
- Deleted all FromForm classes and replaced timeseries form creation with the introduction of ExplainableHourlyQuantitiesFromFormInputs and ExplainableRecurrentQuantitiesFromConstant. In this way, there is no need anymore to create a specific "FromForm" class for each object with timeseries attributes. This greatly simplifies the codebase and makes it more maintainable.
- Deleted all Mirrored object classes and replaced them with an automatic mirroring logic directly in the ModelingObjectWeb class. This greatly simplifies the codebase and makes it more maintainable.

## [0.9.4] - 2025-11-07

### Added
- Major improvements on result charts readibility and manipulation: add dynamic legend with element selection and improve tooltip structure and data.

## [0.9.3] - 2025-10-27

### Fixed
- Upgrade to e-footprint 13.0.0 to aggregate timeseries by sum or mean depending on unit. Fixed wrong aggregation by sum for concurrent resource use like number of server instances.

## [0.9.2] - 2025-10-22

### Changed
- Upgrade to e-footprint 12.0.0 introduces EdgeFunction objects that are analogous to UsageJourneyStep objects, and the choice to create either EdgeAppliances or EdgeComputers when creating EdgeDevices.

### Added
- New homepage design.

## [0.9.1] - 2025-10-20

### Changed
- Use Boavizta logo.
- Deploy to Clever-Cloud with Docker instead of to GCP with App Engine.

## [0.9.0] - 2025-09-24

### Added
- Edge objects: edge devices with storage, edge usage journeys, recurrent edge processes and edge usage patterns.

### Fixed
- Memory leak caused by keeping file open when updloading json.
- Recomputation issues: see e-footprint 11.2.3 upgrade and calculus graph update in default_system_data.json.
- Stop displaying form sections with only one object type in choices.

### Changed
- Major refactoring: web objects now have their own modules in model_builder/web_abstract_modeling_classes, model_builder/web_builders and model_builder/web_core for better maintenability and reflecting e-footprint structure.

## [0.8.18] - 2025-08-01

### Fixed
- Devices list in UsagePatternFromForm. Selected object didn’t appear.

### Changed
- Upgrade to e-footprint 10.1.15 for performance improvements.

## [0.8.17] - 2025-07-18

### Added
- Add external API functionality for gen AI models: now a model can be directly selected and a GPU server with just enough specs will be created to host it.

## [0.8.16] - 2025-07-11

### Added
- Add a new button in the toolbar to open the result panel.

### Fixed
- Add empty_explainable_object calculated attribute template.
- Update system data after objects have been deleted due to an edition
- Select multiple logic refacto and fixes: send null value if no option selected + fix htmx errors with event propagation stops in buttons.

### Changed
- Review SCSS rules and update CSS class in templates to unify styles.

## [0.8.15] - 2025-07-09

### Added
- A modal to warn users that changes might be discarded when trying to close an open side panel with unsaved inputs.

### Changed
- Names rules for JSON export files have been updated. Max 120 characters and sanitize characters to avoid issues with special characters in filenames.
- Update CSS to overwrite disabled style for buttons.

## [0.8.14] - 2025-07-08

### Changed
- Calculated attributes display now the formula used to compute them in the edit form. For explainableQuantity attributes, the formula is accessible on the side of the value. For ExplainableHourlyQuantity attributes, the formula is displayed with the chart of the timeseries.

## [0.8.13] - 20225-06-25

### Added
- Add a variant input field for disabled fields in forms.

### Fixed
- To fit with old usage patterns, results view now doesn’t raise an error when global start_date doesn’t start at midnight but rounds to the previous midnight global start_date.

## [0.8.12] - 2025-06-25

### Fixed
- Fix issue with usage pattern sources not being displayed in the side panel when adding/editing a usage pattern.

## [0.8.11] - 20225-06-19

### Changed
- Change notification background color to respect e-footprint chart.
- Remove use of pandas for source xlsx export, to reduce memory footprint.

### Fixed
- Fix notification after an object deletion.

#[0.8.10] - 2025-06-23

### Fixed
- Fix chart resize issue when panel result is opened during an edit.

### Changed
- Upgrade to e-footprint 10.1.11 for 2x lower memory footprint.
- Disable browsers zoom when users touch an input
- Scroll to top when sidePanel is displayed

## [0.8.9] - 2025-06-23

### Fixed
- Truncate system name to 50 characters + normalize characters when exporting it into JSON file.

### Added
- Sources for the UsagePattern form have been added.
- Sources for all attributes with ExplainableObject type (like genAI model and provider) have been added.

### Changed
- JS logic related to sources has been updated to take in account sources for value/unit fields in addition to simple fields.
- Put timeseries form at the end of usage pattern form.

## [0.8.8] - 2025-06-18

### Changed
- Upgrade to e-footprint 10.1.10 for massive performance improvements in 
  model computation (10x 🙌!).

### Fixed
- Device selection when editing UsagePatternFromForm.

## [0.8.7] - 2025-06-17

### Changed
- The select multiple field for UsageJourneyStep in UsageJourney and for 
  Jobs in UsageJourneyStep form has been updated to use a new component for a
  better user experience and allows user to re-organize the order of selected 
  items.

## [0.8.6] - 2025-06-12

### Fixed
- css issue of full height of the model between Safari and Chromium browsers.

## [0.8.5] - 2025-06-12

### Fixed
- scroll issue on small screen after adding a new object.

## [0.8.4] - 2025-06-12

### Fixed
- Remove all object highlighting when adding a new object.  

### Changed
- Update UI to implement responsive design. The interface now adapts to different screen sizes, ensuring a consistent user experience across devices.
- Updates HTML/CSS part to simplify the code and improve readability.

## [0.8 3] - 2025-06-11

### Fixed
- ModelWeb.to_json() to include objects not linked to any System when downloading json file.
- upgrade to e-footprint 10.1.7 to fix object deletion logic.

## [0.8.2] - 2025-06-10

### Fixed
- Call generic self_delete() method when deleting UsagePattern, to make sure that its Devices, Network and Country are deleted if they are not attributes of any UsagePattern anymore.

## [0.8.1] - 2025-06-10

### Fixed
- Save calculated attributes to json for objects not linked to system + upgrade to e-footprint 10.1.6 so that server and system recompute their attributes when a service is installed on a server.

## [0.8.0] - 2025-06-04

### Changed
- Cache calculated attributes and update model in real time as the user interacts with it.

## [0.7.23] - 2025-05-26

### Added
- Highlight the object in the model canvas when the user clicks on i. If it is a mirrored object, the corresponding objects are also highlighted in the model canvas.

### Changed
- Load e-footprint objects in settings.py so that they are already loaded even in the first user interaction.

## [0.7.22] - 2025-05-22

### Added

- Edit icon appears when hovering over an object name in object cards.

### Fixed
- Remove " ' " for exported json filename.

### Changed
- Minimum number of instances is set to 1 so that BoaviztaCloudServer doesn’t get reimported every time the first instance is created.

## [0.7.21] - 2025-05-15

### Changed

- UI has been updated to use d-flex components instead of row/col for more 
  flexibility.
- Updates in CSS to unify rules about object addition.

## [0.7.20] - 2025-05-15

### Fixed
- Provider edit when result panel is open. Now ModelingUpdate is used to update both provider and model name so that e-footprint doesn’t raise an error when provider is updated.

### Changed
- Datalist values (for example gen AI model name) now have same logic as name field: in the add panel when clicking the value is deleted.
- When opening the confirm delete modal, the side panel is not closed anymore so that clicking "go back" allows to go back to the side panel.

## [0.7.19] - 2025-05-12

### Changed
- Change behavior of the result panel to allow its display when side panel 
  is open. A side panel form submit if the result panel is open now triggers 
  a recomputation of the model.

## [0.7.18] - 2025-05-13

### Added
- On add/edit/delete object, a toast is displayed to inform the user that 
  the action has been successfully completed. For Add and Edit, related 
  objects are highlighted in the model canvas.

### Fixed
- Object name in edit panel remains after clicking on the name field.

## [0.7.17] - 2025-05-07

### Changed
- Simplify server labels but keep more descriptive labels for server type selection.
- In usage pattern form, for new usage patterns, the field initial_usage_journey_volume isn't set to a default value and the timeseries chart isn't diplayed. Once all informations are filled, the chart is displayed.
- Refactoring: In SCSS file, remove all references to property z-index and use bootstrap class instead. For leaderline, use z-index defined in bootstrap variables.

### Fixed
- Leaderline z-index is now below upload and download toolbar.

## [0.7.16] - 2025-05-06

### Fixed
- Backend and frontend updates to use form units in the edit/add views. This allows for uploading models with units different from default units and keep unit consistency.

### Changed
- In code, rename duplicated cards to mirrored cards.
- Round usage projection figures to 1.
- Form fields steps (for example, step is now 1 for electricity carbon intensity, instead of 0.1).
- Automatically round integer default values (to display 100.0 as 100 for example)
- In forms remove object type sections when there is a single object type to select (for example, job type in job form).

## [0.7.15] - 2025-05-05

### Changed
- Re-put yearly emission breakdown as default + use CO2-eq as emission unit
- Update to e-footprint 10.0.11 gives better default units especially for carbon intensity of electricity (gCO2-eq/kWh and not kgCO2-eq/kWh)

### Fixed
- Result charts labels (sometimes cumulative emissions line chart had yearly labels when it should always be monthly).
- Use GPUJob instead of Job when making a request to a GPU server, to use the right compute unit.

## [0.7.14] - 2025-05-05

### Changed
- Result panel has been updated to have both dashboards on large screens and a single dashboard by row on small screens.
- Refactor HTML part in base/home/moder_builder/result to reduce useless 
  components and improve readability.
- Refactor CSS part to improve sizing(specifically for components height) 
  system.
- Update SCSS rules about popover to render tooltips more readable.

## [0.7.13] - 2025-04-28

### Changed
- Increase side panel width on small (<1200px) screens.
- Change CSS rules to improve the overall display
- Refactor the CSS part to be fully managed into SCSS files and re-organize 
  the custom SCSS file.
- Add custom labels for calculated attributes.

### Fixed

- Available job types show now the label instead of the class name in the 
  select field
- In Safari select multiple fields don’t have a visible hidden value anymore, while retaining the fact that the forms will always send a value for select multiple fields, even if no value has been selected.
- Number format in charts y axis (from indian to english format)
- Deletion logic for mirrored cards (for example, trying to delete a job that belongs to a mirrored user journey step would raise an error).

## [0.7.12] - 2025-04-23

### Fixed

- Fix charts in result panel and usage pattern time series form to always 
  start Y-axis at 0.
- Fix issue with tooltips on upload_and_download template. The tooltip now 
  is not persistent after the click and disappears.
- Remove accordion behavior from usage pattern card.

## [0.7.11] - 2025-04- 17

### Added

- Add Y-axis title "Number of usage journeys" and change label displayed in 
  the tooltip.
- Add a tooltip component for each field in the forms to give more details 
  when a tooltip key for this field is defined in the reference file.

### Changed
- Name field automatically empties when clicking but resets back to default when empty and unfocus.
- Usage pattern form fields order.

## [0.7.10] - 2025-04-17

### Fixed
- Fix usage pattern edition form to avoid accordion component into another 
  accordion.

### Changed
- A section in forms "Advanced options" has been added to included fields 
  which require more technicals knowledge. This section can be expanded or 
  hidden and all fields in this section can be edited.

## [0.7.9] - 2025-04-16

### Changed
- The page "Understand" has been removed due to outdated contents in this 
  section. fore more details about e-footprint, please refer to the documentation
- Object and field wordings have been updated.
- Empty multiple select lists are not displayed anymore (for example, when creating a new usage journey but there are no usage journey steps in the system, or when creating a new usage journey step but there are no jobs in the system).

### Fixed
- Result modal now always close side panels.

## [0.7.8] - 2025-04-15

### Fixed
- Use correct labels for objects in forms and sources.

### Changed

- Minimum set to 0 except for inputs that can be negative (job data stored attribute for example).
- Possibility to define custom numerical input step for each attribute (for example, the compute step is 1 in server form and the average carbon intensity step is 0.01, default is 0.1).

## [0.7.7] - 2025-04-14

### Fixed
- Harmonize usage pattern time series css with other object forms.

### Changed
- On result panel, the number of decimal digits is now set to 2 for tooltips in charts.
- for all charts, the month format is now always in english (Jan. Feb, Mar...)
- Add two reference files to overwrite fields label in forms additions and editions and give to users a better understanding of the fields.

## [0.7.6] - 2025-04-11

### Changed

- A source array is available in the results panel for all numerical inputs with the possibility to download it.
- In side panels, for each field, if a source is available, it is displayed bellow the field.

## [0.7.5] - 2025-04-11

### Fixed

- Fix issue linked to click on the browser back button (loading bar not stopping and all buttons not working anymore).
- Result footprints unit conversion (kgs were displayed as tonnes).

## [0.7.4] - 2025-04-10

### Fixed
- Usage pattern time series chart JS options were those of result panel, now they are back to the 
  original ones. Fixes https://github.com/Boavizta/e-footprint-interface/issues/14
- When deleting modeling duration in usage pattern form, the time series chart is not updated so the field can be empty. It is still required for form submission though. Fixes https://github.com/Boavizta/e-footprint-interface/issues/16
- Update to efootprint 10.0.9 to fix date errors due to DST conversions.
- Round UsagePatternFromForm number of days to previous int to avoid having an extra day in next modeling year because pint year duration is 365.25 days.
- Select existing list attributes when updating parent object. For example, when editing a UsageJourney the UsageJourneyStep list had no object selected. Now the right objects are selected.

## [0.7.3] - 2025-04-07

### Changed
- UsagePatternFromForm form fields now have same formatting as other object fields.
- Name field is now included in object form section
- When changing value of filtering dynamic list, corresponding datalist value is erased.

## [0.7.2] - 2025-04-03

### Changed
- Exported JSON files now contain the mention 'UTC' in the filename.
- Change error message before computation relative to missing step in a 
  UsageJourney.
- Raise an error modal when the user tries to create a job with no servers.

### Fixed
- Fix CSS unalignment rules on timeseries part form in Usage pattern form.
- Fix max timeframe value when editing usage pattern time series with modeling duration initially setup in months. The max value for the timeframe field would keep being 10 instead of 120.

## [0.7.1] - 2025-04-02

### Changed
- Updated to e-footprint 10.0.6 so Boaviztapi calls are now done through the python package and not through the API anymore.

### Fixed
- Updated to e-footprint 10.0.6 so BoaviztaCloudServer compute and ram values are fixed (they used to be vastly overestimated which resulted in underestimation of environmental impact).

## [0.7.0] - 2025-03-31

### Changed
- In add end edit server panels, there is now a dedicated part of the form to define 
  storage attributes.
- In edit panel, storage calculated attributes are displayed when available.

## [0.6.8] 2025-03-27

### Fixed
- Make sure all footprint values share same period index and compute daily aggregation server side instead of client side. This fixes results in case the model is made of usage patterns with disjoint time periods.

## [0.6.7] 2025-03-25

### Changed
- In result panel time granularity can now only be chosen for bar chart and not for line chart anymore.
- In result panel monthly and yearly values are expressed in a calendar way (e.g. january 2025) instead of with dates.

### Fixed
- efootprint rounding error by upgrading to 10.0.4
- Possibility to have user journey with duration of 0 by upgrading to efootprint 10.0.4

## [0.6.6] 2025-03-20

### Changed

- Add a default UsageJourney and a default UsageJourneyStep 
  in default modeling.
- Display an exception modal when the model can't be computed due to usage journeys with no steps.

## [0.6.5] 2025-03-18

### Changed
- Model can now be named and the name can be changed.
- Tooltips now have hover text.
- JSON export filenames follow this pattern : "[date/time] [model name].e-f.json".

### Fixed
- SVG url for usageJourney in understand page has been fixed.

## [0.6.4] 2025-03-17

### Changed
- Add default object names for new objects (object type + object, e.g. UsageJourney 3).

## [0.6.3] 2025-03-17

### Fixed
- Initial number of visits on first day is now computed so that the sum of visits over the first initial usage journey volume timespan is equal to user input. For example, if modeling start date is 2025-04-01 (April is a month with exactly 30 days) and the user inputs 10000 initial visits monthly, the sum of visits for April should be 10000 (despite the fact that growth is computed daily).

### Changed
- Force usage pattern date format to YYYY/MM/DD.
- Update Cypress test structure.

## [0.6.2] 2025-03-14

### Changed
- Side panel template has been introduced to have similar structure between all  
  creations/editions objects.
- Simplify the html structure of the model-canvas div.

### Fixed
- When results can’t be computed a modal is displayed to inform the user that the model is 
  incomplete but it was covered by the empty result panel which wasn't hidden.

## [0.6.1] - 2025-03-13

### Fixed
 - Updating modeling duration value in usage pattern form updates time series graph.
 - Start date is internally converted into local timezone start date in UsagePatternFromForm so that when it is converted to UTC it is the same date as the one selected by the user.
 - Make sure form inputs don’t overlay result chart.

## [0.6.0] - 2025-03-13

### Added
- Calculated attributes section in object edit panel to allow the user to explore computation graphs.

## [0.5.0] - 2025-02-24

### Changed
- Explode the navbar into a new navbar and a dedicated toolbar for the model 
  builder.
- Add a swipe effect to open and visualize the result panel.

## [0.4.5] - 2025-03-12

### Fixed
- Usage pattern time series form is now tested and usage pattern are now fully editable.
- fload input values in forms.

### Changed
- New usage journey, usage journey step and server cards are now open by default.

## [0.4.4] - 2025-02-24

### Fixed
- Leaderline updates when a model exists and user imports a new model.

### Changed
- js logic trigger management (code refactoring).

## [0.4.3] - 2025-02-21

### Fixed
- Temporary fix that increases precision of timeseries data for results, to avoid rounding effects. Will be better fixed when e-footprint’s to_json method is updated to have rounding depth as parameter.

## [0.4.2] - 2025-02-21

### Fixed
- Add usage pattern panel was broken (clicking on Add buttons didn’t open Devices Network Country or UsageJourney panels) when there was more than one usage journey in the model.
- Don’t use uuid-System-1 hardcoded anymore to allow for generic System ids in the model (useful when importing a model generated with e-footprint).

### Changed
- Don’t add default usage journey step to new usage journey anymore. 

## [0.4.1] - 2025-02-19

### Fixed
- Set input type as number and step as 0,1 for usage journey step duration, instead of type text.

## [0.4.0] - 2025-02-18

### Added
- Test suite and better release process

### Changed
- All model manipulation logic. Now the user has full freedom to create, edit and remove objects, and can visualize model results.

## [0.3.0] - 2024-11-20

### Changed
- Switch from the framework front-end Tailwind to Bootstrap.
- Minor changes in views and templates to match the new front-end framework.
- Fix python version to 3.11.10.
- Update README.md, INSTALL.md, RELEASE_PROCESS.md, DEPLOY_TO_PROD.md with new instructions.

## [0.2.0]  - 2024-11-07

### Updated
- Upgrade e-footprint version from 6.0.2 to 8.0.0. Objects relation and structure have changed, so the interface has been updated to match the new e-footprint version.

## [0.1.0] - 2024-10-01
- Upgrade e-footprint version from 2.1.6 to 6.0.2.

## [0.0.4] - 2024-06-17

### Added
- htmx request optimisation everywhere possible
- Loaders for almost every user interaction

### Fixed
- CI testing

## [0.0.3] - 2024-05-28

### Added
- Loaders in quiz flow

### Fixed
- Make global loader insensitive to mouse events with pointer-events: none.

## [0.0.2] - 2024-05-28

### Fixed
- Model reference setting logic

## [0.0.1] - 2024-05-24

### Added
- Global loader for navigation from left tab

### Fixed
- Remove current object creation or edition panel when opening a new one

## [0.0.0] - 2024-05-23

### Added
- Put first version of the interface in production !
- Basic quiz with service type selection
- Raw model builder interface with e-footprint object cards
- Possibility to set model as reference and compare with new version
- Put first version of the interface in production !
- Basic quiz with service type selection
- Raw model builder interface with e-footprint object cards
- Possibility to set model as reference and compare with new version
