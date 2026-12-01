# After a redraw of the edge lists their cards cannot be dragged, and two models mix: the redraw replaces the list elements

- **Status:** CONFIRMED
- **Confidence:** high. Reproduced in Chromium through the real page and views, on `45738890`, with an in-memory
  database of the test's own. The reproduction passes with the fix in a scratch copy of the tree.
- **Reported:** "after a redraw of the edge lists, their cards cannot be dragged until a reload", run by a reviewer; and,
  read by the global review, "the redrawn lists lose `data-canvas-id`, so after a switch of model two lists stand under
  one id, and an added device or the next redraw lands in the hidden one" (`gates.md`, "Standing calls", second run).
  The drag and the lost attribute hold. Where things land is only partly right (claims 1 and 2).

The claims of the earlier session, each run in a browser unless said otherwise:

1. **Confirmed.** After the redraw the list has no Sortable and no `data-canvas-id`. After a switch two lists share the
   id, whichever model was redrawn. The next redraw lands in **both** canvases, not in the hidden one alone. With
   `innerHTML` none of this happens.
2. **Confirmed.** Model 0 redrawn, then a switch to 1: the added device goes to model 0's hidden list. Model 1 redrawn,
   then a switch to 0: it goes to the list shown, as it should.
3. **Confirmed.** A server dragged in model 1 saves model 0's edge ids as model 1's order. After a reload, model 1's edge
   devices are in their natural order. With `innerHTML` the order is kept.
4. **Confirmed.** A saved order outlives a redraw with either swap. It was seen on the page, so through the views.
5. **Confirmed as a condition, with no duplicate found.** 14 responses were read with the Django client, before and
   after the fix. Of these, 12 carry the edge lists, and none of the 12 holds anything outside its out-of-band elements:
   - a group created at the root, and one created in a group; a device and an appliance created in a group; a
     component created on a grouped device;
   - a group edited; a membership linked, recounted and unlinked; a grouped device, a loose device and a group deleted.

   The other two carry no edge list. The first device created in a group changes a constraint, so the canvas region
   covers the lists: nothing is outside the out-of-band elements either. A device of no group has its card there, as
   it should. An edit of a grouped device and a response with `recomputation` were not run. As read, the edit form has
   `hx-swap="none"` (`edit_generic_form.html:7`) and the results are out of band (`htmx_presenter.py:75`).

## Root cause

The region replaces each list's element with one that has neither the Sortable nor `data-canvas-id`, and nothing puts
them back. The values are those of the reproduction's run. Those of steps 2, 6 and 7
were printed from a scratch copy that ran it. Step 5's come from a scratch browser probe of the same sequence.

1. `model_builder/domain/entities/web_core/hardware/edge/edge_group_member_mixin.py:41`: a deletion emits the region,
   which is right. Group creations and edits, and changes to grouped devices and components, emit it too.
2. `model_builder/adapters/presenters/oob_regions.py:28` (groups) and
   `model_builder/adapters/presenters/oob_regions.py:30` (devices): **the cause.** Seen: `outerHTML`, in the five
   redraws of the run (model 0 four times, then model 1). Expected: `innerHTML`. No Python value shows what the swap
   breaks, so a watch on the model's slot here is context, with no `expect`.
3. Context, JavaScript: htmx 2.0.6 swaps **every** match of the selector (`htmx.min.js:1`, the function that triggers
   `htmx:oobBeforeSwap`). With `outerHTML` it inserts the response's element. Otherwise it uses only its contents.
4. Context, JavaScript: `initSortableObjectCards` binds the lists at `theme/static/scripts/model_builder_main.js:135`.
   Only a canvas redraw asks for it again (`model_builder/adapters/presenters/htmx_presenter.py:63`), so the new list
   has no Sortable. Both drags made after a redraw with no re-binding since send no save: step 6 is not reached.
5. Context, JavaScript: on a switch, `rekeyCanvas` renames only elements with `data-canvas-id`
   (`theme/static/scripts/model_comparison.js:46`), so the redrawn list keeps its id in the hidden canvas. Sortable
   then binds the first match (`theme/static/scripts/model_builder_main.js:130`). Seen after model 0's redraw and a
   switch to 1: `0 hidden sortable`, `1 shown sortable`, two lists with the id. The second one's Sortable is the old
   one. Expected: one list with the id, shown, with a Sortable.
6. `model_builder/adapters/views/views.py:231`: the order is saved for the active model. At the third save, slot 1,
   **0 of 2** group ids and **0 of 3** device ids are model 1's, so 5 ids are another model's. Expected: 0 ids of
   another model at each save, as at the first two. An id is a model's own when it starts with `sys-<its system id>-`.
   This line does not change, so it is an evidence call. Expect 3 saves today and 5 with the fix, one a drag.
7. `model_builder/adapters/card_order.py:29`: after the reload, model 1 has 3 saved device ids and finds **0** of them
   among its 4 devices, so all 4 are in natural order. Expected: 4 saved, 4 found. Do not put an `expect` here: the
   fresh duplicate also finds 0, for another reason (see "Flags").

## Reproduction

- `tests/e2e/test_edge_list_redraw.py` › `after a redraw of the edge lists their cards are still dragged and saved, each
  model's in its own canvas` — `bug-fixes-2026-10#edge-lists-keep-their-elements`, browser, served by the test's own
  process; fails on `e-footprint-interface-worktree@45738890`:

  ```text
  then a drag and a reload:     'not saved: Kiosk, Camera, Gateway, Spare B' != 'saved: Gateway, Kiosk, Camera, Spare B'
  then a drag:                  'not saved: Rack, Shelf' != 'saved: Shelf, Rack'
  second model's device order:  'server drag saved, lost' != 'server drag saved, kept'
  device added to the second:   ['model 0'] != ['model 1']
  then a redraw there:          ['model 0', 'model 1'] != ['model 1']
  first model's devices:        'Camera, Kiosk, Spare B, Added' != 'Gateway, Camera'
  ```

  Left is seen, right is expected. Two observations pass today and guard the fix: the order after a deletion, and
  `Rack, Shelf` after a creation, which would list a card twice if it were drawn twice.

Stability: XFAIL in 3 runs of 3 as declared. In three unmasked runs the full diff was identical; pytest shuffles only its
list of differing items. A run takes 15 s today, 10 of them waiting for two saves that never come, and 5 s with the fix.

With `innerHTML` at the two lines, in the scratch copy, the final test passed 10 runs of 10 unmasked. As declared it
fails as XPASS(strict), so the fix cannot land without `@titled`. It also passed once with the wrapper classes removed.
`flake8` (E501 at 120) is clean. No server test replaces this one: it would assert only the swap string.

It holds the browser coverage agreed with the user:

- A drag, a deletion, a second drag and a reload: held, for devices.
- A group created: held. Its card appears once, and a drag in the groups' list is saved. No drag of a device is tried
  between the creation and the next full load.
- A redraw, a switch, an added device and another redraw: held for devices, with model 0 redrawn first. It reads the
  added device in both canvases and all of model 0's devices, not model 0's groups.
- Claim 3's sequence, after a reload: held for devices.

## Fix approach

- `#edge-lists-keep-their-elements` — A redraw of the edge lists replaces what the two lists hold and keeps the lists
  themselves. The comment and the architecture page say that htmx swaps every match.

It is one piece: one cause, and the same two lines turn every failing observation. The two texts give the wrong reason
this cause hid behind. They have nothing to run, and are lines of this piece. `rekeyCanvas` does not change.

Refused:

- Running `initModelBuilderMain` after each redraw: `data-canvas-id` stays lost, so the models still mix.
- Adding `data-canvas-id` to the `outerHTML` replacement: the drag stays broken.

## Places that change

- `model_builder/adapters/presenters/oob_regions.py:28` and `model_builder/adapters/presenters/oob_regions.py:30`:
  `innerHTML`, `#edge-lists-keep-their-elements`. The wrapper's classes are then unused, so `classes` (line 16) can go.
- `model_builder/adapters/presenters/oob_regions.py:60`: the comment, `#edge-lists-keep-their-elements`. "First match"
  is false. A redraw stays in the active model because its target id exists only once, as `model-canva-{slot}` does.
- `specs/architecture/workspace.html:109`: the same correction, `#edge-lists-keep-their-elements`. The edge lists rely
  on only the active canvas having the canonical ids, so a redraw must keep the elements that carry `data-canvas-id`.
- Three existing tests assert the literal `outerHTML` and become false, `#edge-lists-keep-their-elements`:
  - `tests/unit_tests/adapters/views/test_views_dict_mutation.py:94` (and line 95),
    `test_device_can_be_linked_updated_and_unlinked`;
  - `tests/unit_tests/adapters/views/test_views_edition.py:382` (and line 383),
    `test_edit_group_refreshes_root_groups_and_ungrouped_devices_lists`;
  - `tests/unit_tests/adapters/views/test_views_deletion.py:310`,
    `test_deleting_a_group_member_redraws_the_edge_lists`, which the approval holds (see "Flags").

  In scratch copies, `tests/unit_tests/adapters` and two integration files (`test_constraint_change_rerendering.py`,
  `test_edge_device_groups.py`) pass unfixed (551 passed, 2 xfailed). With the swap changed, only these three fail. No
  whole suite was run.
- `specs/testing.md:186` and `specs/testing.md:192`: they name the AI module and the journeys as what runs on its own
  server, and the rest on the ordinary one. This test makes a second module, `#edge-lists-keep-their-elements`.

## Beyond the reproduction

- Model 1 redrawn first, then a switch to 0. Run only as a scratch browser probe: today the next redraw lands in both
  canvases, and with the fix only in model 0's.
- The responses of claim 5. Run only as a scratch probe. A test could hold that a response with the edge lists has
  nothing outside its out-of-band elements, since the creation forms append what is left to a list that now stays.
- A drag after a group is edited, a membership changes or a component is added to a grouped device. Same renderer, not
  run here in a browser.
- `tests/e2e/objects/test_edge_device_groups.py` and `tests/e2e/test_card_order_persistence.py` with the fix: not run,
  as they need a server started apart. They belong to the lot's browser tests.

## Risks and side effects

- With `outerHTML`, what a response left outside its out-of-band elements went into a detached list. With `innerHTML` it
  would show. A new path that emits this region from a creation form must set `replaces_primary_render`, as the device
  and group hooks do.
- Open accordions: `restoreAccordionStateInFragment` looks for `hx-swap-oob='` in the response, which the fix keeps. Read,
  not run.
- Leader lines: no run here looked at them, and none empties a list. Nothing here says how either behaves with the swap.

## Flags

- **An approved reproduction is edited.** `test_views_deletion.py:310` is in the body of the reproduction of the built
  piece `#deleted-member-redraws-lists`, whose lines the approval holds (`plan.approved.json`, hash `612b99149b76`). Its
  edit takes a `Changed:` in that piece's section: `→ test "deleting a group member redraws the edge lists, and removes
  no card the canvas does not hold"; commit <hash>`. Its helpers `_id_by_name` and `rack_system_data` need no edit. The
  approval does not hold the other two tests, but it holds helpers of `test_views_edition.py` (`_setup_session`,
  `_create_object_in_session`, `_model_web` and others): edit only the two assertions there.
- **The tools do not run this reproduction.** It is under `tests/e2e/`, so it needs a browser run before the plan page is
  rendered. That run needs no server started apart, though the last sentence of `specs/testing.md`
  § "Bug-batch reproductions" says one is needed. `.agents/repository.md` § "Diagnosis" says the test's own process.
- **Running it with the other browser tests.** In a scratch copy, one process ran it before and after a test that uses
  pytest-playwright's page. It ran to its usual failure both times; the other test could not reach a server, as
  intended. It was not run under `-n 4`.
- **Orders already overwritten are not recovered.** A saved order that claim 3 replaced is gone. The saved shape does not
  change, so there is no migration.
- **The other bug on this surface**, the leader lines after a deletion: this fix edits no script. Nothing run here shows
  an order between the two. A fix of the lines that changes the region's response would share `oob_regions.py`, and
  `workspace.html:109` speaks of leader lines in the same paragraph. The plan settles both.
- **Found on the way, not part of this bug:** a duplicated model does not show the saved card order. Run in a scratch
  probe: model 0 reads `Kiosk, Camera, Gateway…` and its duplicate `Camera, Gateway, Kiosk…`. In the reproduction's run,
  the duplicate finds none of its saved ids. As read, the cause is the new system id, which changes the ids' prefix
  (`model_builder/adapters/repositories/workspace_base.py:105`). It has no diagnostic. The reproduction does not depend
  on it.
- No invariant of the constitution, order across repositories, paid call or check on a device.

## Decisions

- 2026-12-01: what the redraw breaks is fixed as a bug of its own (`plan.md`, `#deleted-member-redraws-lists`, answered
  "Yes, as proposed").
- Before this diagnosis, as its brief reports: the user agreed to swap `innerHTML` and leave `rekeyCanvas` as it is. The
  evidence supports it. No fork is open.
