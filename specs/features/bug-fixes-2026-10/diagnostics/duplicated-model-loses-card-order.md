# A duplicated model loses the saved card order: the copy of its settings keeps ids that hold the source's system id

- **Status:** CONFIRMED
- **Confidence:** high. Reproduced through the real views, and green with the fix in a scratch copy. Run on `2dc9702f`.
  The five product files cited below are the same at `00dc8ea3`.
- **Reported:** the user asks for a diagnosis of "the duplicated model card order bug". A diagnostician of another bug
  had seen it: "a duplicated model does not show the saved card order", "the duplicate finds none of its saved ids. As
  read, the cause is the new system id, which changes the ids' prefix
  (`model_builder/adapters/repositories/workspace_base.py:105`)."
  - **The symptom holds**, and is wider: four ways of copying a model lose the order.
  - **The cause holds**: the new id changes the prefix. What is wrong is that the settings' copy does not follow it. A
    new id is required (`specs/architecture/workspace.html`, "Distinct-system-id invariant").
  - **The line does not hold for a duplicate.** A duplicate gets its new id at
    `model_builder/adapters/views/views_workspace.py:154`. Line 105 serves two of the other three ways.

## What should happen

**A copy keeps the order.** The documents settle it, though none of them says "card order" about a duplicate.

- `specs/architecture/workspace.html:28`: a duplicate starts from the complete document, "saved interface settings"
  included. The new id "copies those settings independently" and translates the simplified-input addresses.
- `specs/architecture/persistence.html:80`: the card order is one of those settings, `interface_config["card_order"]`.
- `CHANGELOG.md:72` (V1.14.0): "Copies and System-ID remapping preserve disconnected objects and per-model settings".
- The plan that simplified inputs was built from (`git show 8e881aaa:specs/features/simplified-inputs/plan.html`, "Duplicate a
  model…"): "Copy interface settings independently too, remap System-owned field addresses when that ID changes".
- For a file, the card order's spec (`git show b6bb2993^:specs/features/card-order-persistence/spec.html`): uploading a
  downloaded model "restores the saved order".

Nothing asks for the natural order. `tests/e2e/test_card_order_persistence.py` duplicates **before** any drag, so there
is no order to keep. The other mentions of a duplicate read (`compare-models.html`, the backlog) do not speak of order.

History, read in git. When the card order shipped (V1.10.1, `CHANGELOG.md:127`), a duplicate copied no settings
(`git show c9017cf5:model_builder/adapters/views/views_workspace.py`). It has copied them since V1.14.0 (`8e881aaa`,
kept by `b5db7231`). That change translated the one address it knew of, so **a duplicate has never shown the order**:
it is no regression. `with_fresh_system_id` already copied the settings unchanged when the card order shipped, so a
file whose system id was already in use has lost the order since then (read, not run on old code).

## Root cause

`copy_interface_config_for_system` translates the simplified-input address that holds the system id, and copies the
saved card ids, which hold it too, as they are.

The values are a duplicate's, read from outside the product code by a scratch probe with the reproduction's model: six
lists of two cards.

1. `model_builder/domain/entities/web_abstract_modeling_classes/modeling_object_web.py:160`: a root card's id is
   `sys-<system id>-<class>-<object id>`. The prefix comes from line 172. Seen: `sys-bfff85e5-8bd-Server-a07ba9c6-4ab`.
2. `model_builder/adapters/views/views.py:240`: the order is saved as the browser sends it. Seen: 12 ids, all with the
   source's prefix. That is right for the source.
3. `model_builder/adapters/repositories/workspace_base.py:142`: the copy takes a new system id, and its objects keep
   theirs. That is right. It is reached from:
   - `model_builder/adapters/views/views_workspace.py:154`: duplicate;
   - `model_builder/adapters/views/views_workspace.py:104`: a file of two models that share a system id;
   - `model_builder/adapters/repositories/workspace_base.py:105`: a file added by line 39, or opened by line 85.
4. `model_builder/adapters/repositories/workspace_base.py:159`: **the cause.** Seen in the returned settings: 12 saved
   ids with the source's prefix and 0 with the copy's; the copy's `card_order` equals the source's. Expected: 0 and 12.
   The simplified-input address was translated by line 158.
5. `model_builder/adapters/card_order.py:26`: no saved id is a card of the copy. Seen: 0 of 2 found in each of the six
   lists. Expected: 2 of 2. The source finds 2 of 2. Line 29 then puts every card in its natural order.

## What is affected

**All six lists**: `up-list`, `uj-list`, `external-api-list`, `server-list`, `edge-device-groups-list` and
`edge-devices-list`. **No saved id holds a group**: the probe's model has a group that holds a device, and none of its
12 ids contains `_in_`. Only root cards are saved, and a root card has no parent (`model_builder/adapters/canvas.py:8`).

- **When:** at once, in the response that adds the copy, and still after a reload.
- **The copy's next drag:** it saves all six lists as they are on screen. After a drag in `server-list` alone, the
  other five are saved in their natural order and no id of the source is left. The copied order is then gone.
- **The source:** its order shows in all four cases, and its settings are unchanged after a drag in the copy.
- **Wider effects:** the duplicate still has no order when it is left alone after the source's removal, or when its
  own file is opened. The order is in that file, but under the source's ids.

"Run" means that a Django client went through the views in the scratch copy. The reproduction holds the first four rows
and the next one's control.

| What the user does | System id | Order | How known |
|---|---|---|---|
| Duplicates a model | always new | **lost** | run |
| Adds a model from a file ("Import from file…") when the other model has its id | new | **lost** | run |
| Opens a model's file in place of the active model when the other model has its id | new | **lost** | run |
| Opens a comparison file whose two models share an id | new for the second | **lost for the second** | run |
| Downloads a model, then opens the file where no other model has its id | unchanged | kept | run |
| Adds or opens a file beside a model with another id | unchanged | kept | run |
| Opens a comparison file whose models have distinct ids | unchanged | kept as saved, whole file or second model alone | run |
| Opens the same file again over the same single model | unchanged | kept | run |
| Uses the recovery page's raw download, then opens the file | unchanged | kept | run |
| Reloads from the Postgres recovery copy, once Redis is empty | unchanged | kept | run |
| Opens a file labelled efootprint 26.0.1 and interface 0.14.5 | unchanged | kept | run; today's file relabelled, not a real old file |
| Switches models and reloads, or removes the other model | unchanged | kept | run |
| Opens another example, or resets the model | the example's | no order, as expected | run |
| Opens an example that the other model has too (active model: its duplicate) | new | none to lose: examples hold no settings | run |
| Adds a blank model, or opens an example by its link | as above | none to lose | read |
| Starts with AI | new if the other model has it | dropped on purpose (`views_ai_bootstrap.py:37` and `:89`) | read |
| Opens a local file (debug only) | new if the other model has it | same cause (`views.py:61`) | read |

There is no "save as": a copy is made by duplicating, or through a file. **Download then upload keeps the order**
because the file holds the system id and the order, the import changes neither, and the cards' ids come back the same.
The order is lost only if the other model already has that id. `test_card_order_persistence.py` resets the copy first,
and the source has another id, so no id is already in use.

The other settings, checked by looking for the source's system id in a duplicate's settings (run):

- `simplified_inputs`: its one address that holds a system id, `fields[<system id>]`, is translated. The others hold
  object ids, which do not change.
- `sankey_diagrams`: no system id. It holds a random card id, columns, class names and display settings
  (`model_builder/adapters/views/sankey_views.py:391`).
- `card_order`: the only one missed. These three keys are all that the code writes.
- Outside `interface_config` (read): the session's recovery copy of the settings is stored with the new id when the
  copy is saved (`session_system_repository.py:162`). `simplified_inputs_opening_ids` is read after the id changes.

## Reproduction

- `tests/integration/test_copied_model_card_order.py` › `a copy that takes a system id of its own shows its cards in
  the order saved for its source` — `bug-fixes-2026-10#copies-keep-card-order`, views (integration: the unit tier,
  which the tools run); fails on a copy of `e-footprint-interface-worktree@2dc9702f`:

  ```text
  AssertionError: assert {'never saved...: [6, 0], ...} == {'never saved...: [6, 6], ...}
    Omitting 3 identical items, use -vv to show
    Differing items:
    {'duplicate': [6, 0]} != {'duplicate': [6, 6]}
    {'file added': [6, 0]} != {'file added': [6, 6]}
    {'file opened': [6, 0]} != {'file opened': [6, 6]}
    {'file of both': [6, 0]} != {'file of both': [6, 6]}
  ```

Left is seen, right is expected. Each number is how many of the six lists show the saved order, for the source and then
its copy. The three identical items are the controls: `never saved` (`[0]`: the saved order is not the natural one),
`source reloaded` (`[6]`) and `file opened alone` (`[6]`). The source's 6 in each pair is a control too.

It uses the views alone: open a file, save an order, download, then copy. It posts the ids that the page gives, as a
drag does: a card's `data-id`, or its id when it has none (see "Decisions"). It is in `tests/integration/`, beside the tests of duplication and of files. That folder's `conftest.py`
already overrides the static storage.

Stability: XFAIL in 3 runs of 3 as declared, half a second each. The final text was run unmasked twice, with the same
four differences. `flake8` (E501 at 120) is clean, and `titles.py` reads it as a reproduction.
With the fix it passes unmasked, and fails as XPASS(strict) as declared.

## Fix approach

**Replaced by the user's choice of object ids: see "Decisions".** What follows is the first proposal.

- `#copies-keep-card-order` — When a copy takes a new system id, the saved card ids that start with the source's
  prefix take the copy's, along with the simplified-input addresses.

It is one piece: one function, used by all four ways, and the saved shape does not change. The prefix should be written
once, so that the cards and the copy use the same one. The trial took it out of line 172 into a function of the system
id. **Tried in a scratch copy**: the reproduction turns green, and the probe's other results match the table above.

Compared, not tried:

- **Save ids that do not hold the system id.** Nothing would need translating at a copy, but **the saved shape
  changes**. Under `.agents/repository.md` § "Planning checks" that needs an upgrade handler, with its test, for stored
  models, the session's recovery copy and downloaded files. Today's hook does not fit:
  - handlers run by **major** version (`model_builder/version_upgrade_handlers.py:113`, called from
    `model_builder/domain/interfaces/system_repository.py:92`). At 1.16.1, none runs on a 1.x file before 2.0.0;
  - a handler gets the settings without the system id. Ids can contain dashes, so the prefix cannot simply be cut off.

  Its one advantage is that it could restore the copies already made (see "Decisions").
- **Match saved ids by their end when the page is drawn.** It needs no new shape, and would restore those copies too.
  But the stored ids stay wrong, and a card of another model could match: copies share their object ids. Such ids are
  saved today by the bug of `#edge-lists-keep-their-elements`.
- **Drop the order at the copy.** This contradicts the documents above.
- **Keep the system id.** This breaks the invariant: the two canvases would share their ids.

## Places that change

- `model_builder/adapters/repositories/workspace_base.py:159`: the copy also translates `card_order`,
  `#copies-keep-card-order`. The docstring (line 154) still holds.
- `model_builder/domain/entities/web_abstract_modeling_classes/modeling_object_web.py:172`: the prefix becomes a
  function of the system id, which the copy also uses, `#copies-keep-card-order`.
- `specs/architecture/workspace.html:30`: "remaps its simplified-input field addresses" becomes incomplete. It gains the
  saved card ids, `#copies-keep-card-order`.
- `CHANGELOG.md`, under `## [Unreleased]`.
- **No existing test becomes false.** `tests/unit_tests`, `tests/integration` and `tests/narratives` were run in both
  scratch copies, with the static storage overridden by a plugin kept outside them. Without it, the missing manifest
  fails 74 more tests and could hide a break. Both copies give 1255 passed and the **same 4 failures**:
  `test_default_reference_system_data_has_current_efootprint_version` and three cases of
  `test_scenario_constructor_round_trips_to_committed_json`. Their cause was not looked into. The only difference is the
  reproduction, which becomes XPASS(strict). The JavaScript tests were not run: the fix edits no script.
- In a browser with the fix, on a server of its own (port 8977, a database in the scratch copy),
  `tests/e2e/test_card_order_persistence.py` and `tests/e2e/test_model_comparison.py` pass: 19 passed.

## Beyond the reproduction

- **An order that is not well formed.** An opened file can hold anything, and `card_order.py:19` and `:37` ignore an
  order that is not a dict or a list that is not one. The new code runs earlier, when the file is opened, so it must
  ignore them too: otherwise a file that opens today would be refused. The trial has these guards. Six such values, in a
  file of both, opened with and without the fix: `[]`, `None`, `"x"`, and a list given as `"x"`, `[1, None]` or `None`.
  The reproduction has no such case. The plan adds a test or drops it.
- **The order in the copy's next drag, and in the copy's own file.** Run in the probe only. With the fix, a drag in
  `server-list` leaves the other five in order, and the duplicate's file shows 6 of 6, opened alone or with the source's.
- **A real drag, then a duplicate, in a browser.** With the fix, the only one run is in `test_edge_list_redraw.py`,
  which does not check the duplicate's first order. For the user: drag a few cards, duplicate, compare.

## Interaction with the plan under review

`plan.md` was read at `00dc8ea3`. Since `2dc9702f`, `#links-follow-moved-cards` redraws the journeys at every creation,
edit or deletion of a group. `#edge-lists-keep-their-elements` and its browser test are unchanged. Everything below was
run on copies of `2dc9702f`.

- **No source file is shared, and no order is needed.** Neither piece has a site in `workspace_base.py`,
  `card_order.py` or `modeling_object_web.py`. The test file here is new, so it edits no approved test.
- **One page is shared**, in two places: `workspace.html:30` here, `:109` in `#edge-lists-keep-their-elements`. Every
  lot also edits the changelog.
- **`tests/e2e/test_edge_list_redraw.py` does not depend on this bug.** Each copy of the tree was run unmasked, at
  least twice:

  | Copy | Result |
  |---|---|
  | `2dc9702f` | fails on six observations |
  | with this fix alone | fails on **the same six**: the full list of differences, read in one run of each, is identical; XFAIL as declared |
  | with the plan's inner swap alone | passes, 2 of 2 |
  | with both | passes, 2 of 2 |

  It drags again in the duplicate and only then reads the order to compare, so its first order does not matter.
- **What the fix changes for that bug's diagnostic:** its step 7 says a fresh duplicate "also finds 0" saved ids, which
  is why it puts no `expect` there. With this fix a fresh duplicate finds them. Nothing breaks, and no site is there.
- **A second copy of the prefix, for now:** the evidence call at `model_builder/adapters/views/views.py:237` writes
  `sys-…-` itself. It is no product rule, and goes when that piece is built.
- **`#links-follow-moved-cards`:** its views reproduction still gives XFAIL with this fix. Its browser test makes no
  duplicate and was not run. Its new region draws the journeys in their saved order, which this fix corrects in a copy.
- **The two causes are separate.** That bug saves another model's ids. This one keeps the source's ids in a copy.

## Risks and side effects

- Only ids that start with the source's prefix are translated. The others stay as they are and are still ignored: ids
  of deleted cards, or another model's ids that the edge-list bug saved. An order it overwrote does not come back.
- An id of a deleted card that has the source's prefix is translated too, and still ignored.
- A prefix such as `sys-a-` also opens the ids of a system named `a-b`. Such an id would be another model's, already
  stale, and would stay so unless the copy has a card of that exact id.
- **Copies already made are not restored.** Their saved ids stay those of a source they no longer know.

## Flags

- **The saved shape does not change with this fix**, so there is no migration. It would change with ids that do not
  hold the system id, and no handler can do that upgrade today (see "Fix approach").
- **Dependency direction** (constitution §1.1): the copy, in `adapters/`, would import the prefix from `domain/`, which
  is allowed. The reverse is not.
- **No change in the library.** `assign_fresh_system_id` is right, and the settings belong to the interface.
- **Another cause, not diagnosed:** opening the same example again in the same slot brings back the order last saved
  there. Run in the probe, with and without this fix, on the `ecommerce` example with every list reversed. As read, the
  example holds no settings, so the repository takes the session's recovery copy, kept for the same slot and system id
  (`model_builder/adapters/repositories/session_system_repository.py:144`). Only the card order was run; as read, the
  other settings would come back too. Whether this is wanted is not established.
- **Also read, not run:** a saved id holds the class name, so a library upgrade that renames a class would lose its
  cards' place. The library's upgrades since 22 were searched, not read in full: no renamed class was found.
- The bug of the journey renames was not looked at. Nothing found here points to a shared cause.
- No paid call, and no check that needs a device.

## Decisions

- 2026-12-01, the user: the bug joins this batch, and **the order is saved as object ids, with no conversion of the
  orders already saved**. Very few people use the application, and the simpler code is worth the loss. This replaces the
  translation named under "Fix approach", and what it says of the copy, the prefix and `workspace.html`. The orders
  already saved are lost once, in files and in sessions, existing copies included. No shipped example holds one.
- What it takes, as built in a scratch copy: `data-id` on the six templates whose roots a list holds, no `dataIdAttr`
  option, and a merge by object id. The copy of the settings does not change. The reproduction, the card order's
  existing browser test (a drag in a duplicate, a switch, a reload, a download and its upload) and the other
  reproductions of this round passed. A file with the old ids opened in the natural order. The next order saved, posted
  with the Django client, held no old id. Not run: the wider browser tests.
- The reproduction was changed for it. It posted the cards' HTML ids, which a drag would no longer save: it now posts a
  card's `data-id`, or its id when it has none. It still fails today on the same four values.
- Existing tests this makes false: the eight cases of `test_card_order_views.py` whose fake cards have no
  `efootprint_id`, and one assertion of `js_tests/model_builder_main.test.js`.
- **After the edge lists' fix.** A copy has its source's object ids, so an order saved with the other model's cards
  would be taken for its own.
- **The malformed orders** of "Beyond the reproduction" are a bug of their own:
  [malformed-card-order-breaks-the-page.md](malformed-card-order-breaks-the-page.md).
