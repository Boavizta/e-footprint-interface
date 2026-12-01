# bug-fixes-2026-10 — gates (for the user, after the run)

Two runs of the ported plan. The first, 2026-11-23: the lot `calculated-attribute-panel` (Tasks 9
and 10 of the earlier form). The second, 2026-11-30: the four lots approved at `11fe3180`, in the
order of the delivery. Under each heading the first run's lines come first, as it left them. Runs
of the earlier form (`tasks.md`, `plan.html`) keep no gates here.

## Standing calls

The first run:

- **No user-held gate was sorted for the lot.** Its reason and its three pieces name no check on
  a device, no evidence to read and no operation after the run.
- **The supervisor ran on `claude-fable-5-2`**, not on the model `implementer-hard` pins
  (`claude-fable-5-1[1m]`).
- **No global review was run.** The delivery has one lot, which its reviewer read at FULL depth,
  and the plan gains the rest of run B in a second approval: the leads below wait for the review
  of that whole.
- **No `plan-review-guide` was written.** It is the close-out of the earlier form.
- **The acceptance of Tasks 9 and 10 on the shipped examples was not run**: the crawl of every
  hourly-chart link and the sweep for duplicate ids, which `tasks.md` holds and the ported plan
  does not.

The second run:

- **Each lot's reason names a look for the user, and each is a validation**: the lot ships fully
  tested, and the look is an item of the checklist below. None is an evidence gate, and none an
  operation after the run.
- **The supervisor ran on `claude-fable-5-2`**; `implementer-hard` pins `claude-fable-5-2[1m]`, the
  same model with the long context.
- **Deferred, found by the reviewer of `recurrent-constant-editor` in code the lot did not touch**:
  a storage component need reads "bit_stored each hour" in its constant editor, where an edge
  process's storage reads "GB_stored each hour". The unit map of
  `recurrent_edge_component_need_web.py` turns `bit_ram` into `GB_ram` and leaves `bit_stored`. The
  unit was `bit_stored` before the lot too. It is yours to send to a round of this batch or to the
  backlog.
- **Not fixed, and asked on the delivery page** (`plan.md` § `#deleted-member-redraws-lists`): after
  a redraw of the edge lists, their cards cannot be dragged until a reload. The reviewer of the
  last lot ran it in a browser, on a database of its own: a drag reorders and saves on a fresh
  load; after an ungrouped device is deleted, after a group is renamed and after one is created,
  the list holds no sortable and a drag saves nothing. The last two were so before this run. The
  run of the code before the lot was not made. The global review read a second consequence in the
  code and did not run it: the redrawn lists lose `data-canvas-id`, so after a switch of model two
  lists stand under one id, and an added device or the next redraw lands in the hidden one.
- **Deferred, from the global review: the refusal's sentence is built from two places.** Its
  label comes from the first holder of the object, its names from the class's hook. A device that
  a device need and a server need both hold reads "referenced by Device need, Server need … these
  recurrent edge device needs", one label for two types; the plural is naive ("these recurrent
  edge processs"). Both are older than the batch, and a grouped device now reaches them. Hooks
  that carry the blocking objects, named under their type as the dialog's lists are, would end
  both: a change of copy, yours to send to a round.
- **Four lines of `test_views_deletion.py` are still over 120 characters**: three of the
  `cascades_system_data` fixture and one `@titled` line. No gate runs a linter.

## Checklist

The first run: nothing.

The second run. Each is the look its lot's reason names; a look that fails reopens its lot.

1. **The unit box of a recurrent constant editor** (`plan.md` § `#recurrent-unit-each-hour`). On a
   model with an edge device, open the form that adds a recurrent edge process and look at the
   storage needed, in its constant mode. Look for: one box, "GB_stored each hour" on one line, the
   unit neither cut nor scrolling inside the box. The unit's width is its count of characters, set
   when the form is drawn: look in the browsers you support, and at a component need once its
   component is chosen, since a script changes the unit there.
   Verdict: ok
2. **A renamed service's card** (`plan.md` § `#services-have-cards`). Rename a service installed
   on a server, once for a service a job uses and once for one nothing uses, and save. Look for:
   the service's card under its server shows the new name at once, with no reload.
   Verdict: ok
3. **The delete confirmations** (`plan.md` § `#confirmation-tells-the-deletion`). Open the delete
   dialog of an edge device group that has members, of a usage journey with steps and jobs, and
   of a server with a service, then confirm each. Look for: under the question, one list of the
   cards that also go and one of the direct children kept, an item a type, the names in
   alphabetical order; a group's members under the kept ones, a server's services under the
   deleted ones and its storage in neither; and after confirming, the canvas as the dialog said.
   Read the wording too: the question names the class as the code does ("this UsageJourneyStep ?")
   and the kept list's heading as the interface does ("this usage journey step").
   Verdict: ok
4. **A group member's deletion** (`plan.md` § `#deleted-member-redraws-lists`,
   § `#group-membership-never-blocks`). With the browser's console open, delete a sensor that a
   group holds, then a subgroup that has members, then a device that a need uses. Look for: the
   first two are confirmed and their cards go, the subgroup's members staying; the third is
   refused, and its message names the need and no group; the console stays clean.
   Verdict: ok and console stays clean.

## Post-run operations

Nothing.

## Evidence

Nothing.

## Watch in normal use

The first run:

- **Opening an edge computer's panel** (one with a CPU, a RAM and a storage), calculated
  attributes unfolded: the storage's three empty per-usage-pattern entries read "no value", with a
  formula button and no chart button; each formula button of the CPU, the RAM and the storage
  opens the explanation in its own row, and still does on a second click.
- **A fragment that fails** in the calculated attributes, the delete confirmation, the Sources
  table, the Sankey settings and cards or the help drawer: the exception modal opens, and the
  panel behind it is left as it was.

## Parked

Nothing.

## Leads for the global review

The global review ran over both runs on 2026-11-30. A lead it settled is struck, with the commit or
the reason; one that says what later work stands on is now a note of its piece in `plan.md`. Two
stay open.

From the reviewer of `calculated-attribute-panel` (the first run):

- ~~The dict's include by class is interim; Task 14's dispatch must cover it.~~ A note of
  `#dict-entry-own-template`.
- ~~Seven fragment views are undecorated, and no test holds that every fragment route is decorated
  or exempt; Task 15's invariants could.~~ The two notes of `#fragment-views-show-modal`.
- ~~The explanation ids come from the explainable's web id, with no system prefix; Task 12 changes
  the object's alone.~~ A note of `#explanation-ids-per-item`.
- ~~`render_exception_modal_if_error` has no `functools.wraps`.~~ Nothing done: it would change
  nothing alone, the library's `time_it` under it having none either. It belongs with the
  decorated-or-exempt test.
- ~~The EcoLogits explanation view and its template places are reached by the EcoLogits browser
  tests only.~~ Dropped: those two tests hold them, and an edge model holds no such attribute.
- ~~Added by the lot: the test helper `_answer(response)`.~~ Read: no later lot uses or repeats it.

From the reviewer of `recurrent-constant-editor`:

- ~~The weekly-pattern editor still shows the bare unit.~~ Read with the constant editor: it sets
  values on hour ranges beside "Repeats every week", as the plan says.
- ~~The unit box is now a wrapper.~~ Read: every reader of the input reads its value.
- ~~The changelog line names no issue.~~ Dropped: the plan asks for none.

From the reviewer of `service-cards`:

- ~~The canvas check holds its first rule for one class, where the dialog's lot refuses a guard in
  the same check.~~ Decided at the lot: the branch stays, one class and one template exception.
- ~~`has_canvas_card` and `mirrored_cards` repeat one climb.~~ No drift: the three overrides'
  removal feeds both alike, and `rendering.html` names the repetition as debt.
- ~~No test of the canvas check itself holds that a service has a card.~~ Two tests hold it at the
  view: the rename's, and the dialog's for a server ("gone: Streaming, Video disk").
- **Open.** The docstring of `has_canvas_card` ("a canvas root or a nested child of a rendered
  parent") fits a service loosely (`model_builder/adapters/canvas.py`).
- ~~In the planned deletion test, the last assertion cannot fail once the one before it passed.~~
  Dropped: redundant and harmless.

From the reviewer of `deletion-dialog`:

- ~~`has_canvas_card` rebuilds the canvas roots at each call, and the dialog calls it once an
  object.~~ Measured: 0.02 to 0.04 ms a call, 2 ms for the whole confirmation. Nothing to cache.
- ~~The trial runs `delete_side_effects()` on the copy and nobody reads it.~~ One region appended
  to a list on the copy.
- ~~The kept list is not filtered by `has_canvas_card`.~~ Safe: the one class that draws no nested
  children gives none.
- ~~"this {type}" lowercases the class's label; the plural of the "can't delete" modal; the raw
  class name in the question.~~ Deferred with the refusal's sentence, under "Standing calls".
- ~~Added by the lot: `_names_by_type`, `also_deleted`, `kept_children`.~~ Read.

From the reviewer of `group-member-deletion`:

- ~~One fact, two mechanisms: should the comment at the flag name the hook?~~ `8cbc4e09`.
- ~~The refusal's label and its names come from two places.~~ Pinned by `45aae5af`, and deferred
  under "Standing calls".
- ~~Deleting an ungrouped device now renders both edge lists.~~ The plan chose it.
- **Open, and the reviewer's.** The edge lists' redraw and what it breaks: the point to confirm of
  `plan.md` § `#deleted-member-redraws-lists`. If it is fixed, three tests assert the literal
  `outerHTML` swap (`test_views_dict_mutation.py`, `test_views_edition.py`, the redraw test of
  `test_views_deletion.py`), and no test drags after a redraw.
- ~~The `deletions` line of the dialog's test is 150 characters.~~ `07cc4803`; the four lines left
  are under "Standing calls".
- ~~A grouped appliance is in neither test of the lot.~~ Dropped: it takes the other devices' path.
- ~~Added by the lot: `EdgeGroupMemberMixin.can_delete` and `delete_side_effects`.~~ Read.

## End-of-run gate

The second run. Green on `bffeaa62`, 2026-11-30, each suite once, with no retry:

- `poetry run pytest --ignore=tests/e2e`: 1415 passed, 7 xfailed.
- `npm run build:js:dev`, then `npm run jest`: 306 passed, 24 suites.
- `poetry run pytest tests/e2e -n 4 --base-url http://localhost:8001`, on a local server on port
  8001, since an unrelated server held 8000: 175 passed, 2 skipped, 1 xfailed.

The journeys (`tests/e2e/journeys`), which a parallel run skips, were not run apart.

The first run. Green on `767be804`, 2026-11-23, with no retry:

- `poetry run pytest --ignore=tests/e2e`: 1283 passed, 4 xfailed.
- `npm run jest`: 306 passed, 24 suites.
- `poetry run pytest tests/e2e -n 4`, on a local server: 175 passed, 2 skipped, 1 xfailed.

## Spend

The second run:

```
Usage snapshot: 437 requests · USD API-equivalent (tokens only) · rates 2026-09-30
Known subtotal: 28.4318; unpriced: 0; unattributed: 0
Known tokens: input 928; cached 53,974,867; write 1,443,643; output 356,440
Coverage: 0 source errors; 14 registered intervals missing measurements. Standard mode assumed for 0 requests.
  gate: 0.0111 (follow-up 0.0000); 8 requests; claude-haiku-5-5; effort medium
  global-review: 8.0546 (follow-up 1.6005); 66 requests; claude-fable-5-2; effort high
  implementer: 3.0627 (follow-up 0.0000); 123 requests; claude-haiku-5-5, claude-opus-5-5; effort high, medium
  reviewer: 8.6127 (follow-up 2.4079); 169 requests; claude-opus-5-5; effort high
  supervisor: 8.6907 (follow-up 0.0000); 71 requests; claude-fable-5-2; effort high
Unassigned-to-task overhead: 28.4318. No inference about completed-task quality or subscription limits.
```

`report --owner e-footprint-interface --feature bug-fixes-2026-10 --run round-2`, taken before the
close-out: the supervisor's 71 requests are those collected by then.

The first run:

```
Usage snapshot: 171 requests · USD API-equivalent (tokens only) · rates 2026-09-30
Known subtotal: 5.8060; unpriced: 0; unattributed: 0
Known tokens: input 356; cached 20,014,507; write 431,707; output 117,554
Coverage: 0 source errors; 14 registered intervals missing measurements. Standard mode assumed for 0 requests.
  gate: 0.0069 (follow-up 0.0000); 2 requests; claude-haiku-5-5; effort medium
  implementer: 0.0051 (follow-up 0.0000); 1 requests; claude-haiku-5-5; effort high
  implementer-easy: 0.5682 (follow-up 0.0000); 74 requests; claude-haiku-5-5; effort high
  light: 0.0037 (follow-up 0.0000); 5 requests; claude-haiku-5-5; effort medium
  reviewer: 3.1099 (follow-up 1.0261); 69 requests; claude-opus-5-5; effort high
  supervisor: 2.1121 (follow-up 0.0000); 20 requests; claude-fable-5-2; effort high
Unassigned-to-task overhead: 5.8060. No inference about completed-task quality or subscription limits.
```

A snapshot taken before the close-out, revalued once `claude-fable-5-2` joined the rate card: the
supervisor's 20 requests are those collected by then, not the whole session.
