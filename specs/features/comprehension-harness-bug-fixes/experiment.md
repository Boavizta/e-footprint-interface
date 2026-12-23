# Bug batches on the comprehension harness — experiment

The comprehension harness plans a feature as pieces written into the code. A bug batch used the
earlier form (`tasks.md`, diagnostics, a hand-written `plan.html`). This experiment ports
`bug-fixes-2026-10` runs B and C to the harness, one bug at a time, to find what the harness needs
to plan and fix bugs well. Since 2026-11-23 the bug skills write pieces too, on the forms settled
so far: what the remaining bugs show corrects them.

It is an experiment on the harness, not a feature of the product: it has no spec, no approval and
no delivery of its own. Each change to the harness is decided on the bug in hand, made small, and
held by the harness's own tests. This file is named `experiment.md` so that the tools, which read a
feature folder's `plan.md`, leave it alone.

## What stays fixed

- `specs/features/bug-fixes-2026-10/plan.html` is the baseline and is not edited. Each ported bug
  is compared with its section there.
- The ported plan lives beside it: `specs/features/bug-fixes-2026-10/plan.md`, the sites in the
  code, and the page generated at `specs/comprehension_harness/plans/bug-fixes-2026-10.html`. The
  piece tags keep the batch's name.
- `diagnostics/*.md` stay as the record of each investigation.
- `tasks.md` is the baseline too, and is not run. A task delivered through the plan is marked
  complete there, and leaves the order of its run.

## The loop

A bug is ported before it is fixed, and bugs are approved and fixed in batches: the approval is a
plan's, not a bug's, so a bug ported after an approval is an edit of an approved plan.

1. Port the bug with the harness as it is, by `bug-fixes-plan`.
2. Compare the generated page with the bug's section of the baseline, and write the gaps below.
3. Add the smallest primitive the comparison asks for, and render again.
4. Once every bug of the batch is ported, its lots are written and the reviewer approves the plan
   with them; the batch is then fixed through the new form, and what the implement stage showed
   is written below.

## Next

The small batch is fixed, reviewed and approved again (2026-11-23): Tasks 9 and 10, three pieces,
one lot. What its run showed is under Findings, and the skills and the harness were changed for
it the same day.

**The second round is built and reviewed** (2026-11-30): four bugs, five pieces, four lots, approved
at `11fe3180`. They are Tasks 7 and 16, ported, and two bugs found on the way, the service card and
the delete confirmation, diagnosed with `bug-fixes`. One run of `feature-implement` that named no lot
built them in the order of `## Delivery`, reopened `gates.md`, and ended with one global review over
both rounds and the end-of-run gate, green. What it showed is under Findings.

**It waits for the reviewer**: four edits and one question on the delivery page, then the approval;
four looks in `gates.md`, and three things found on the way that are theirs to send to a round. The
question is one of them: what a redraw of the edge lists breaks in the browser.

**Then the third round**: Tasks 12 and 2 are ported, a session each, in that order, then approved
and fixed. Task 12 changes the card ids, and one of Task 16's reproductions reads the id of a nested
card: its lot updates that test. The plan is not closed between rounds: it is archived whole, at the
end (Decided so far).

Three things were to be met for the first time, a misfit of any reported and not worked around:

- `bug-fixes-plan` in its new form: run on Task 7, its misfits under Findings. `bug-fixes` was
  run on the two bugs found on the way, its misfits there too;
- an edit that takes back a built place, the `unbuilt` claim: made with Task 7's port;
- an approval made with the tools that hold a reproduction as written and freeze its chain: made
  for the second round (2026-11-30), with five chains, and shown by its fixes: the first real
  pages with a bug's chain under a built piece.

To open the third round, once the second is approved again:

> Port Task 12 of `bug-fixes-2026-10` into its plan, with `bug-fixes-plan`. The plan
> (`specs/features/bug-fixes-2026-10/plan.md`) holds six bugs, approved and fixed. Task 12
> joins it as a `## Bug:` section with its pieces, and its lot joins `## Delivery`. Fix nothing.
>
> This is a session of the experiment
> `specs/features/comprehension-harness-bug-fixes/experiment.md`: read it first. Its loop applies:
> port the bug with the harness as it is, compare the generated page with the bug's section of
> `plan.html`, write the gaps under Findings as Tasks 9, 10, 7 and 16 have theirs, and add a primitive
> only for a gap you name. `tasks.md`, `plan.html` and `diagnostics/` are the baseline the bug is
> ported from: the first two are the earlier form, not edited and not run. The table "Order" says
> what Task 12 probes.
>
> The bug is diagnosed already: `bug-fixes` is not run. A reproduction that is not in
> the stack's form is rewritten to observe, then assert once (`bug-fixes` § "The reproduction").
> Read how each one fails: a run accepts an expected failure whatever it fails on.
>
> The plan is approved: the new bug's section takes a `Changed:`, for itself and its pieces.
>
> End your report with where `bug-fixes-plan`, `spec-plan`, the check, the map or the pages did
> not fit, and work around none of them. Stop before the approval: it is the reviewer's, and
> waits for Task 2.

The session of Task 2 opens the same way, with the task and what it probes changed. Each puts its
pieces in a lot, since the check holds every piece to one. Task 2's session reads the two together,
groups them in one lot if they share a surface, and hands the plan to the reviewer. They are then
fixed as the second round is, in one run.

## Order

| Bug | Why here | State |
|---|---|---|
| Task 9 — empty calculated dict entries | In-process reproduction, the baseline's richest chain of values, four Python links and one template link | Fixed (2026-11-23), in the lot `calculated-attribute-panel` |
| Task 10 — explanation ids per item | Template-only: template sites as the only evidence. Shares Task 9's test file and its cluster of the baseline | Fixed (2026-11-23), in the same lot |
| Task 7 — "each hour" after the unit | Template-only: third use of the template site. First run of `bug-fixes-plan` in its new form, and of an edit that takes a built place back | Fixed (2026-11-30), in the lot `recurrent-constant-editor` |
| Task 16 — group-member confirmation | Pure Python, no reproduction yet: one written from scratch with the new primitives | Fixed (2026-11-30), two pieces, in the lot `group-member-deletion` |
| The service card, found on the way | First run of `bug-fixes` in its new form: a released regression, and a planned test beside the reproduction | Fixed (2026-11-30), in the lot `service-cards` |
| The delete confirmation, found on the way | The same run: a fix widened by the reviewer after its reproduction was written | Fixed (2026-11-30), in the lot `deletion-dialog` |
| Task 12 — system prefix first in card ids | Cause in Python, symptom in a jest test: two evidence tests joined at the piece | To port in the third round |
| Task 2 — membership-section region | Symptom in a browser: an in-process cause test, and a browser reproduction, whose run is to settle then | To port in the third round |
| Run C — Tasks 13, 14, 15 | Refactors: the check that the bug primitives stay optional | |
| A JavaScript stack, then Task 1 | Task 1 is pure JavaScript; it waits for a stack that gives its code sites | |

The order follows what each bug probes and can change after any of them. Task 10 depends on
Task 9; Task 13 follows Task 16.

## Introductory journey after JavaScript support

Once browser journeys can link to JavaScript source steps, extend
[Start modeling from home](../../design/journeys-generated/start-modeling-from-home.html)
from the example picker through the loaded model, the first-run guided tour, and the canvas ready
to explore. Capture a couple of useful tour moments. Link the JavaScript steps that wait for the
picker to close and start the tour once per browser. Keep returning to an existing model as a
separate case.

## The primitives

Built on Task 9, and stated for a reader in `comprehension_harness/workflow-formats.md` § "A bug":

- **A reproduction**: `@reproduces("<feature>#<slug>: <title>")`, a written test a run expects to
  fail. Several per piece. Its story is kept whatever it crossed, with how it failed.
- **Evidence**: `planned.evidence(tag, sentence, watch, expect={…})`, a place the bug shows, which
  marks no change and goes with the fix. `expect` is what the place should see: a literal, or a
  lambda where the right value depends on the crossing.
- **The chain on the page**: under the piece, each reproduction, the places it crossed in run order
  with the values seen, in red against the expected one, then the failure's message.
- **A debug button on each reproduction**, on the route the narratives' button uses.
- **A template site**: `{% narrate %}`, `{% event %}`, `{% planned %}` and `{% evidence %}`, tags of
  `model_builder/templatetags/narrate.py`.
- **A bug**, built on reading Tasks 9 and 10 together: a `## Bug: <what is wrong>` section of
  `plan.md`, and the pieces whose sections stand under it. The page is read a bug at a time.
- **`distinct`**, built on Task 10: on a `planned` or an evidence call, the keys of the watch each
  crossing should see a value of its own for. For a bug no crossing shows alone: one value at
  several. Read from the source; no run and no story holds it.
- **The pages own the reproductions' runs**: the render and the check run them first, whole files,
  and the served pages at each save. A debug run writes no story.

Built on the port of Task 7:

- **A bug that joins an approved plan takes one `Changed:`**, its section's. A new piece under a
  new bug asks nothing of its own, and is still listed as new.
- **A reproduction is one test.** The title reader refuses a parametrized one.

Built on the fix of Tasks 9 and 10, for what the implement stage showed:

- **`unbuilt`**: a claim of a `Changed:` that names a place the plan reads as built and the code
  does not hold. The piece loses the line, the page draws it "taken back" under its edit, and the
  next approval drops it. A kind of its own: a `code` claim never drops a built place.
- **The approval holds a reproduction as written.** The title reader gives a declared test's body
  as a hash, its declaration left out. One edited since the approval, fixed or not, is a line of
  its piece's difference.
- **The chain outlives the fix.** The approval freezes what each reproduction saw and how it
  failed, and the pages draw it under the built piece, beside the test that now passes. A bug
  reads "fixed" once its pieces are built; the reproductions have their own block of a lot's
  tests; evidence that went is no place built.
- **The brief of a built piece** prints each place that became code with its clause as approved,
  and each test written: what a reviewer sets the code against.
- **A place is built when its function gained a line.** The lot check read a place by its file: a
  place skipped beside built ones, or undone by a later commit, read as built. It now reads the
  place's function, from the approval's commit to the code as it stands, what stands directly on
  it counted with it. So the check asks for the `unbuilt` paragraph where nothing was written.
- **What a lot changed at no place of the plan is listed**, in a file the plan names: a function
  that changed and that no place names, or lines above a template's first place. It is shown with
  the piece, on the delivery page and in the brief, and asks nothing: an edit names one only when
  it is a decision. On the first lot it lists the dict's label and the load line that five
  templates lost, and nothing of the Python files. On `ai-bootstrap-edge`, whose lot added 424
  lines to one file of 38 functions, it lists three: the helpers of a place are left out.

Still candidates:

- A home for what the baseline holds and neither a bug nor a piece does: the verdict, the clusters
  by failure mechanism.
- The debug run stopping at the evidence by itself: today it stops at the reader's breakpoints.
- The order of several reproductions of one piece: today the order of their file.
- One clause for a ripple: seen at Task 9 and again at Task 10. The lot check wants a place in each
  file the piece changes, so a ripple cannot be stated at its cause alone. The fix of Task 9 gave
  it a cost: one clause over thirteen views hid the three it did not fit.
- A place built wrongly: code stands there and does not do what the clause says. No tool tells,
  and the `unbuilt` paragraph is then written only when a reviewer sees it. Nor does one tell a
  place built by taking lines off from one that was skipped: its `Changed:` says which.
- How far down a template's place goes. A tag stands above what it changes and nothing bounds
  it: of a template, only what changed above its first place is listed.
- A feature name used again after an archive: a plan reads every commit that names one of its
  feature's pieces, and fails on one whose piece it no longer holds.
- The brief's line for a reproduction: the first of the failure's message, which for a value of
  named observations is pytest's shortened form of both sides.
- What a bug is known by, as its own data: its issue, its diagnostic, its task, perhaps its
  verdict. Today they are links in its paragraph. To settle once the four bugs are ported.

## Decided so far

- A chain that crosses a process is not traced. It is joined at the piece: one evidence test per
  process, the seam's value watched on both sides.
- A browser reproduction runs on the server of the test process (`live_server`), as the journeys
  do, so that its story holds the server's calls.
- No header, middleware or spool file to trace the external development server.
- The JavaScript stack is built after the bug primitives are settled on Python and the template
  site, so that they are designed once.
- A plan of bugs has no tasks stage: the plan stage writes its lots, and one approval holds both.
- A bug that is a value several crossings share is said with `distinct`, not with an `expect` that
  every crossing fails: what is red on the page is the bug, not the reach of the fix.
- The bug skills write pieces (2026-11-23): `bug-fixes` leaves a diagnostic a bug and its
  reproductions in the stack's form, `bug-fixes-plan` the plan as `spec-plan` does with what a
  batch adds, and `feature-implement`, `task-implement` and `task-review` hold no earlier form.
  No batch is left to run it: the rest of this one is ported. The tools of a `plan.html` stay for
  the ones already written.
- A plan leaves nothing to the implementer: a place is written or it is not. The implementer
  reads each place against what the piece's reason leaves as it is, and reports the one it rules
  out.
- What a diagnostic lists beyond its reproduction, as the sweep of the shipped examples, is a
  test, a check for the user named in its lot's reason, or dropped in a clause of the piece's
  reason: the plan says which. Met at Task 7, which has a look for the user and a browser check
  dropped.
- A cause that is only plausible is planned as the piece that produces the reading, the fix a
  piece of a later lot that waits on it. Written into the skills; no bug has met it yet.
- The plan is extended between rounds and archived whole at the end (the reviewer's,
  2026-11-23). Closing it after a round would take the tags off its tests and leave its commits
  naming pieces the next plan does not hold, and its folder holds the baseline.
- An issue is a link in its bug's paragraph (the reviewer's, 2026-11-23): `#150` reads as a
  piece's name, and stays refused.
- No global review of a round: rounds are the experiment's, and a batch is normally approved
  once. The leads of each lot's review wait in the gates file for the review of the whole.

## Findings

One section per ported bug: what the generated page says better than the baseline, what it cannot
say, and what was changed in the harness for it.

### Task 9 — ported with the harness as it is (2026-11-23)

Two pieces, `#dict-entry-own-template` and `#fragment-views-show-modal`: one `@planned` comment
in the dict template, a `planned` call in each of the thirteen fragment views, two reproductions.
The check passes and the page renders beside the old `plan.html` and `tasks.md`.

What the port did that the baseline did not:

- **The reproduction was split in two, one a piece.** A title carries one piece, and one strict
  expected failure across two pieces cannot be flipped by the first piece's commit. Each half fails
  for its own reason. The baseline says the same in prose, as its "discrimination" paragraph.
- **It raised a question the baseline passed over.** The decorator catches every exception, so
  the help drawer's and the row editor's own 404 would become the modal, and three tests expect a
  404. The page lists, under each site, the tests that reach it; the 404 test is among them.
- **It counts what reaches each view.** Four of the thirteen are reached by no test outside the
  browser tier: the two calculus-graph views, the recurrent chart and the EcoLogits explanation.
- **Its places cannot go stale.** The baseline cites `views.py:573`; the view is at 591.

What the generated page cannot say:

1. **No value anywhere.** The baseline's chain has five links with values. Three are no place the
   fix changes (`class_as_snake_str`, the chart preparer's first line, the URL the hourly partial
   renders), and `planned` is for a place that changes: evidence has no call.
2. **A `planned` site's watch is recorded and not drawn.** The one watch written, on the hourly
   chart view, is in the story (`attr_name`, `id_of_key_in_dict`) and nowhere on the plan page.
3. **The root cause is a template line.** It is a comment: no hit, no value. Django's own comment
   is not read either: the site is written as an HTML comment inside a Django one, since a bare
   HTML comment would be sent to the browser. (Quoting that form here stopped the check: the
   scanner read this page's example as a site.)
4. **A reproduction reads as any written test.** "unit · written": nothing says it fails on
   purpose, its state is recorded as `skipped`, its failure is not shown, and the piece has no
   debug button.
5. **A failing test's story stops at its first failed assertion.** The second reproduction
   crosses one of the five views it names, and the first crosses none. A reproduction whose story
   is the evidence has to observe everything and assert once, at its end.
6. **Some wrong values are the response's.** For the decorator piece the fault is a 500 with no
   `HX-Reswap`: it exists after the view returned, in the test alone. Its expected value is the
   assertion's, so the failure's excerpt is where it shows.
7. **One clause thirteen times.** A ripple with no single cause has no place to be stated once.
8. **No home** for the verdict, the cluster by failure mechanism, the dated decisions, the
   acceptance on the shipped examples, the library lines that show the value is empty on purpose,
   and the link to the diagnostic.

### Task 9 — on the four harness changes (2026-11-23)

Gaps 1 to 6 are closed by the primitives above. The two reproductions were rewritten to observe
then assert once, the template's comment became a `planned` tag with an evidence tag in the branch
that draws an empty entry as a series, and the chart preparer holds one evidence call.

What the second port showed:

- **What a place should see can depend on the crossing.** The template's branch is crossed 22 times
  and wrong 3 times, and the right template is the entry's own class: `expect` is computed at each
  crossing. The page shows the three that differ and folds the nineteen that do not.
- **"Should be" is read as a claim about the watched value.** The first version watched the entry's
  class and expected the one class the branch draws well, so the page said an empty entry "should
  be" an hourly series: true of the branch, false of the entry, and the reviewer read it as the
  second. The evidence now watches the template used. This is what made `expect` a lambda.
- **A value that is right can still be evidence.** The preparer receives an empty value, which the
  library means: the call has no `expect`, and reads as a link of the chain.
- **A failure's message is worth designing.** Asserting one dict of named observations gives a
  message a reviewer reads without the test: "a stale delete confirmation: a raw 500".
- **Evidence is a piece's own.** The first reproduction also crosses the chart view and the
  preparer, which are the second piece's: they are not drawn under the first.

What reading the page showed (the reviewer's, 2026-11-23):

- **The chain said things twice.** The piece's own lists repeated the places and the reproduction
  the chain had just drawn. They now hold what the chain does not: the places no reproduction
  crosses, the tests that are no reproduction.
- **The page showed whichever run came last.** A debug run of one test left the file's other
  reproduction as "no run", and its failure in the long form a verbose run words. Hence the two
  rules above.

Left open by Task 9:

- Gap 7, one clause thirteen times, and gap 8, what has no home.
- Reproductions a browser runs: left out of the tools' own run for now, to settle at Task 2.
- Settled by the reviewer: a view's own not-found shows the modal and keeps its 404. The decorator
  gained a site for it, and the reproduction two observations.
- The tag library is written here and held by a test of this project; `e-footprint` takes the
  shared files at its next sync and needs none.

### Task 10 — ported with the harness as it is (2026-11-23)

One piece, `#explanation-ids-per-item`: seven `planned` tags in five templates, a comment on each
of the three browser tests whose selector changes, one reproduction. No evidence tag: every line
the bug shows at is a line the fix changes.

What the port did that the baseline did not:

- **The reproduction says who collides.** The baseline's stops at its first assertion, on two ids
  written three times. Rewritten to observe then assert once, it also names the formula buttons
  that open one row: the CPU's, the RAM's and the storage's.
- **It had to decide what the baseline left optional.** The section button's `aria-controls` is
  "optional" there. A place is written or it is not, and the lot check refuses a file no place
  names: it is written, as a place the reviewer can refuse.
- **It counts what reaches each place.** The EcoLogits override is reached by no test outside the
  browser tier: the two browser tests that carry the piece's comment are all that hold it.
- **Its places cannot go stale**, again: the baseline breaks at `:103` of a test that has moved.

What the generated page cannot say:

1. **The bug is no crossing's own.** The collapse's line is crossed sixteen times and is right at
   each for its item: what is wrong is that three crossings wrote the same id. With `expect` set to
   the web id, each of the two places drew sixteen crossings in red, the three that collide among
   them. Without it, six of the sixteen were listed and nothing was red.
2. **One clause three times**, gap 7 again: a template that overrides a block repeats its parent's
   line, and each file needs its place.
3. **The second usage pattern shows nothing yet.** The dict entries reach these templates once
   Task 9's piece is built: the chain of one piece's reproduction depends on another piece's
   state. The baseline says it in prose, as its "discrimination".
4. **What the browser does with a shared id** (the first match swapped, every match toggled, the
   fetch made once) was observed for the diagnostic and no test holds it. It is a clause of the
   piece's reason.
5. **No home**, gap 8 again: the sweep of the shipped examples as acceptance, the link to the
   diagnostic.
6. **The values hold generated ids**, so the page differs at each render. Nothing approved moves:
   the approval holds what a place says, not what a run saw.

### Task 10 — on the one harness change (2026-11-23)

Gap 1 is closed by `distinct`. The collapse and the button each name the key their crossings
should see their own value for, and the page reads as the baseline's first three links: the
attribute name three times, in red, "should be one for each crossing", then the three owners,
each with the web id it already has; the thirteen other crossings are counted, and folded.

What it showed:

- **The fix's value is context, not an expectation.** The web id is watched beside the shared key
  and expects nothing: it is right today, and unused. This is the baseline's third link.
- **The declaration is the source's.** Which crossings share a value is told from the watches a
  story already holds: the collector, the calls at run time and the story are unchanged.
- **The check holds the diagnosis**, as it does for `expect`: a place that names distinct keys and
  whose reproduction saw a value of its own at each crossing fails.
- **The message and the chain say the same thing twice**, from two sides: the test sees the panel,
  the tags see each item. Neither is dropped: the message is what the fix has to turn, the chain
  is where.

Left open by Task 10:

- Gap 2, with Task 9's gap 7: now a candidate above.
- Whether a plan may leave a place to the implementer.

### Tasks 9 and 10 — read as one plan (the reviewer's, 2026-11-23)

With a second bug the page stopped reading: three pieces in the order of their files, Task 10's
first and Task 9's two after it, with nothing saying which bug a piece fixes. A plan of pieces
had no notion of bug.

- **A bug is a section, and its pieces stand under it.** Membership is the file's order, not a
  list of names: a bug's text can then name another bug's piece in passing, as Task 10's does of
  Task 9's, and a piece is under one bug by construction.
- **It gives a home to what a user met.** The symptom was nowhere: a piece states the change, its
  chain the cause. The link to the diagnostic stands there too, opened from the page.
- **A bug's text is held to what is wrong.** Sixty words, and no cause: the baseline's "root
  cause" and "fix" are the pieces'.
- **It costs the approval nothing new.** A bug is approved as a decision across pieces is: its
  text, under its title.

Still with no home: the verdict, the clusters by failure mechanism, the acceptance on the
shipped examples.

### The delivery of a plan of bugs (the reviewer's, 2026-11-23)

A tasks session was planned between the approval and the fix, as a feature has. The reviewer asked
what it would do.

- **Nothing but one line.** That stage plans the unit tests, grounds the plan in the code and
  cuts it into lots. A bug's reproduction is its test, already written and failing; its diagnosis
  is its grounding, and the chain a run of it. The lots are left, and the bug sections already
  group the pieces.
- **The earlier form had none either.** A diagnosis gave the tasks, and the plan ordered the runs.
- **The tools still need the list.** The lot check, the brief and "this place is built" read
  `## Delivery`, and from an approval that holds it. So the plan stage writes it, and the plan is
  approved once, with it.
- **It settles the question left by the first port**: a reproduction is a unit test written at
  the plan stage because, for a bug, no later stage plans tests.
- **Left for a larger batch**: lots told from the bug sections alone. Two bugs do not say how
  several bugs of one run would be grouped.

### The small batch — fixed through `feature-implement` (2026-11-23)

One lot, `calculated-attribute-panel`, `easy`: three pieces in three commits, a docs commit and a
changelog commit, then three commits of review fixes. The reviewer read it at full depth, for
the shared exception wrapper, and returned eight findings. The suites were green at the end, and
the plan was approved again once two edits and one question were answered.

What held, of the two things the batch was run to test:

- **An evidence call went with nothing written in its place**, and the lot check said nothing.
- **Each reproduction became a written test under its title**, and its lot read as delivered.

What the review found that the forms had let through:

- **The plan contradicted itself.** Three of the thirteen views are no fragment: the two
  calculus-graph views are full pages, and the Sankey card deletion is called by a script. The
  piece's own reason says a full page stays as it is. The baseline had left it to the implementer
  ("check each"); the port froze every view as a place, and nothing sets a place against a reason.
- **The statement claimed more than its places.** "The other undecorated fragment views" read as
  all of them: seven more are undecorated. They are left to the backlog's HTMX-aware server error
  handler, which now names them.
- **A reproduction asserted less than its title**: "reads no value" was in the title alone. The
  review made it assert it, after the fix.
- **A line the fix left dangling**: the dict's label pointed at an input id the piece renamed. It
  was no place of the plan.

Where the skills, the check, the map and the pages did not fit:

1. The three skills spoke of bugs only in their sections for `tasks.md`: the forms of a piece
   that fixes a bug had to be written into each brief.
2. `task-review` asked for the story of the last commit and for deleted tests, which a bug's
   piece has not, and did not ask whether a reproduction's body moved with its declaration.
3. Nothing said what becomes of a template's load line once its last tag is gone.
4. A comment on a browser test, "the selector matches its prefix", was built too loosely first.
5. The gates are sorted from a lot's reason and its pieces: the baseline's acceptance on the
   shipped examples has no home in the plan, so it was not sorted and not run.
6. "When the last lot is reviewed" has no moment in a plan approved in rounds.
7. Nothing said where the changelog entry goes: it was a commit naming three pieces, which a
   review fix edited again.
8. **A built place undone by a review fix is invisible.** The check reads a place as built once
   its call is gone from the source, whatever was written there: a `Changed:` that claimed the
   three views was refused, and stood on the reason's line alone. The delivery page and the next
   approval went on holding them as built.
9. The approval holds a test by its title: the reproduction the review strengthened passed
   unseen.
10. A change on a line no place names, in a file the plan names, passes unseen.
11. The brief of a built lot printed counts: the reviewer read the approved clauses in
    `plan.approved.json`. It counted the evidence that went as places built.
12. A place of a bug's piece that no test reaches was sent to "the narrative tests it should sit
    in".
13. The map's `help` crashed, and a stale story file was counted and not named.
14. **Once a piece is built, the page tells nothing of the bug**: no evidence, no value, no
    failure, and the reproduction listed "written" under "Tests to write". A bug's section has
    no state.

### The small batch — what was changed for it (2026-11-23)

A commit a change, each held by the tools' tests where it is the tools':

| What | For | Commit |
|---|---|---|
| The three skills say how a piece that fixes a bug is built, reviewed and supervised | 1, 2, 3 | `24d2b8ec` |
| The implementer reads each place against what the piece's reason leaves as it is | the plan that contradicted itself | `65b50d23` |
| Each lot adds its part of the changelog entry in its last commit | 7 | `42ce3729` |
| A `Changed:` takes back a place that reads as built, by an `unbuilt` claim | 8 | `5ea53588` |
| The approval holds a reproduction as written | 9 | `2288b18e` |
| The approval freezes each reproduction's chain, and the pages draw it under the built piece | 14, and 11's count | `272a8c4f` |
| The brief prints a built piece as the approval holds it; `help`; the stale story's name | 11, 12, 13 | `79a422fc` |
| `bug-fixes` and `bug-fixes-plan` write pieces, and the earlier form leaves the skills | 1, at its root | `dd1964bf` |

What building them showed:

- **Taking back needs a claim of its own.** The first version let a `code` claim name a built
  place when it named no line of the difference. An old claim of another plan, on a file its
  piece had built three places in, took the three back without a word. `unbuilt` cannot do that.
- **The frozen chain has been seen on no real approval.** This plan was approved before the
  tools froze anything, and an approval file is the approval command's alone: the drawing was
  checked on the plan read in memory. The next approval is the first to freeze, and the fix after
  it the first page to show.
- **The body is held for a reproduction, not for every written test**: a planned change of a
  test like another is announced by a comment on it, and is no edit to explain.
- **A place that is code has no line.** The frozen chain and the brief name it by its file and
  its function: the approval holds no line number, on purpose.

Left open by the small batch:

- 4, 5, 6 and 10 of the list. 5 is decided in the skills and met by no bug yet; 6 is the
  experiment's own, and asks nothing of a batch approved once.
- The three views were still built in this plan's approval: taken back with Task 7's port,
  below.
- Whether a place can be set against its piece's reason by a tool. The implementer now does it.

### Task 7 — ported with the harness as it is (2026-11-23)

One piece, `#recurrent-unit-each-hour`: two `planned` tags in the constant editor's template, one
reproduction, and a lot of its own, `recurrent-constant-editor`. No evidence tag: both lines the
bug shows at are lines the fix changes. No primitive was added.

What the port did that the baseline did not:

- **It reads every editor.** The baseline's reproduction is parametrized over four fields and
  stops at its first assertion: "occurrence", and "likewise" for three. Folded into one test that
  reads every constant editor of the three panels and asserts once, it shows six, the RAM's and
  the workload's among them, and the helper's sentence, which the baseline's run never reached.
- **Its `expect` is computed in the template.** The box should read the unit then "each hour":
  the tag expects the watched unit through Django's `add` filter, and each of the six crossings
  is red against its own. The posted unit is watched beside it and expects nothing: it is right
  and stays, the baseline's "display-only".
- **It decided what the baseline left open**, in the three ways the skills now give, met here
  for the first time. "Widen it if needed" and "one visual box" are a look for the user, named in
  the lot's reason. The browser check the diagnostic had dropped is dropped in a clause of the
  piece's reason. The posts that must pass unchanged are existing tests, and ask nothing.
- **Its places cannot go stale**, again: the baseline breaks at `:138` of a test rewritten since.

What the generated page cannot say:

1. **A place whose fault is its own words has no value.** The helper's sentence is the
   template's text: there is nothing to watch. It shows in the failure's message, and one line
   under the tag.
2. **The baseline's first link is gone**, and is no gap: the registry's default, a right value
   at a place nothing changes. The tag watches the same unit one step later.
3. **A parametrized reproduction is drawn as one**: the crossings of its four cases end to end,
   a panel that two cases read drawn twice, and one case's failure. Hence the fold.
4. **pytest cuts a long item whatever the limits.** The raised limits bound the message, not an
   item: six editors keyed by their web ids were cut in the middle. The test asserts sorted
   lists, and the tags say which editor reads what.
5. **No home**, gap 8 again: the verdict, the four decisions with their date, the
   discrimination. The last was run again on the rewritten test, against a scratch copy of the
   settled template, and is recorded here alone.
6. **The diagnostic describes a test that is no more**: its parameters, its assertion, the line
   of its breakpoint. A port rewrites what `bug-fixes` now writes in the stack's form at once.

Where the skills, the check, the map and the pages did not fit:

1. **`#150` reads as a piece.** "GitHub #150" in the bug's section failed the check: "names
   #150, which is no piece". It is written as a link to the issue, which the page opens.
2. **A bug that joins an approved plan takes two `Changed:` that say one thing**, its section's
   and its piece's: each is new, and the check asks each for its paragraph. The lot it adds is
   listed and asks none. `bug-fixes-plan` says nothing of either.
3. **`bug-fixes-plan` says nothing of a parametrized reproduction**: "one reproduction a piece"
   reads as met.
4. **The plan page says of the new piece that "its card is the first of the pieces".** It is the
   last, under its bug, in the file's order.
5. **The brief prints the first line of the failure**, which for a dict of observations is
   pytest's shortened form of both sides.
6. **The whole check fails on another plan**, `ai-bootstrap-edge`, with three findings: "the
   whole check once before the commit" cannot pass for this plan alone. `map check` does.
7. **No verb of the map leads from a template no narrative crosses**: its one user, the builder
   registry, was found by a search.

### The three views — taken back (2026-11-23)

One `Changed:` in `#fragment-views-show-modal`, with three `unbuilt` claims, each a function's
name. Nothing was changed in the harness for it.

- **The form fits.** The check lists the piece as three places fewer, and passes. The pages draw
  the three "taken back" under the edit and eleven places built on the card; the page's count of
  places built went from 26 to 23. The piece reads "built" and "modified since your approval",
  its bug "fixed", its lot "delivered".
- **Nothing asked for it, and nothing should again.** Before the paragraph the check read the
  plan "as approved", and passed: the plan was approved again after the review's fix, and the
  check reads a place from the approval's commit on. It is the order the tools were built in.
  The first lot was reviewed before the check read a place's function: today that fix fails the
  lot check until the paragraph is written, and no approval is made on a failing plan.

### Task 7 — what was changed for it (2026-11-23)

Three of the misfits, on the reviewer's word. The others stay as they are: an issue is a link,
the helper's place has no value, a template no narrative crosses is searched for.

- **One `Changed:` for a bug that joins.** The check asks a new piece nothing when its bug is
  new too: the bug's paragraph is the one the reviewer answers. Task 7's piece lost its own, and
  the pages went from three items to answer to two. A piece added under an approved bug still
  owes one.
- **A parametrized reproduction is refused** by the title reader, with what to write instead,
  and the skills say that a reproduction reads its cases itself, each observation kept short.
- **The plan page's first block** says, in a plan of bugs, that the cards stand in the order of
  `plan.md`, a bug at a time.

### Task 16 — ported with the harness as it is (2026-11-30)

Two pieces, `#group-membership-never-blocks` and `#deleted-member-redraws-lists`, and a lot of
their own, `group-member-deletion`. One evidence call, one `planned` call with two expected
values, one `planned.remove`, three comments, two reproductions. No primitive was added.

What the port did that the baseline did not:

- **It found a defect behind the bug.** The refusal hid it: a grouped device is deleted from the
  model and its card stays in its group. The response removes the root card's id, which no grouped
  card has, and only a group's deletion redraws the edge lists. The baseline's tests read the
  model after a reload and the confirmation, and neither shows it. It is a piece of its own, first
  in the lot.
- **It fixes the confirmation with the hook that exists.** The baseline edits the generic check;
  a class can already say what blocks it, as a server does. The check is not touched.
- **It is not about custom devices alone**: a grouped computer is refused too, and is in both
  reproductions. A grouped appliance was seen refused in a scratch run only.
- **Its reproductions are independent.** On a scratch copy, the two pieces built make both tests
  pass, and each piece alone its own only. This is recorded here alone, as for Task 7.

What the generated page cannot say:

1. **A hook that is missing has no place that runs.** The evidence stands where the check falls to
   its default; the fix is a comment in another file, listed under the chain.
2. **The browser's error is not seen.** The test sees that the response removes an id the rendered
   canvas does not hold. The console is a look for the user, named in the lot's reason.
3. **No home**, gap 8 again: the verdict, and the dependence on Tasks 8 and 11.

Where the skills, the check, the map and the pages did not fit:

1. **A hook found by its name cannot be a shell.** The check calls `can_delete` wherever a class
   has one: a shell would be reached by the product, and fail. An override of a method that
   exists is the same. Both are comments, which no test crosses; neither the skill nor the
   formats give the case.
2. **A comment names no place, and the formats can be read as if it did.** "A place that becomes
   code names itself" does not leave comments out. With a place in a comment, the render stops on
   the first one, and the map says only that its build failed, then suggests a stale story. A new
   method planned as a comment then has no id for a `built` call to carry.
3. **A reproduction can fail for another reason, and its run accepts it.** The second one first
   failed on a missing static file, before the deletion it is about. It was seen by reading the
   failure. Whether the check would have said something, its place not being crossed, was not
   tried.
4. **The whole check still fails on `ai-bootstrap-edge`**, with the same three findings before and
   after this port.
5. **The port copied a doc edit the baseline listed** (the reviewer's). An architecture page was to
   gain a sentence on the new hook, where nothing it says becomes false: a local rule, which stays
   beside the code. The place was taken off. The one kept, in `rendering.html`, corrects a
   sentence the fix makes false. Nothing asks of a doc's place which of the two it is.

Found on the way, and not planned: **the confirmation of a group says its members go.** "This edge
device group is associated with 6 edge device group. This action will delete them all": the group
is deleted and all six members stay. It is true of a root group today, and the fix of Task 16 makes
it reachable for a subgroup that has members. `present_delete_confirmation` says it of any object
with nested children.

### Two bugs found on the way — diagnosed and planned (2026-11-30)

The first run of `bug-fixes` in its new form: the delete confirmation's false warning, found by
Task 16's port, and the service card, found by a question of the reviewer on the first one's fix. A
diagnostician each, then one piece and one lot each: `#confirmation-tells-the-deletion` and
`#services-have-cards`. No primitive was added.

What the diagnoses gave:

- **They corrected what they were handed.** The service's response should swap the service's own
  card, where the brief said the server's. The canvas check that the dialog's decision relied on also
  says yes for three built-in edge parts with no card.
- **A regression was dated by replay**: the old commits ran in copies, each with the library of its
  date. Task 6 of this batch brought it, and it is released.
- **A tempting fix was refused on a run**: overriding a service's containers passes the
  reproduction and breaks the service's deletion, which no test held. A test is planned.

Where the skills, the check and the pages did not fit:

1. **An answer can undo a finished reproduction.** The first one read the text in place, which every
   fork it listed kept. The reviewer chose a wider fix and a new text, and it was rewritten. "Assert
   only what nobody disputes" holds for the forks the diagnosis sees, and not for a wider fix.
2. **A JSON file holds no tag.** The missing label goes in `class_ui_config.json`, and its place is
   a comment on the test's list of exemptions. Whether the lot check asks for the JSON file is not
   known yet.
3. **The design page's question is asked the other way round.** The workflow proposes the port and
   gives the hand edit as the alternative. The port is much more work than the fix here, so the hand
   edit is the proposal, and the question says what the default is.
4. **The tree was shared with another session**, on `bug-fixes-2026-11`. The whole check and the
   render also ran that batch's reproductions, and the commits of this batch name their files.

### The second round — fixed through `feature-implement` (2026-11-30)

Four lots in one run that named none: `recurrent-constant-editor`, `service-cards`,
`deletion-dialog`, `group-member-deletion`. Five pieces in six commits of the implementers, four
commits of the lot reviewers' fixes, then one global review over both rounds and five commits more.
The lot reviews returned eleven findings, the global one eight. The end-of-run gate was green with
no retry, and nothing was parked. The plan holds four edits and one question to answer. Nothing was
changed in the skills or the harness: what follows was met and left as it is.

What held, of what the round was run to test:

- **A bug's chain shows under its built piece**, on a real approval for the first time, on the
  plan page and the delivery page alike: "The bug, as approved on 2026-11-30", each crossing with
  what it saw in red against what it should, how the reproduction failed, then the places built and
  the test, "passes · was the reproduction". Whoever reads a fixed bug still reads the bug.
- **The chain is the approved reproduction's, not the test's as it stands.** A review fix renamed a
  key of the redraw test: the frozen failure still names the old one. It is right, and nothing on
  the page says it.
- **The approval holds a reproduction as written, and the check asks.** Four review fixes edited
  the body of one. The check listed each as "reproductions +1 −1" and failed where the section had
  no paragraph. The page draws "was" and "now" as two hashes of the body, the commit under them.
- **The lot check asked for a place built by taking a line off, and for the JSON file**, the
  question the port left open. Two lines: "changed, and no place of the plan names it" for the
  file, "planned there, and the piece's commits added no line to the file" for the comment on the
  test's list. One `Changed:` with two `code` claims settled both.
- **A run of one test leaves its file's other reproductions with no story, and the check says so**:
  a line of information names the file to run.
- **A note written for the next lot reached its brief**, twice.
- **"When the last lot is reviewed" had its moment**: one global review, started from five
  reviewers' leads, the first round's among them.

What the reviews found that the forms had let through:

- **A clause that no test holds.** "Names in alphabetical order" is a clause of the dialog's
  template place: the reproduction passed with the sort taken off. A title is what a test holds;
  a clause is held by whoever reads the code.
- **The order of the delivery rested on a case no test had.** The dialog's lot comes "before
  group-member-deletion, which lets a subgroup with members be deleted": neither lot's reproduction
  deleted one. Nor a device two groups hold, whose dialog is the mirrored one since the last lot.
  Three of the four edits of a reproduction are such seams between lots.
- **A place planned in a function and built in one nested in it.** The service's place stood in
  the body of the canvas check; the fix and its `built` call went into the function nested there.
  The reviewer read the place's `expect` as a claim about every object that crosses the line, a
  storage included. The tools read it where the reproduction crosses, for two services, and it was
  right there: no doc said which reading holds.
- **What a diagnostic says beyond the clause is not in the brief.** "Do not add a rule for
  services" is the diagnostic's. The doc place's clause says "no longer how it finds out", and the
  first sentence written added the rule.
- **A lot's reason that names what is not there**: "one template and its copy". There is no copy,
  and nothing sets a lot's reason against its places.
- **What a response does in the browser.** The last lot redraws the edge lists at every device's
  deletion. The redraw replaces the lists' elements: their cards can no longer be dragged until a
  reload, and after a switch of model two lists would share an id. Both are older than the lot,
  and the plan widened them unseen: a script has no site, and no reproduction is a browser's. The
  first was found by a reviewer who followed a swap into a script and then ran it in a browser of
  its own. So was a drawing of the design page, cut to half its dialog: read as HTML it was right.

Where the skills, the check, the map and the pages did not fit:

1. **The frozen failures hold a terminal's colour codes.** The approval's run was coloured:
   `plan.approved.json` holds 384 escape sequences, and the pages draw each failure "as approved"
   with them, under the five pieces of the round. A render's own run has none.
2. **A built place still prints what it "should see".** The brief and the pages print the approved
   `expect` beside a place whose call holds nothing any more. Nothing says it is the approval's,
   and watched by nothing.
3. **A removed function's lines are charged to the one under it.** Four functions listed as
   "changed at no place of the plan" did not change: three wrappers that lost an override, and the
   group's, which lost its side effects. Each cost a reviewer a look at the commit.
4. **A place built in a function nested in its own** reads as built, and the nested function as
   "changed at no place of the plan", with the place's `built` call standing in it.
5. **A comment that announces a new method has no built form.** For the mixin's two methods, a
   `built` call under an id the implementer chose was refused, "names a place the approval does not
   hold"; with none, the check says nothing, before the code or after. The brief prints each as
   built, and again as "changed at no place of the plan". Task 16's port had seen it coming.
6. **A commit that names two pieces charges what it changed to the first.** The last lot's
   changelog line rode in the second piece's commit, under both `Piece:` lines: the second piece's
   hook is listed under the first.
7. **One `Changed:` answers for every later difference of its section.** The dialog's section held
   the paragraph of the JSON file when its reproduction was edited, and the lot check passed: a
   section with one paragraph needs no claim. In a section with none, the same difference failed.
   Whether the whole check says more of it was not tried.
8. **A reproduction's fixture is outside what the approval holds.** Two fixtures changed under
   tests whose hash did not: the redraw test now deletes a shelf that holds a member, and reads as
   approved to the letter.
9. **`map reach` stops once a place's call is gone.** "The story is older than the source; re-run
   its test", then a run of the narrative tests, which hold no such story. With fresh stories it
   lists "0 tests in 0 files reach its 0 sites": a built place has no reach. Three implementers
   chose their test files by a search.
10. **The lot's last commit, in a lot of one piece.** The skill parts the piece's commit from the
    lot's last one, which holds the changelog line and follows the lot's gate. Each implementer of
    a one-piece lot said so: two put the line in the piece's commit, one made a commit of it.
11. **"The types" has nothing to run here**, and the piece's gate names them first. No gate runs a
    linter either: seven lines over the project's 120 characters reached the global review by eye,
    and four are left.
12. **A reproduction reads XFAIL in a plain run.** "See each reproduction fail first, the way the
    brief says" takes `--runxfail`, which neither the skill nor `repository.md` says.
13. **The harness's attribution and the `Piece:` line both want the end of a message.** The first
    implementer asked which wins. The later briefs said it: the `Piece:` line is last.
14. **`task-review`'s tiers on a small lot of bugs.** FULL asks for the spec, and a batch has none.
    An eight-line lot on a FULL surface reads the project's rules in full. LIGHT leaves out the
    consumers, which a template with a posted input has. A reproduction that should assert more
    has no class among the four.
15. **A critic has no way of its own to run what no test reaches.** Three reviewers wrote probes in
    a scratch folder and two opened a browser: the round's two defects came from those. The skill
    says "touch no file", and a test run writes stories.
16. **The global review is four lines of the skill.** They say neither which piece a fix at a seam
    is a commit of, nor who writes the paragraph when it edits a reproduction. The map has no view
    of the whole: the files two pieces changed were taken from git. The first round's 23 places
    hold no `built` call. The gates file's leads are a flat list a reviewer, with no mark of what
    was settled since, and the first round's name tasks and smells of the baseline.
17. **What a review finds outside the plan has no form.** A defect in code no lot touched went to
    the gates file's standing calls. The redraw's went into a `To confirm:` whose proposal is that
    nothing is built here, where the form wants a proposal "as the plan would state it", built the
    proposed way.
18. **A lot's reason corrected asks nothing.** It is listed "lots +1 −1" and drawn was and now,
    with no why. A note added is listed too, and the map's plan marks one piece of the three that
    gained one as named by no edit.
19. **The whole check still fails on `ai-bootstrap-edge`** and on a title of its tests, and names
    `bug-fixes-2026-11` as holding no `plan.md`. The agents that ran it before a commit read
    other features' findings. `map check` is the feature's.
20. **A stale story is named at every call of the map**, of a test that is gone, with the line that
    deletes it. Every agent read it and left it: it is nobody's.
21. **The browser tests' server is named by its port.** An unrelated server held 8000: the first
    implementer's first browser run reached it, and was void. The later briefs named another port.

Left open by the second round:

- The reviewer's answers and the approval. The approval command refuses while the question stands.
- Three things found on the way, theirs to send to a round or to the backlog: what the edge lists'
  redraw breaks, the refusal's label and its plural, a storage component need that reads
  "bit_stored each hour". `gates.md` holds each.
- Every misfit above. The run built on the forms as they are: a browser reproduction, which the
  redraw's bug would need, is still to settle at Task 2.

### The second round — what was changed for it (2026-12-01)

Six agents, a worktree each, in parallel; their branches taken onto `dev` one after another, the
harness's tests and the three live plans' checks run after each. A commit a change:

| What | For | Commit |
|---|---|---|
| A failure is recorded, and a frozen one read, without a terminal's colours | 1 | `44f0e399`, `5dc03985` |
| A built place is drawn as its clause, without what its call expected | 2 | `891451d9` |
| "Changed at no place": a line taken off is read into the function that held it at the approval, a nested function is its place's, and a line goes to the piece its commits name | 3, 4, 6 | `76f869a9`, `cec181e1`, `28aed5df` |
| A comment that announces code names its place, and is held to its `built` call | 5 | `111a6d69` to `d8c40f53` |
| A reproduction's edit is answered for a commit at a time | 7 | `6d9ab8c6` |
| An approval holds what a reproduction rests on in its own file, its helpers | 8 | `d77b67ad`, `f1e14dbe` |
| `map reach` lists the tests of a built place; a story older than the source has its test file run again | 9 | `cdb2927e`, `605db409` |
| The map removes the story of a test file that is gone | 20 | `85451f75` |
| The map's mark stands above the lines that owe an edit alone; `map plan` lists the files two pieces changed | 18, 16 | `65ea4888`, `ccf67a8b` |
| The skills: a lot of one piece, the static checks, how a reproduction's failure is seen, the `Piece:` line, the review's tiers, a critic's probe, the global review, a defect outside the plan, the server's address | 10 to 17, 21 | `2db52f80` to `99aca586` |
| The plan stage: a clause a user sees is in a test, an order between lots names its case, a lot's reason counts what its places show, what binds is in the plan, what a swap does to what the browser has bound | what the forms let through | `14ec4f4c`, `49b74951`, `66e8269b`, `06101fad`, `762a12cc` |
| An `expect` is read where its piece's reproductions cross the place | the finding corrected above | `8a8d6cda` |
| `ai-bootstrap-edge` passes the whole check | 19 | `ea0036a5`, `d939673f` |

What building them showed:

- **The list of "changed at no place" went from seven functions to two** on this plan, the two
  methods planned as comments. On `ai-bootstrap-edge` it gained a function removed at no place,
  which nothing had shown, and a claim that failed there since its edit now finds its lines: the
  check had charged them to another piece.
- **Two changes wait for the next approval.** This plan's comments hold no id and its approval no
  helper: neither is retrofitted, and both are held from the approval that follows.
- **The reviewer's reading of `expect` was the doc's silence.** The tools already read it at the
  reproduction's crossings. Nothing was changed in them.
- **A worktree is not a checkout that runs.** Each was cut from `main` and moved to `dev` by its
  agent. It needed the entries of `node_modules` linked without the cache, the environment file,
  the collected static files and the virtualenv named: without the static files, 74 tests fail.
  The agents shared one scratch folder and overwrote each other's scripts there.

Settled with the reviewer, a point at a time:

- **An `expect` is its reproductions'.** A way to name one reproduction in the call was set
  aside: a lambda does it, and no bug has asked for more.
- **A lot edited after the approval asks no paragraph.** It is drawn as it was and as it is, and
  its own reason says why: the formats say so now.
- **What a reviewer says to later work is a note of its piece, never a lead.** The first round's
  three leads that name Tasks 12, 14 and 15 are notes of this plan, and the leads the global review
  settled are struck in `gates.md`. The archive already reads the gates file line by line and
  parks or drops what is left: nothing was missing there.
- **The first round's 23 places stay without a `built` call.** Nobody reviews that lot again, the
  archive strips every mark, and the tools refuse the retrofit: a call names an id the approval
  holds, and no id is given to a place whose `planned` call is gone.

Left open:

- A lone `Changed:` still answers for a later difference that is no reproduction's: a file no
  place names, a test added.
- The pages and the whole check still stop on a story older than the source; the map alone runs
  its test file again.
- A built comment place is drawn on no narrative's flow, and the delivery page does not draw a
  commit that no paragraph names: the check says it.
- The library takes the shared files at its next sync; its lock reads two skills as changed on
  both sides.

