# Lines lost after an edge deletion: the cards that link to a moved card keep its old id

- **Status:** CONFIRMED, in narrower cases than the report's words. The user met the group's change
  (§ Decisions).
- **Confidence:** high for each case below, which is shown by browser runs with a control. That the
  piece below is what the user saw rests on their answer: the report has no steps.
- **Reported:** by the user, 2026-12-01, with no steps, browser or hypothesis: "after edge device
  deletion, leaderlines are not rebuilt". The rebuild itself did run in every deletion traced.
  - **A device's deletion, one model: not reproduced.** Every line is back about 100 ms after the
    response, and none moves when the rebuild is then forced. See § What was run.
  - **A device's deletion, two models, after a switch: the lines to edge devices are lost.** The
    edge lists were redrawn in the other model first. This is a regression of the lot
    `group-member-deletion`. **It has no piece here**: the inner swap of the lists fixes it alone.
  - **A group's change that moves a linked device: that device's line is lost until a reload.**
    The changes are a deletion (group or subgroup), an unlink, a link, a creation and an edit. The
    cause is older than the lot, which made one more path reach it: a grouped subgroup's deletion
    was refused before. **This is the piece below.**

## Root cause

A card's id holds its place, and a need names the card it links to by that id. A group's change
moves the device's card and redraws the edge lists alone, so the need's card keeps an id that no
element has any more. The rebuild finds no end for the line and draws none.

The chain, for the deletion of "Rack", which holds the used computer "Racked" (model of the server
reproduction, names in place of the ids, `sys-` for `sys-<system id>-`). The values of steps 1 to 4
were printed by a scratch test that wraps `links_to` and the region renderer and reads the
response's ids; no product file was edited for it.

1. `model_builder/domain/entities/web_abstract_modeling_classes/modeling_object_web.py:367`: when
   the canvas is first drawn, the link of "Racked need" is
   `|EdgeComputer-Racked_in_sys-EdgeDeviceGroup-Rack`. This is right.
2. `model_builder/domain/entities/web_core/hardware/edge/edge_group_member_mixin.py:41`: the
   deletion's regions are `results_buttons`, `edge_device_lists`. For a group, expected: also a
   region that redraws the cards that link to its members. From the code, a creation
   (`model_builder/domain/entities/web_core/hardware/edge/edge_device_group_web.py:44`) and an edit,
   a link or an unlink (`model_builder/domain/entities/web_core/hardware/edge/edge_device_group_web.py:51`)
   ask for the edge lists and no journey either. Their regions were not printed; the server
   reproduction shows their stale links.
3. `model_builder/adapters/presenters/oob_regions.py:22`: the ungrouped list is sent with the card
   `sys-EdgeComputer-Racked`, its new id. This is right.
4. `model_builder/domain/entities/web_abstract_modeling_classes/modeling_object_web.py:367`: in the
   POST, `links_to` is read for no need (0 calls). Expected: `|sys-EdgeComputer-Racked`, which is
   what the next load of the page reads.
5. `model_builder/templates/model_builder/object_cards/resource_need_card.html:5`: not rendered in
   the POST, by step 4, so the page keeps the `data-link-to` of step 1. Expected: rendered with the
   new link. `model_builder/templates/model_builder/object_cards/recurrent_edge_component_need_card.html:5`
   is the same for a component's need: "Sensor storage need" is stale after the deletion of "Rack"
   and of "Shelf".

Context, in JavaScript, which has no site. The rebuild's calls were traced; the last two lines are
read from the code, and agree with the lines drawn:

- `theme/static/scripts/leaderline_utils.js:304`: the rebuild runs 100 ms after the response. In a
  traced deletion of a group with a linked member, it drew 4 lines where a reload draws 5.
- `theme/static/scripts/leaderline_utils.js:156`: the lookup by the old id finds no element.
- `theme/static/scripts/leaderline_utils.js:157`: so the target is null, and the line is left out.
  A forced rebuild or a scroll did not bring it back; a reload did.

**The working case.** `model_builder/adapters/presenters/htmx_presenter.py:298` puts
`resetLeaderLines` in `HX-Trigger`, on every deletion. The browser removes all lines before the
swap, and the timer at `leaderline_utils.js:304` draws them again from the whole document. The
timer depends on no settled element. The handler of `htmx:afterSettle` only moves existing lines:
in the traced deletion it ran with none. A response that redraws the whole canvas also draws the
lines at settle, through `initModelBuilderMain`. A device's deletion moves no other card, so the
links stay true.

**The case after a switch of model**, for the order of the fixes only:
`model_builder/adapters/presenters/oob_regions.py:30` sends the list without `data-canvas-id`, so
the switch does not re-key it (`theme/static/scripts/model_comparison.js:46`). Two elements then
bear the id `edge-devices-list` (counted: 2; 1 in the code before the lot and with the inner swap,
for device deletions). The next redraw reaches both. After the switch back, the parked model's list
held cards of the other model only. That the line is lost because the lookup finds the hidden
duplicate first is read from the code.

## What was run

Scratch copies made by `git archive`, with the worktree's bundles copied in, and scratch tests
served by `live_server`. The test database was in memory, as printed in the first browser runs;
it was checked in the worktree too, after its runs. "Before the lot" is `8f3bdd73`, the parent of
`cf8053f3`, the lot's first product commit. `10e726d8` itself changes one test file.

| What is done | Before the lot | `45738890` | Inner swap alone |
|---|---|---|---|
| Delete an ungrouped device, one model | back | back | back |
| Delete a grouped device | refused | back | back |
| Delete the last ungrouped device: no edge line left | not run | back | back |
| Delete the last ungrouped device: the line to a grouped device stays | not run | back | back |
| Delete the last device of the model (a canvas redraw) | not run | back | back |
| Delete a device in one model, switch, delete one in the other | back | **lost**, and still after a switch back | back |
| The same with two deletions of an unlinked group | **lost** | **lost** | back |
| Delete a group that holds a linked device | **lost** | **lost** | **lost** |
| Delete a subgroup that holds a linked device | refused | **lost** | **lost** |
| Unlink a linked device; create or edit a group to hold one | **lost** | **lost** | **lost** |
| Link a linked device from its panel | link stale in the response; no browser run | **lost** | **lost** |
| Delete a group with no linked device; rename a group or a member; create a group with no member | back | back | back |
| Create an ungrouped device | back | back | back |

- "Back" and "lost" are about the lines to edge devices. The scratch runs compare the drawn boxes
  with a forced rebuild, or the lines' ends with a reload, not both in every row. The last-device
  rows compare with a forced rebuild alone. The browser reproduction reads the drawn paths.
- Two rows group cases not all run on each copy: with the inner swap, a lone group's deletion was
  run only between two models. "Refused" was read as no confirm button in the browser.
- **Not run:** creating a device inside a group. A scratch case named for it filled in no group, so
  it covers an ungrouped device alone. Editing one was run, as the member's rename.
- **The one-model deletion in other conditions**, Chromium, at `45738890`, each compared with a
  forced rebuild: a 2 s response, deletions in a row, a click during the dialog's opening, results
  open, cards unfolded, the canvas scrolled, also to its end, a device just created, cards renamed first,
  an arrival from the home page, a return from Simplified inputs and from Compare, and a refused
  deletion first. On the shipped IoT example, the lines' ends were also compared with a reload.
  WebKit: the slow response,
  deletions in a row, results open, cards unfolded and a 200 px scroll, then the deletions of the
  last ungrouped device, of a grouped device and of a subgroup.
- **Not covered:** Firefox does not launch here (Playwright: "Could not find profile folder"; a
  second attempt, on both installed builds, hung and was ended by its timeout). An 800x600 window
  was tried and failed in the test's import step, before any deletion. No headed browser was used.

## Reproduction

Both fail on `e-footprint-interface-worktree@45738890`. The chain crosses a process: one
reproduction a process, and the seam is the link that a need's card bears. Each has the two device
deletions as controls, which do not fail.

- `tests/unit_tests/adapters/views/test_views_moved_card_links.py` › `bug-fixes-2026-10#links-follow-moved-cards: a change of a group that moves a linked card sends the cards that link to it their new links`
  — `#links-follow-moved-cards`, unit (views), which the tools run; fails with:
  `{'needs left with their old link': {'delete rack': ['Racked need', 'Sensor storage need'], 'delete shelf': ['Sensor storage need'], 'unlink': ['Racked need'], 'link': ['Loose need'], ...}} != {'needs left with their old link': {}}`
  (pytest cuts the rest: "create group" and "edit group" were not read in that output). It compares
  what the page is left with to the page loaded next, so a fix in the browser's lookup could pass
  it too. The list of changes that move a linked card is as expected.
- `tests/e2e/test_leader_lines_after_deletion.py` › `bug-fixes-2026-10#links-follow-moved-cards: a change of a group that moves a device's card keeps the line to the device drawn`
  — `#links-follow-moved-cards`, browser, on its own `live_server`, which the tools leave out; fails
  with: `{'not drawn after': ['delete rack', 'delete shelf', 'unlink', 'link', 'create group', 'edit group']} != {'not drawn after': []}`.
  The line is drawn before each change and after each reload. The test waits for the response's
  toast, then for a line to be drawn again, then up to 2 s for the one it looks at.

Run in the worktree: once with `--runxfail` (2 failed, as above), then three times as declared
(2 xfailed each). flake8 E501 is clean on both files.

None for the case after a switch of model: the inner swap alone fixes it, so a reproduction of it
cannot be this bug's piece. None for the one-model deletion of a device, which does not fail.

## Fix approach

**The region was changed by the user to each edge journey's card: see the last of the "Decisions".** What follows is
the first proposal.

- `#links-follow-moved-cards` — a group's creation, edit or deletion also redraws the cards of the
  usage journeys' list, inside its element. Those cards hold the needs, and so the links. A device's
  deletion moves no card and sends nothing more.

**Checked in a scratch copy, not in the working tree.** The trial adds a region that sends the
ordered journey cards as an `innerHTML` swap of `#uj-list`. The three hooks of the group class ask
for it, and the whole canvas's region contains it. Both reproductions pass with it, run with
`--runxfail`, without the inner swap of the edge lists and with it. After one group deletion in the
browser, the list still had its Sortable, its `data-canvas-id` and its cards' ids, and the lines
followed when a journey was folded or unfolded.

Refused:

- **The inner swap of the edge lists alone.** Both reproductions fail with it, on the same
  differences as without it: the need's card is in another list.
- **An outer swap of each journey's card**, as an edit sends. Its wrapper stays in the list: after a
  journey's rename, the list's item had no id, and the cards' order is saved by that id. A group's
  change would do this to every journey it redraws.
- **The whole canvas at each group change.** It should end the stale links too (not run), but it
  redraws all six lists for links that only the journeys hold.
- **Links that do not depend on the place**, resolved in the browser. Every linked card, the script
  and its tests would change, for the same result.
- **The journeys at every redraw of the edge lists.** A device's deletion or rename moves no card.

## Places that change

- `model_builder/adapters/presenters/oob_regions.py` — the renderer of the new region, its entry
  in the registry (`:99`), and its place inside the canvas's region (`:112`),
  `#links-follow-moved-cards`
- `model_builder/domain/entities/web_core/hardware/edge/edge_device_group_web.py` — the creation
  (`:44`) and edit (`:51`) hooks ask for the region, and a new deletion hook does,
  `#links-follow-moved-cards`

**Existing tests the fix makes false: none found.** With the trial, `tests/unit_tests/adapters`,
`tests/unit_tests/domain`, `test_constraint_change_rerendering.py` and
`test_edge_modeling_toggle_oob.py` give one failure, this bug's server reproduction, which now
passes where a strict failure is expected. They ran with the static files' storage replaced, since
a scratch copy has no manifest. No other existing suite, and no existing browser test, was run.

With the inner swap added, three more tests fail, all on the literal `outerHTML` swap. They are the
other fix's to settle:

- `test_deleting_a_group_member_redraws_the_edge_lists` (`test_views_deletion.py`), the
  reproduction of the built piece `#deleted-member-redraws-lists`, whose lines the approval holds.
- `test_device_can_be_linked_updated_and_unlinked` (`test_views_dict_mutation.py`).
- `test_edit_group_refreshes_root_groups_and_ungrouped_devices_lists` (`test_views_edition.py`).

## Beyond the reproduction

- The user's own case, once its steps are known, in the browser it was met in. Firefox is the gap.
- After the inner swap lands: a device's deletion in each of two models, with a switch between.
  This file's reproductions do not hold it.
- After this fix: a journey dragged after a group's change, and its order after a reload. The
  Sortable and the ids were read; no drag was made.

## Risks and side effects

- The response to a group's change grows by every usage journey's card, web ones included. The
  size was not measured.
- **An inline count edit of a group also goes through the edit hook**
  (`edge_device_group_web.py:51`; `refresh_cards=False` does not drop its regions). It would redraw the journeys too, though
  it moves no card, and could replace a journey's count field while it is being edited. The plan
  should say whether that edit is left out. Not run.
- The redrawn journey cards lose the listener of their grabbing cursor (read after the trial's
  redraw: none on the two cards). The list keeps its Sortable.
- The open state of the journeys' cards should be kept by the existing handler, which reads
  responses with single-quoted swaps (`theme/static/scripts/model_builder_main.js`). Not checked
  for this region.

## Flags

- **Order:** none is required by the reproductions. This fix passes its own with or without the
  inner swap, and the inner swap passes neither of them. If the user's case is the one after a
  switch, the inner swap is what fixes it. With both, the two-model runs keep their lines. This fix
  alone was not run between two models, and it leaves the edge lists' swap as it is.
- **Shared file:** `model_builder/adapters/presenters/oob_regions.py`, in different functions. The
  test files are apart. One lot, or two in sequence, avoids a conflict.
- **HTMX planning check** (`.agents/repository.md` § "Planning checks"): the new swap keeps the
  list's element, and with it the Sortable and `data-canvas-id`; the cards' own listeners go.
- **Architecture page:** `specs/architecture/workspace.html:109` names the regions that target
  canonical ids, and would miss the new one. It also says HTMX takes the first match by id. The
  two-model run contradicts that: the parked list got the other model's cards, and the bundled
  htmx loops over every match. The second point belongs with the inner swap.
- No library change, migration, saved shape, constitution change or paid call was found.
- **Seen on the way, not diagnosed:** after a switch of model, all lines sat 8 px too high until
  the next rebuild, before the lot as well. They also sat 9 px too high while a refused deletion's
  dialog was open, and were right once it was closed. The wrapper left by a card's edit is under
  § Fix approach. Each is the user's to send to a round or to the backlog.

## Decisions

- 2026-12-01, the user: what they had done when they saw it was to change a group. That is the case
  of the piece above. The browser was not given.
- 2026-12-01, the user: `#links-follow-moved-cards` joins this batch, in a lot of its own. The
  question described a redraw at each creation, edit or deletion of a group.
- 2026-12-01, the user, at planning: every edit of a group redraws the journeys, a rename or a count
  edit included, as in the trial above. Such a redraw could overwrite a journey's count being typed
  while the request runs (typically 0.5 s, the user says): unlikely, and the edge lists' redraw
  already does this to the groups' own counts. Refused: noting the members in `pre_edit` and
  comparing after the edit. It passed both reproductions in a scratch copy, but needs a hook, a
  comparison and one more name in `settable_attributes`.
- 2026-12-01, the user: a group's change replaces **each edge journey's card**, not the content of the whole list. This
  replaces the region of "Fix approach", and its refusal of an outer swap: `#redrawn-cards-keep-their-id`, whose lot
  comes first, removes the wrapper. As read in the library, only edge journeys hold device needs, through their
  functions. The web journeys are left alone, with any count being typed there. Both reproductions passed in a scratch
  copy with the round's other fixes. Not run: a head-to-head with the whole list, and a drag of a journey after a
  group's change.
