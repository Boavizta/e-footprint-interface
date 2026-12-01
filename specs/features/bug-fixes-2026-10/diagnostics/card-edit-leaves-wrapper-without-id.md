# A drag after an edit loses the place of the cards the edit redrew: each is left in an element with no id

- **Status:** CONFIRMED
- **Confidence:** high. Reproduced in Chromium through the real page and views, on a copy of `2dc9702f`, with an
  in-memory database of the test's own. The reproduction passes with the fix in a scratch copy.
- **Reported:** "the renaming a journey bug", noted by the diagnostician of another bug without a diagnosis: "Today,
  renaming a journey leaves a wrapper with no id as the list's item, and card order is saved by that id."
  Both facts hold, and a user loses an order. The bug is wider than a rename and than journeys (below).

**What a user loses.** The rename alone loses nothing, and a reload without a drag restores the order. The next drag, in
**any** of the six lists, overwrites the saved place of every card redrawn since the last load. Nothing shows until a
reload: each of those cards then comes after the cards still ranked, in natural order among themselves. If the user
dragged the redrawn card itself, that move is undone. No modeling data is affected. The old order is gone from the
saved model: the fix does not bring it back, the user drags again.

Each sequence, run in a browser on journeys A, B, C, with C dragged first and saved ("C, A, B") unless said otherwise.
`gen` is a value Sortable makes up, such as `131y`:

| Sequence | Saved for the journeys | After a reload |
|---|---|---|
| Drag, no rename (control) | C, A, B | C, A, B |
| Rename, no drag (no order saved yet) | nothing | A, B, C: nothing lost |
| Rename C, no drag since | C, A, B, unchanged | C, A, B: nothing lost |
| Rename C, then drag a **server** | gen, A, B | A, B, C: C lost its place; the servers kept theirs |
| Rename A, then drag A above C | gen, C, B | C, B, A: the user's move is undone |
| From C, B, A: rename C, then drag A above B | gen, A, B | A, B, C, where the screen showed C, A, B |
| Both journeys redrawn by their step's rename, then a server drag (reproduction) | gen, gen | natural order: the whole list is lost |

Two models, the second imported, not duplicated: rename in model 1, switch, drag in model 0, reload. Neither lost an
order. A rename then a server drag in model 1 lost that journey's place in model 1 alone. With the fix nothing is lost.

## Root cause

The response wraps each redrawn card in a `<div>` with no id, and htmx swaps that `<div>` in as the list's item. Sortable
saves a made-up value for it, which the server accepts, then ignores when it orders the cards. The values are those of
the reproduction's run, printed from an instrumented scratch copy. The JavaScript steps are context: no site there.

1. `model_builder/adapters/presenters/htmx_presenter.py:286`: **the cause.** The swap attribute is on a wrapper with no
   id. Seen: 15 cards redrawn this way in 14 responses: one card of each list, twice ("Second group" for its device's
   storage), both journeys for their step, then "First journey renamed". Expected: the attribute on each card's own root, with its id. A
   watch on the redrawn cards' names is context, with no `expect`: they do not change.
2. Context: htmx 2.0.6 (`theme/static/scripts/external_librairies/htmx.min.js:1`, the function that triggers
   `htmx:oobBeforeSwap`) inserts the element that carries the attribute when the swap is `outerHTML`, so the wrapper.
   For another style it inserts its children. Seen: an item with no id and the card one level down. The target is the
   card, so the next edit swaps inside the wrapper and adds another: 3 levels after 3 edits. Expected: the card itself.
3. Context: `dataIdAttr: "id"` (`theme/static/scripts/model_builder_main.js:114`) and `toArray()`
   (`theme/static/scripts/model_builder_main.js:96`). Sortable 1.15.3 reads the attribute of each direct child. When it
   is missing, it returns a checksum of the tag, class, `src`, `href` and text, in base 36
   (`theme/static/scripts/external_librairies/Sortable.min.js:2`). It saves all six lists at each drag.
4. `model_builder/adapters/views/views.py:240`: the view checks only that the ids are strings, then overwrites the whole
   saved order. Ids that do not start with `sys-`: 0 in every save of the two control sequences and in the first six
   of the other three. At the last drag of those three: 1 in each of the six lists, then 2 for the journeys, then 1 for
   the journeys. Expected: 0 each time. This line does not change: an evidence call. `views.py:232` already holds an
   evidence call of `#edge-lists-keep-their-elements`, whose `cards_of_another_model` would also count a made-up value.
5. `model_builder/adapters/card_order.py:29`: after the reload, the saved ids found among the list's cards are **1 of
   2** in five lists and **2 of 3** for the servers, then **0 of 2** and **1 of 2** for the journeys. Expected: all. The
   cards not found go last. This line does not change. Any page that merges an older order could also find fewer.

## Reproduction

- `tests/e2e/test_card_order_after_edit.py` › `a drag after an edit saves the place of every card, those the edit redrew
  included` — `bug-fixes-2026-10#redrawn-cards-keep-their-id`, browser, served by the test's own process; fails on the
  copy of `e-footprint-interface-worktree@2dc9702f`. Left is seen, right is expected:

  ```text
  an edit in each list, then a drag:           ['pattern: First, Second', 'journey: First, Second',
                                                'API: First, Second', 'server: Third, First, Second',
                                                'group: First, Second', 'device: First, Second'] != []
  an edit of the journeys' step, then a drag:  ['journey: First, Second'] != []
  a journey renamed, then dragged:             ['journey: Second, First'] != []
  ```

  Two controls pass today: the same drag with no edit, and the same edits with no drag.

Stability: XFAIL in 3 runs of 3 as declared. Two unmasked runs of this final version both failed; the failure above is
the second's, and the first's message was not read. About 10.5 s a run, with or without the fix. With the fix it passed
6 unmasked runs of 6, and fails as XPASS(strict) as declared. `flake8` (E501 at 120) is clean. The database was in
memory (`file:memorydb_default?mode=memory`), and no `db.sqlite3` was made. It duplicates no model, and no response in
it redraws the edge lists.

Two earlier drafts were wrong, and the fixture's docstring keeps what they taught:

- The groups failed even with no edit: a group with no member loads last, so the natural order was already the other
  one, and the drag reversed it. The control caught it. Each group now holds a device.
- "A journey renamed, then dragged" passed today, by chance. Both journeys held every step, so one's rename redrew both,
  and the natural order was the expected one. A probe showed both ids gone. Each journey now has a step of its own.

## Which responses, for which lists

`_render_top_parent_cards` has three callers: `htmx_presenter.py:113` (created under a parent), `:241` (edited, which
includes the link and unlink views) and `:332` (deleted from its parents' lists). When the response redraws the whole
canvas, none of them runs. 33 responses were read with the Django client. The browser's reach is given per list:

| List | Responses that wrap a card of the list |
|---|---|
| Usage patterns | Its edit (browser); a journey linked to it (client) |
| Journeys | Its edit; the rename of a step (browser). A job renamed, created, linked, unlinked or deleted, a step created (client) |
| External APIs | Its edit (browser) |
| Servers | Its edit: a rename (browser), a value (client) |
| Edge groups | **Not** its own edit, which redraws the edge lists. The rename (browser) or deletion (client) of a component of a device it holds |
| Edge devices | The edit of a device of no group (browser). A component of it renamed, created or deleted (client) |

- **An edit that is not a rename does the same**: read in the response of a server's new value, not run in the browser.
- **Cards nobody edited are redrawn too.** An edit also redraws each card of the same type whose count of linkable
  objects is 0 **now**, not only one that just changed (`htmx_presenter.py:269`). In the probe's model, renaming one
  journey's step wrapped all three journeys. So a journey that was not edited can lose its place.
- Not wrapped (client): a service created (its card is added to its server), a journey deleted, an edge list redraw, a
  server's storage renamed, a count edited. A service's rename wraps the service's card inside its server: the server
  keeps its id, so no place is lost. Nothing was looked for in that nested wrapper beyond the service still being there.
- Read, not run: an API edit that repairs jobs also redraws their journeys, and edge usage patterns and journeys use
  the same templates. The deletion of a step shared by several journeys was not run: the one tried redrew the canvas.

## Other effects of the wrapper

Same probe on today's code and on the fix:

- **Deletion after an edit**: the card goes and an empty wrapper stays in the list. The next drag saves a made-up value
  for it (`1nf`), which harms nothing: the other cards keep their order, and a reload removes it. None stays with the fix.
- **No difference seen** in what was run: the position, size, border, radius, margin and classes of the cards after 7
  renames in five lists (today's code against a reload; not the groups), the leader lines (9, same ends as after a
  reload), an unfolded server staying unfolded, no highlight or htmx class left, no console message. The pulse itself
  was only waited out. Today's extra levels are not visible.

## Fix approach

**Where the attribute is set, and its quotes, were changed by the user: see "Decisions".** What follows is the first
proposal.

- `#redrawn-cards-keep-their-id` — A redrawn card replaces the old one with no wrapper: the out-of-band swap is on the
  card's own root, in single quotes.

It is one piece: one cause, in one renderer, and the same change turns every failing observation.

Options, each run in its own scratch copy. **All four turn the reproduction green**, so it does not choose between them:

| Option | After 3 edits | After a deletion | Unfolded server after its rename |
|---|---|---|---|
| **The attribute on the card's root, single quotes** (named) | the card | nothing left | stays unfolded |
| The same, double quotes | the card | nothing left | **folds** |
| A listener on `htmx:oobBeforeSwap` removes the wrapper | the card | nothing left | stays unfolded |
| Sortable's ids read from the card inside the item | **3 levels** | **an empty item** | stays unfolded |

- **Named.** Tried at the one place, by adding the attribute next to the card's own id in the rendered HTML. It relies
  on each card's first element carrying that id, as read in the templates.
- **The same, set by the templates**: read, not run. It takes the roots of seven templates. A server's template
  includes its services', and an include passes its context on: a plain flag would also mark the services, which
  htmx would then swap out of band on their own. The flag would have to be compared with the card's id.
- **Double quotes**: refused. `restoreAccordionStateInFragment` runs only on a response that contains `hx-swap-oob='`
  (`model_builder_main.js:355`), so a card loses its open or folded state. It can be hidden by another single-quoted
  region in the same response, such as the results.
- **The listener**: refused. Global JavaScript to undo what the server sends, with a guess at what a wrapper is. As
  read, the guess also matches the membership sections.
- **Sortable's ids read elsewhere**: refused. It saves the right ids, and the wrappers still pile up.
- **Another swap style** (read, not run): htmx 2.0.6 has none that replaces an element with the children of the one
  sent. An unknown style falls back to the default, `innerHTML`, which would put the card inside the old one. Inserting
  then deleting puts two elements under one id.

**What the browser has bound to the elements replaced.** The fix, the double quotes and the listener replace the same
card as today, and not the list: as read, its Sortable and `data-canvas-id` stay. The Sortable was also seen kept. As
read, what is on the card is redone for all: htmx and hyperscript at the swap, Bootstrap's collapse when used, and the
fold listeners and leader lines by `resetLeaderLines`. As read, the grab cursor's listener is lost today and still is
with the fix. Reading Sortable's ids elsewhere changes no swap.

## Places that change

- `model_builder/adapters/presenters/htmx_presenter.py:286`: the attribute moves to the card's root and the wrapper
  goes (lines 286 to 288), `#redrawn-cards-keep-their-id`. A comment says why the quotes are single.
- `tests/unit_tests/adapters/presenters/test_htmx_presenter.py:106`: the fake renderer returns `"card"`, with no root
  that can carry the attribute, so line 113 is false. It should return a root with the card's id,
  `#redrawn-cards-keep-their-id`. It is one test,
  `test_normal_edit_refreshes_every_affected_owner_and_mirror_once_without_canvas_overlap`, with three cases. As read,
  setting the attribute in the templates makes it false too.

In scratch copies of `2dc9702f`, `tests/unit_tests/adapters` and `tests/integration` were run with static files served
without a manifest, by a plugin outside the copies. Without that, 76 tests fail on the clean copy, which could hide
some. The clean copy gives 4 failures (749 passed) and the fix 7 (746 passed): the same 4, and those three cases. The 4
are one test of the library version and three of the shipped examples; their cause was not looked into. No other
folder, no jest and no whole suite was run.

**The approval holds none of the tests made false.** It does not name that file, so no approved test needs a `Changed:`.
It does hold `_name_on_canvas_after`, a helper of `#services-have-cards`' reproduction, which reads the target from
`hx-swap-oob='…:#id'`. Its test passes with the fix. As read, a bare `true` or `outerHTML`, with no `:#id`, would break
that helper, and then need a `Changed:`. So keep the `:#id`.

## Beyond the reproduction

- **The accordion state**: the reproduction passes with double quotes, which lose it. A browser test that unfolds a
  server, renames it and finds it unfolded would hold the quotes. Run as a probe only.
- Three edits then one item with no extra level, and a deletion after an edit then no empty item: probes only.
- Two models, the second imported: a probe only.
- `tests/e2e/test_card_order_persistence.py` and the other browser tests of edits with the fix: not run, as they need a
  server started apart.
- Not run: a step shared by several journeys and deleted, an API edit that repairs jobs, edge usage patterns and
  journeys, a redraw while the results are shown, and an edit that is not a rename, in the browser.

## How old it is

As read in the git history; no older version was run.

- **The wrapper** is older than the saved order. The edit code used such elements to aim a swap at another card from
  its first version (`926de92d`, 2024-12-17). `442d4a90` (V0.8.7, 2025-06-09) began to replace a top-level card from
  one, when it stopped updating cards piece by piece. `8fb3029c` (2025-11-13) changed it to the mirrored cards, and
  `5bd3397b` (V1.3.4, 2026-04-24) back to the top-level cards. No commit states why there is a wrapper. As read, it
  names the target without touching the templates, which had a flag for the attribute on their roots in 2024.
- **The loss** came with `4263708c` (2026-08-31, listed under V1.10.1 in `CHANGELOG.md`), which saves the order by
  `id`. Before it a drag was not saved, so there was no order to lose.

## Interaction with the plan under review

Read in `plan.md` at `00dc8ea3`, which redraws the journeys at every creation, edit or deletion of a group. The copies
are of `2dc9702f`. Between the two, nothing changes in `model_builder/adapters` or in `theme`.

- **`#links-follow-moved-cards` refuses "an outer swap a journey, whose wrapper has no id". With this fix that reason is
  no longer true**, as the swap would leave the card with its id. The order of delivery decides when: until the fix
  lands, it is true. The leader-line diagnostic gives the same reason alone for this refusal (its line 159).
- The plan's other reason, "The inner swap keeps the list's Sortable and id", stays true. But an outer swap a card does
  not replace the list either, so this reason does not separate the two. Once the fix is in, **the plan states no other
  reason against an outer swap a journey**. Whether the choice stands is the user's decision. The inner swap
  stays correct with the fix, as read: it depends neither on a wrapper nor on there being none. The two together were
  not run. As read, until this fix lands it also removes the journeys' wrappers at each group change, so this bug is
  hidden for a time, not fixed.
- **`#edge-lists-keep-their-elements` is concerned, with another cause.** The edit of a group, or of a device in one,
  redraws the edge lists. The edit of a device of no group, or the rename or deletion of a component, uses this swap.
  Two failures on the same lists, and neither fix covers the other. As read, a redraw of the edge lists also removes
  the wrappers in them, today and with that piece.
- **No product file is shared** by the fix and the two pieces: theirs are `oob_regions.py` and, for the links,
  `edge_device_group_web.py`. The fix is in `htmx_presenter.py`. The evidence here would join `views.py`, which holds
  one of theirs. **No order is needed for the code.** Only the plan's refusal depends on it.
- **The plan's three reproductions still fail with this fix alone**, XFAIL as declared. Unmasked, the failing
  observations compared are the same with and without it: 6 items for `test_edge_list_redraw.py`, 1 for
  `test_leader_lines_after_deletion.py` (the same six changes not drawn) and 1 for `test_views_moved_card_links.py`.
  The comparison used the `2dc9702f` version of that last file. The `00dc8ea3` version was also run with the fix, as
  declared only: XFAIL.

## Risks and side effects

- A card template whose first element does not carry the card's id would get no attribute. htmx would then treat its
  card as ordinary content, which a form with `hx-swap="none"` drops: the edit would show nothing. None is like that
  today, as read.
- Orders already overwritten stay so. The made-up values left in a saved model, or in an exported file, are ignored and
  go at the next drag made with the fix. No migration is needed.
- Also ignoring unknown ids in the view would not restore a place: the id would still be missing.

## Flags

- No invariant of the constitution, library change, migration, saved shape or paid call is touched. The saved order
  keeps its form: only wrong values stop being written.
- **A folded journey opens when it is renamed: another bug, not diagnosed.** Its content shows again while its button
  still says folded (`aria-expanded="false"`). It does so on today's code, with the fix, with the listener and with
  Sortable's ids read elsewhere, so it is not the wrapper. With double quotes it opens too, its button now saying open. The
  likely cause, read and not tested: `journey_card.html:31` lacks the `collapse` class the other cards have, so
  removing `show` does not hide the content.
- **More cards are redrawn than needed** (`htmx_presenter.py:269`, above). This widens the bug today, and the fix makes
  it harmless to the order. Redrawing fewer cards would be another change.
- The panel's two membership sections use the same wrapper (`oob_regions.py:54` and `oob_regions.py:65`). Neither is in
  a list that is saved. Read only, with no effect looked for.
- **The card order of a duplicated model** is diagnosed elsewhere, and its diagnostic was not read. This bug needs no
  second model, and its cause is in the response of an edit. Both can show in `card_order.py:29`, which ignores ids it
  does not know. That is where an order is lost, not a shared cause shown here.

## Decisions

- 2026-12-01, the user: the bug joins this batch, in a lot of its own, before `#links-follow-moved-cards`.
- 2026-12-01, the user: the attribute is set by the templates, not added to the rendered HTML. The condition compares
  the root's id with the swapped card's, since a plain flag would reach the cards nested in it. This replaces the option
  named under "Fix approach". Seven templates have such a root. In the trial, `service_card.html` was first left out,
  and a service's rename no longer updated its card. `test_renaming_a_service_updates_its_card` failed. A planned test
  covers the seven.
- 2026-12-01, the user: `model_builder_main.js` looks for the swap attribute whichever quotes follow it, and a browser
  test holds the folded state. This replaces the single quotes. In a scratch copy with double quotes, the reproduction
  passed and an unfolded server was still unfolded after its rename. Two more tests expect single quotes, in three
  cases: `test_recurrent_need_deletion_rerenders_its_edge_usage_journey_card` and
  `test_direct_storage_save_respects_canvas_placement`.
- 2026-12-01, the user: `#links-follow-moved-cards` replaces each edge journey's card with this swap, not the content of
  the whole list. Both its reproductions passed that way in a scratch copy with this fix. The whole list was not run
  with it.
- 2026-12-01, the user: the folded journey that opens when it is renamed is diagnosed, and joins the batch:
  [folded-journey-opens-when-redrawn.md](folded-journey-opens-when-redrawn.md).
