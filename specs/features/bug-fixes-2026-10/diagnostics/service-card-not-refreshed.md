# Renaming a service leaves its old name on the canvas: `has_canvas_card` does not know that a server's card draws its services

- **Status:** CONFIRMED
- **Confidence:** high — reproduced through the real edit view. The regression was run on both sides of its commit.
  No browser was run: what the page shows is deduced from the swaps of the response. The values below were read by a
  line tracer from the test side, on `dev@6bb0db79`, library `9f07f41c`. The reproduction passes with a stand-in for
  the fix, patched from outside the tree.
- **Reported:** "Renaming a service installed on a server leaves its old name on the canvas." From the user's question,
  "shouldn't has canvas card be true for services?", then "Yes, add the service bug." Yes, it should.

What came with the report, checked:

- **Holds:** the name is saved, `refresh_cards` is `True`, `has_canvas_card` returns `False`, and the response has the
  four swaps listed, with neither the card nor the name.
- **Does not hold:** "with that function patched to return True, the response swaps the whole server card". It swaps
  **the service's own card alone**. I ran the scenario as reported (use case, then presenter) and through the view:
  one added swap, `outerHTML:#…VideoStreaming-<id>`, and the server's card and name are not in the response. A
  service's only mirror is itself, and so is its `top_parent`.
- **The hypothesis holds**, in both parts (the missed children, and `eac07c0f`). Only one template draws such children.

## Root cause

`has_canvas_card` climbs from an object to the parents that hold it in a constructor list or dict. A server does not
hold its services: each service holds its server, and the card reads the reverse collection. The climb finds no parent,
so the edit presenter takes the service for an object with no card and refreshes nothing.

What draws the card:

1. `model_builder/templates/model_builder/object_cards/server_card.html:43` — the loop over `object.installed_services`.
   Seen on the page before the edits: a card for `Used service` and one for `Unused service` (right).
2. e-footprint `efootprint/core/hardware/server_base.py:208` — `installed_services = ReverseCollection("Service")`: not
   a constructor input (read).

The edit, the same for the service a job uses and for the one nothing uses:

3. `model_builder/application/use_cases/edit_object.py:119` — `refresh_cards` is `True` (right).
4. `model_builder/adapters/canvas.py:21` — the service is not a root: `False` (right, it is nested).
5. `model_builder/adapters/canvas.py:25` — **the cause.** `list_parents + dict_parents` is `[]`, so the answer is
   `False`. It should be `True`: the server is a root, and its card draws the service. The used service's only holder
   is its job, through `service`, which is no list (`modeling_object_web.py:394`, read).
6. `model_builder/adapters/presenters/htmx_presenter.py:227` — `has_canvas_card(edited_obj)` is `False`. Should be
   `True`.
7. `model_builder/adapters/presenters/htmx_presenter.py:230` — `edited_cards` is `[]`, and so is `repaired_cards`.
   `edited_cards` should be the service.
8. `model_builder/adapters/presenters/htmx_presenter.py:232` — only the regions are rendered. Should not be reached.

### A regression, in production

The reported scenario was replayed at the use case and the presenter, on `git archive` copies outside the tree. Each
ran with the library commit of its date, under a Django configuration written in the script (no `.env`).

| Interface, library | `refresh_cards` | The service's card in the response |
|---|---|---|
| `eac07c0f~1`, `2540ffad` | `True` | **Yes, alone, with the new name** |
| `eac07c0f` (Task 6, 2026-11-03), `2540ffad` | `False` | No |
| `f233851e` (moved to the adapter, 2026-11-04), `61075c73` | `True` | No |

Before, every edited object was refreshed. `eac07c0f` added the check so that a storage, which has no card, stops
being rendered, and `f233851e` kept its climb. Both commits are in `origin/main` and in `clever-prod/master` (local
refs, nothing fetched), from the V1.14.1 commit (`8956823a`) on. `origin/main` is at V1.16.1, with the same
`canvas.py` as `dev`.

## Rendered canvas against `has_canvas_card`

**Templates (read).** The loops of `object_cards/` draw constructor lists or dicts, with one exception,
`server_card.html:43`. The root lists of the canvas come from `canvas_root_lists`, which the function reads too.

**Classes (run).** The canvas was rendered and each object's card id looked up in it, for the 45 classes of the
library's `ALL_EFOOTPRINT_CLASSES`. The models covered shared steps, grouped devices and a subgroup, objects nothing
uses, and the three examples of the interface. Every object but the system was then renamed through the edit view.

| Class | Drawn | `has_canvas_card` | Renaming it |
|---|---|---|---|
| `VideoStreaming`, the only service class: on a `Server` (used or not), on a `BoaviztaCloudServer` | yes | **`False`** | Saved, **card stale: this bug** |
| `EdgeComputerCPUComponent`, `EdgeComputerRAMComponent`, `EdgeApplianceComponent` | no | **`True`** | Refused, "managed automatically by…": no effect today (A, below) |
| Every other class | as answered | right | Shown when it has a card, absent when it has none |

Asked for by name:

- **`GPUServer`**, with no installable service: a basic card, and the answer is right. It cannot hold a service, as
  the library refuses to build one there (`TypeError`, run). So a service has a card whenever its server has one.
- **`EcoLogitsGenAIExternalAPI`, `EcoLogitsVideoGenExternalAPI`**: drawn, `True`. Their internal servers: not drawn,
  `False`. All right.

## Each use of `has_canvas_card`

The product code calls it twice, both in `present_edited_object`, which three views use (edit, dict and list
mutations). The two mutation views edit a parent that holds a list or a dict: never a service. When the whole canvas
is redrawn, neither call is made.

- **`htmx_presenter.py:227`, the edited object:** whether its cards are refreshed. **Wrong for services: this bug.**
- **`htmx_presenter.py:223`, an object repaired by another's edit:** the same. **No supported edit reaches it with a
  service.** Only a class that declares conditional inputs can be repaired. The library's index of them, printed, names
  servers, external APIs and `EcoLogitsVideoGenExternalAPIJob`, never a service. One entry crosses objects: the job's
  `resolution`, which follows its API's model. Run: changing that model repaired the job, and the response swapped
  both journeys that show it. A service's card shows only its name, which a repair does not change.

**Creation and deletion of a service are sound, and do not call it** (run on both server classes). Creation puts the
card before the server's "Install service" button, an id that is on the page, and the card's id is the canvas's.
Deletion removes the card by that id, and the service is gone from the saved model.

**A right answer for services causes no wrong refresh** (run):

- One swap, of the service's own card, whose id is on the canvas once. Rendered alone, the card is the same HTML as in
  its server's card, whitespace aside: it sets its own title class. The server's card is not redrawn.
- No sibling is added (`_link_flipped_sibling_cards` gives `[]`).
- Editing only a value also swaps the card, unchanged, as for every class. Metadata-only edits still swap none.

## One bug

It is one bug, with one cause, one class and one piece. A has another cause and is not in the fix.

- **A. Three built-in edge components are said to have a card.** Their wrappers override
  `list_containers_and_attr_name_in_list_container` to name their device (`edge_computer_cpu_component.py:6`,
  `edge_computer_ram_component.py:6`, `edge_appliance_component.py:8`). The climb believes them, but these devices'
  cards draw no component. The Task 6 handoff says the constructor signature leaves them out; the override answers
  before it is read. Nothing shows it today: editing them is refused, and no repair reaches them. It would show in a
  deletion confirmation (below). These overrides are older than the check (`9e247e7b`, 2025-11-18, as
  [edge-component-delete-silent-noop.md](edge-component-delete-silent-noop.md) says).

Not of this batch's code: `tests/integration/test_example_catalog_service.py::test_machine_learning_example_survives_interface_persistence_round_trip`
fails on this checkout, also when its file runs alone. It expects "Weekly retraining pattern", and the library's
example now says "Annual retraining pattern" (library `39c1d585`, 2026-11-30).

## Reproduction
- `tests/unit_tests/adapters/views/test_views_edition.py` › `a renamed service shows its new name on its card, whether
  a job uses it or not` — `bug-fixes-2026-10#services-have-cards`, Python unit, at the edit view; fails on
  `dev@6bb0db79` with `--runxfail`:
  ```
  Omitting 2 identical items, use -vv to show
  Differing items:
  {'cards after': ['Used service', 'Unused service']} != {'cards after': ['Renamed used', 'Renamed unused']}
  ```

The two identical items are the cards before the edits and the saved names. The data is its own fixture,
`service_system_data`; the unused service is created in the session, as `system_to_json` does not write it.

It reads the name on the card in the rendered page, then in what the response swaps into a target that page has. It
does not say which element is swapped. Run with stand-ins patched from outside the tree:

| Stand-in | Reproduction | Unit and integration suites |
|---|---|---|
| A service has a card when its server has one | passes | No new failure, but for its strict expected failure, now passing |
| The same, for used services only | fails on `Unused service` | not run |
| The same, swapped into a target the page does not have | fails on both | not run |
| `True` for every object | passes | Four existing cases fail, on storages and objects without a card |
| `ServiceWeb` names its server as its list container | passes | **No new failure, yet deleting a service no longer deletes it** |

The last two pass the reproduction. The existing tests catch the first of them. **None catches the second**: see
"Beyond the reproduction".

## Fix approach

- `#services-have-cards` — `has_canvas_card` says that a service has a card when its server has one, as the server's
  card draws it. The presenter then refreshes the service's own card, as before `eac07c0f`.

Refused:
- **`ServiceWeb` overriding its list containers**, as the built-in edge components do. Deletion reads them too. Run:
  the deletion answers 200, redraws the server's card, and the service is still saved. It is also the cause of A.
- **A branch on services in the presenter**: the function would stay wrong for its next caller.
- **Climbing through every object reference**: a job refers to its server, so a job in no step would get a card.
- **Dropping the check**: an edited storage would be rendered again, with a card template it does not have.
- **Redrawing the whole server's card**: more HTML for the same result. Creation and deletion touch the service's
  card alone.

## Places that change
- `model_builder/adapters/canvas.py` — the parents climbed to, `:25`, `#services-have-cards`
- `tests/unit_tests/adapters/views/test_views_edition.py` — the reproduction's declaration
- `specs/architecture/rendering.html:29` — the fix makes this clause false: "`has_canvas_card`, which checks root
  membership and constructor list/dict children of rendered parents, including grouped devices and subgroups." Shorten
  it to what the function answers, whether an object has a card on the canvas. Do not add a rule for services. The
  function's docstring stays true.
- `CHANGELOG.md` — one line under `### Fixed`

## Beyond the reproduction
- **Deleting a service deletes it**: nothing in the unit and integration suites failed when the refused override broke
  it. Either a planned test of the lot, or dropped, as the piece does not touch deletion.
- For the user, with the lot's look: rename a service that a job uses, with its server's card open. The name changes,
  the card stays open, and the job's line still reaches the service.

## Risks and side effects
- HTMX keeps the wrapper `<div>` of an `outerHTML` out-of-band swap (read in `htmx.min.js`, not run). A service's card
  gets one at each edit, as every refreshed card does, and as it did before the regression.
- **The deletion confirmation under discussion.** Run: for the 19 deletions that removed something, the objects
  removed from the saved model were compared with their cards and with the answers, all read **before** the deletion.
  - **It serves for services.** Deleting a server removes its service and its storage: the corrected answer is `True`
    for the service and `False` for the storage.
  - **It is not enough for every class, because of A.** Deleting an `EdgeComputer` would list its CPU and its RAM, and
    deleting an `EdgeAppliance` its component: none has a card. Every other removed object had the right answer.
  - It must be asked before the deletion, while the objects and their parents are still in the model.

## Flags
- No invariant, migration, saved shape, paid call or library change. Adapter layer only. No order with the batch's
  other pieces: none changes `canvas.py` or `present_edited_object`.
- The bug is in production: whether it waits for the batch is the user's call.
- If the deletion confirmation uses this function, this piece comes first, and A is settled with that fix.

## Decisions

None yet. One fork for the user:

1. **Whether A is fixed in this batch.** (a) Not with this bug: leave A until something uses the answer for these
   components. If the deletion confirmation does, A becomes a piece of that fix, with its own reproduction there. (b)
   Now, as a second piece. Recommended: **(a)**. Nothing shows A today, so no reproduction at a supported boundary can
   fail for it, and its fix concerns overrides that deletion and mirrors also read. The reproduction above is the same
   under both answers.
