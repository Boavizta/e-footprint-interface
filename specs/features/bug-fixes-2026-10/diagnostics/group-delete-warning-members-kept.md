# A delete confirmation does not say what the deletion does: it describes the object's direct children, and never asks the deletion

- **Status:** CONFIRMED
- **Confidence:** high — every class with a card was run through the real `ask-delete-object` and `delete-object`
  views, and the saved objects compared before and after. The values below come from a line tracer on the test side,
  on `dev@6bb0db79`, library `9f07f41c`. The fix as decided was applied from outside the tree ("the stand-in" below),
  and the reproduction then passes. No browser was run.
- **Reported:** "Deleting a group warns 'This action will delete them all', but its members are kept (all six were in
  my test). This already happens for top-level groups, and Task 16 will expose it for subgroups with members."
  Observed on a group of four devices and two subgroups, all six called "edge device group". No cause was given. Both
  statements hold; the second was run with a stand-in for the hook of `#group-membership-never-blocks`. The user then
  widened the bug to every confirmation that misstates its deletion (`## Decisions`).

The deletions are right and the confirmation is wrong. That a group's members are kept is intended, and held for
subgroups by
`tests/integration/test_edge_device_groups.py::test_deleting_parent_group_promotes_child_groups_back_to_root_groups`.

## Root cause

`check_can_delete` hands the presenter a count of direct children and one class name. The deletion decides otherwise:
by a flag of each child's class, by who else holds the child, at every depth, and by hooks. Five things go wrong:

- **A group's members, the report.** They are announced as deleted, but their classes decline the cascade.
- **A. A child that something else holds** is counted, and kept.
- **B. The second line only names holders of the deleted object's class.** A job can be held by a step and by a server
  need: the modal says it goes, and it stays. The only false warning besides the group's.
- **C. The first child's class labels them all**, in the singular and in lower case: "2 gpu job" for a GPU job and a job.
- **D. The mirrored message replaces** what was said of the children, so those deleted go unannounced.
- **E. Only direct children are known**: not the jobs two levels down, nor a server's services, which are no children.

The confirmation, on the ten deletions of the reproduction:

1. `model_builder/application/use_cases/delete_object.py:124` — **the cause.** It takes `accordion_children`, whatever
   the deletion does with them. Seen → should be listed:
   - `Rack` `[Shelf, Sensor]` → both kept
   - `Buy` `[GPU job, Shared job]` → the first deleted, the second kept
   - `Sync` `[Upload]` → kept
   - `Send` `[Server need]` → `Server need` and `Report` deleted
   - `Home` `[Home job]` and `Device need` `[Storage need]` → both deleted (right here)
   - `Video server` `[]` → `Streaming` deleted
   - `Pattern`, `Computer`, `Appliance` `[]` → nothing to list (right)
2. `model_builder/application/use_cases/delete_object.py:138` — `selected` is `[]` each time, so the trial deletion at
   `:140`, which has the answer, does not run. It should always run.
3. `model_builder/adapters/presenters/htmx_presenter.py:395` — the message is built for the first six of the list:
   "This edge device group is associated with 2 edge device group. This action will delete them all", then "… is
   associated with 2 gpu job…", "… 1 job…", "… 1 recurrent server need…", "… 1 job…" and "… 1
   recurrentedgestorageneed…". This line should go.
4. `model_builder/adapters/presenters/htmx_presenter.py:399` — the "used in other …s" line, wrong for `Sync` (B). It
   should go.
5. `model_builder/adapters/presenters/htmx_presenter.py:405` — for `Home`, the mirrored message replaces the one that
   announced its job (D). The message is right, and the two new lines should follow it.

The deletion. These lines are right, and no value there differs:

6. `model_builder/domain/entities/web_abstract_modeling_classes/modeling_object_web.py:583` — the flag is `False` for
   devices and groups (`edge_device_base_web.py:14`, `edge_device_group_web.py:10`).
7. `model_builder/domain/entities/web_abstract_modeling_classes/modeling_object_web.py:584` — a child that something
   else holds stays. So at `:587` the cascade is `[]` for `Rack` and `Sync`, `[GPU job]` for `Buy`, `[Server need]`
   then `[Report]` for `Send`, and `[Mobile, Germany, Phone]` for `Pattern`.
8. `model_builder/domain/entities/web_core/hardware/server_web.py:81` — the server deletes its service `Streaming`.

### The answer about cards is wrong for three classes

`has_canvas_card` is `True` for `EdgeComputerCPUComponent`, `EdgeComputerRAMComponent` and `EdgeApplianceComponent`,
which nothing draws. Their wrappers override `list_containers_and_attr_name_in_list_container` to name their device
(`edge_computer_cpu_component.py:6`, `edge_computer_ram_component.py:6`, `edge_appliance_component.py:8`), and the
climb believes them (`model_builder/adapters/canvas.py:25`). **So one premise of the decision is wrong**: the function
leaves out the parts of a process or of an external API, but not these three. With only the service fix, deleting any
edge computer lists its CPU and RAM components, and any appliance its component. Nothing shows it today, so today's run of the reproduction crosses none of these lines.

## The listing rule

`check_can_delete` runs the deletion on a copy, and returns the request's own objects:

- **deleted**: every object of the model that is gone from the copy, except the one being deleted;
- **kept**: each of the object's `accordion_children` still in the copy.

The presenter filters the deleted ones with `has_canvas_card`, then counts each list by class label.

- **Layer.** `has_canvas_card` is in adapters, and the check is in application, which may not import it (constitution
  §1.1). So the presenter asks, and the check never knows of cards. Injecting the function into the use case would add
  a seam and gain nothing.
- **When.** It must be asked of the model before the deletion. For `Journey A`, whose step and four jobs go, the answer
  is `True` for all five before. Asked of the copy after, it is `False` for all five, as their parents are gone. The
  request's own model is untouched, so it is the one to ask.
- **Order.** Deleted types come in the reverse of the order in which the model loads its classes, so a type comes
  before those it refers to (a usage journey step, then its jobs). Kept types follow the order of the cards. Within a
  type, names are in alphabetical order. None of it depends on the hash seed (three seeds run).
- **Labels.** Of the classes that can have a card, only `RecurrentEdgeStorageNeed` has no label: its type would read
  "RecurrentEdgeStorageNeed". It needs "Recurrent edge storage need". No two classes share a label. A type starts its
  item with its label as it is written ("GPU job: Render"), so no rule of capitals is needed. Only the "this …" of the
  second heading is in lower case.

**What was run.** 121 deletions, with the stand-in (the service answer is patched in `has_canvas_card` only): every
deletable object with a card, in four built models and the three examples of the interface. They cover:

- every owner class; web and edge patterns; `Server`, `GPUServer` and `BoaviztaCloudServer`, with and without services;
  both external APIs; edge computers and appliances, free or grouped;
- mirrored steps, functions, needs, jobs, groups and devices; and, with the hook's stand-in, subgroups and grouped
  devices.

In all of them, the trial deleted what the real deletion did, the confirmation left the saved model unchanged, and
each kept object still had a card after. With the overrides removed, `has_canvas_card` also agreed with the rendered
canvas on every object. No line was false.

Where the rule says little, or may surprise. These follow from what is decided:

- **What has no card is not listed**: a server's storage and an edge computer's storage, whose inputs the user enters,
  and a pattern's unshared devices, network and country. The `EdgeStorage` of a custom device has a card, and is listed.
- **Only direct children are listed as kept.** When a deleted step's job is kept, deleting the journey lists the step,
  and says nothing of the job.
- **Objects are named, not cards.** A job that two steps of the journey show is named once.
- **"along with any counts there"** has nothing to name where children have no count (the functions of an edge journey,
  the device needs of a function). "Any" keeps it true.
- **A pattern never lists its journeys as kept**: it does not nest them (`accordion_children` is `[]`).
- A type can be on both lines, as when a step has an unshared job and a shared one. Both are true.

### Where to correct the three classes

| Place | What it changes |
|---|---|
| **Remove the three overrides** (recommended) | `has_canvas_card` becomes right by its own rule, as `components` is no constructor input of these devices. Three unit tests, which only assert the overrides, go |
| `has_canvas_card` is `False` for an object that has `internal_modeling_obj_containers` | The function becomes right too: the same 121 deletions and the reproduction pass, with no test to change. No drawn object is held internally in the models checked. The wrappers still name a container that draws nothing, and the function gains a second rule, in the lines `#services-have-cards` changes |

**What else reads the overrides.** Each of these was run with them, then without, on the edge model, the group model
and the industrial example: the page, and for each object its panel, its confirmation, its renaming and its deletion.
The 455 answers are identical, with their triggers and, for the two mutations, the names saved. Only `mirrored_cards`
differs, for these three classes: their ids are no longer nested in the device's. No page, panel or response uses them.

They used to matter: renaming such a part refreshed its device's card, and
[edge-component-delete-silent-noop.md](edge-component-delete-silent-noop.md) refused to remove them alone for that
reason. Since Task 8 (`8da403d5`), editing or deleting such a part is refused first, and that reason is gone. Task 8
chose to keep the overrides and their tests (`tasks.md:541`), **so the reviewer should see this removal**.

**It is part of this piece, not one of its own.** Nothing a user sees fails for it today, and it only matters through
this piece's list. The reproduction has an edge computer and an appliance: right today, they fail if the overrides
stay, and so hold the removal.

## Cost

Time is the median of nine requests for a confirmation. Memory is its Python peak (`tracemalloc`). "Before" is today
with no simplified input selected. Raw series are random hourly values, which barely compress.

| Model, and what is deleted | Objects | Saved | Time before → after | Peak before → after |
|---|---|---|---|---|
| Industrial example, an edge function | 32 | 0.1 MB | 11 → 13 ms | 1.1 → 1.1 MB |
| 7 patterns, 10-year growth series, an edge function | 111 | 4.9 MB | 16 → 21 ms | 13.4 → 13.3 MB |
| 7 patterns, 10-year raw series: a function, a pattern, a group | 111 | 14 MB | 17 → 21–22 ms | 31.6 → 31.6 MB |
| 5 patterns, 1-year growth series, a step | 653 | 1.8 MB | 58 → 85 ms | 36.7 → 36.6 MB |
| 5 patterns, 10-year raw series, a step | 653 | 10.9 MB | 57 → 86 ms | 54.8 → 54.8 MB |
| A free journey of 80 steps and 320 jobs | 474 | 0.7 MB | 29 → 72 ms | 11.2 → 11.2 MB |

- **Time grows with the objects, not with the hours.** In the last row, 400 objects are listed, and asking
  `has_canvas_card` of all of them takes 9.5 ms. No optimization is needed.
- **The peak does not move.** The copy adds 0.5 MB (111 objects) to 3.2 MB (653). The request has already peaked
  higher, loading the saved model; reading the simplified-input settings loads it once more (15 MB on the raw series).
- **Nothing is recomputed**: the library's computation observer saw no value computed in any row, before or after. The
  copy holds inputs only, and the deletion reads no result.
- **Neither model changes.** In each row, the saved model is the same, as are the request's own model, its creation
  constraints and its pending notices. The two models share no object. They share each growth series' `form_inputs`
  dict, which no deletion writes.
- The memory monitor is told of the copy too, which has the same patterns and hours (read). The log has a second
  "ModelWeb object created".

**If the trial raises**, the view answers as for any error: a 500 with the error modal and the deletion's own message,
no "Yes, delete", and nothing changed (run, with `_delete` replaced by one that raises; the deletion itself then
answers the same). This is already so when simplified inputs are selected. No case that raises was found.

**The trial promises nothing.** Computing nothing, it runs neither the library's guards nor the total that a save
computes. A deletion these refuse is still offered, and fails once confirmed, as today. Conversely, a model that
cannot be computed is not blocked: with a server over its capacity, the confirmation was shown, and deleting the
pattern that caused it succeeded.

## Reproduction
- `tests/unit_tests/adapters/views/test_views_deletion.py` › `a delete confirmation names the cards that also go and
  the nested children kept, as the deletion does` — `bug-fixes-2026-10#confirmation-tells-the-deletion`, Python unit,
  at the two views; fails on `dev@6bb0db79` with `--runxfail`:
  ```
  Differing items:
  {'Rack': 'all 2 go; gone: none'} != {'Rack': 'asks | edge device group keeps Edge device group: Shelf Edge device: Sensor; gone: none'}
  {'Buy': 'all 2 go; gone: Render'} != {'Buy': 'asks + GPU job: Render | usage journey step keeps Job: Shared job; gone: Render'}
  {'Sync': 'all 1 go; gone: none'} != {'Sync': 'asks | usage journey step keeps Job: Upload; gone: none'}
  {'Send': 'all 1 go; gone: Alert, Report, Server need'} != {'Send': 'asks + Recurrent server need: Server need Job: Alert, Report; gone: Alert, Report, Server need'}
  {'Device need': 'all 1 go; gone: Storage need'} != {'Device need': 'asks + Recurrent edge storage need: Storage need; gone: Storage need'}
  {'Home': 'mirrored 2; gone: Home job'} != {'Home': 'mirrored 2 + Job: Home job; gone: Home job'}
  {'Video server': 'asks; gone: Streaming, Video disk'} != {'Video server': 'asks + Video streaming application: Streaming; gone: Streaming, Video disk'}
  ```

Each observation sets what the dialog says beside what the deletion removed. The dialog's whole text is read, without
its tags, and its known sentences are shortened: "asks" or "mirrored N" for the first, "all N go" for today's false
one, "+" for "Also deleted:", and "| X keeps" for "Kept, but removed from this X, along with any counts there:". Any
other wording stays as it is, and fails. It does not say which element holds a line. After "gone", the names are those
of the saved objects deleted with it, card or not.

| Deletion | What it holds |
|---|---|
| `Rack` | The report: a group's members, of two types, are kept |
| `Buy` | A, with a shared job; C, with the other type. A journey with a shared step follows the same rule: not added |
| `Sync` | B: the job is also in a server need. The opposite direction is in `Send`, whose `Upload` stays |
| `Send` | E: jobs two levels down, two names of one type, and the order of the types |
| `Home` | D: a mirrored step, and its unshared job |
| `Device need` | C: the missing label |
| `Video server` | E: the service is listed, the storage is not |
| `Pattern` | Its device, network and country go, and are not listed (right today) |
| `Computer`, `Appliance` | Nothing to say: their parts go, and are not listed (right today) |

Seven observations fail today, all because of this bug. Run with the stand-in, and with parts of it left out. The
first row was run again on the test as it stands, in a scratch copy with the fix applied. The others were run on its
earlier version, which had the same cases and read "type (number)":

| Applied from outside the tree | Reproduction |
|---|---|
| The fix as decided, the overrides removed | **passes** |
| The same, with the overrides kept and `has_canvas_card` guarded | passes |
| The same, with the overrides kept and no guard | fails on `Computer` and `Appliance` alone |
| Without the service fix | fails on `Video server` alone |
| Without the new label | fails on `Device need` alone |

**The service observation can stay.** Today the confirmation says nothing of the service, because it only knows direct
children: this bug. It is one failure of seven. It needs `#services-have-cards` built first, which is the lots' order.

**Suites**, unit and integration, with the fix applied from outside the tree: the reproduction passes, which its
strict expected failure reports, and the overrides' three tests fail. Nothing else is new. The failure of
`test_machine_learning_example_survives_interface_persistence_round_trip` is not this bug's, and is there without the
fix.

## Fix approach

One piece. Both lists come from the same comparison, and replace the same message.

- `#confirmation-tells-the-deletion` — a delete confirmation always runs the deletion on a throwaway copy of the model.
  After its question, it lists the cards that also go and the nested children that stay. This takes the new label and the
  removal of the three overrides.

Refused:
- **Filtering the children by the cascade's flag**: it corrects groups alone, and writes a rule of the cascade twice.
- **Deleting a group's members, to make the text true**: they are reusable, and a test holds that they stay.
- **Two pieces, one a line**: built alone, each would leave a confirmation that tells half of the deletion.
- **A list of hidden classes in the presenter**: a second rule beside `has_canvas_card`.
- **Keeping the computed results in the copy**: heavier to load, and the deletion reads none.

## Places that change

All of `#confirmation-tells-the-deletion`:

- `model_builder/application/use_cases/delete_object.py`
  - `:138` — the trial always runs, and its result gives the deleted and the kept objects. The removed simplified
    inputs still come from that one run.
  - `:123`–`:126` go. So do `has_accordion_children`, `accordion_children_count` and `accordion_children_class_type`
    (`:27`–`:29`, `:147`–`:149`). Two lists replace them.
  - `is_list_or_dict_deletion` (`:25`, `:146`) goes too: nothing reads it, even today.
- `model_builder/adapters/presenters/htmx_presenter.py`
  - `:392`–`:399` — the branch, its two labels and its two texts go. The plain question is then the default.
  - After `:412` — the two lines, for the plain question and for the mirrored message.
- `model_builder/templates/model_builder/modals/delete_card_modal.html` — the two lines, above the simplified inputs'
  warning. The mirrored message keeps its own second line (`sub_message`), whose element in `modal_template.html` has
  no other use.
- `model_builder/adapters/label_resolver.py` — a class label as it reads inside a sentence
- `model_builder/adapters/ui_config/class_ui_config.json` — the label of `RecurrentEdgeStorageNeed`. The "can't delete"
  modal that says "these recurrentedgestorageneeds" today then reads right.
- `model_builder/domain/entities/web_builders/hardware/edge/edge_computer_cpu_component.py:6`,
  `edge_computer_ram_component.py:6` and `edge_appliance_component.py:8` — the overrides go, and the appliance file's
  `typing` import
- Tests:
  - `test_list_containers_and_attr_name_in_list_container` goes from `test_edge_computer_cpu_component_web.py`,
    `test_edge_computer_ram_component_web.py` and `test_edge_appliance_component_web.py`.
  - `tests/unit_tests/adapters/ui_config/test_ui_config_consistency.py` — `RecurrentEdgeStorageNeed` leaves the list of
    classes with no entry.
  - The reproduction's declaration changes.
- **No test asserts today's text**: unit, integration, browser and JavaScript tests were searched. The browser tests
  only click "Yes, delete". Of the result's fields that concern an allowed deletion, tests read only
  `selected_fields_removed` (`tests/integration/test_simplified_inputs.py:494` and `:516`), which stays.
- `CHANGELOG.md` — under `### Fixed`

Only `specs/design/journeys/build-a-model.html` has sentences or drawings that become false:

- `:505` — "If the object owns children, the message becomes *"This {type} is associated with N {child}. This action
  will delete them all,"* with a note that shared children used elsewhere stay."
- `:560`, drawn — "This usage journey is associated with 3 usage journey step. This action will delete them all"
- `:561`, drawn — "Usage journey step used in other usage journeys will remain in those."
- `:567` — "Deleting an object that **owns** children states the count and that they go too — *"associated with 3 usage
  journey step. This action will delete them all"* — and reassures that **shared** children used elsewhere survive."
- `:570`–`:572` — "Some objects own a sub-tree (a journey owns its steps; a server may own its storage). Deleting them
  is allowed but never silent about scope: the confirm copy carries the child count and an explicit *"will delete them
  all,"* plus a sub-message that children also referenced elsewhere stay put." The storage has no card: not listed.
- `:575` — "*"associated with N {child}"* and *"{Child} used in other {type}s will remain in those."*"
- `:779` — "an owning delete spells out the child count"
- `:793` — "(`has_accordion_children` drives the cascade copy)"

These stay true: the plain question (`:489`, `:496`, `:500`, `:504`), the mirrored message (`:576`), and
`specs/architecture/persistence.html:45`–`:47`, on the copy and the simplified inputs. The sentence on
`has_canvas_card` (`specs/architecture/rendering.html:29`) belongs to `#services-have-cards`.

## Beyond the reproduction
- **A subgroup that has members, and a grouped device, deleted through their confirmations.** They are refused until
  `#group-membership-never-blocks` is built. The stand-in runs listed what they delete and keep. Either a planned test
  of the last of the two pieces, or dropped, as the same comparison gives the answer.
- **A trial that raises shows the error modal**: no existing test holds it for this view. Either a planned test, or
  dropped, as the view's decorator does it for every error.
- For the user, with the lot's look: read the confirmation of a group, of a journey with a shared step, of a mirrored
  step and of a server with a service, then confirm each.

## Risks and side effects
- **Every confirmation loads the model a second time** (Cost). An error of the deletion now shows before the question.
- **Deleting a group also changes results**: its members lose their counts. Run: a sensor used by a need, in a subgroup
  held ×5 by a group and in no other group. Deleting the group took its `total_nb_of_units` from 5 to 1, and its
  manufacturing footprint down fivefold (e-footprint `efootprint/core/hardware/edge/edge_device.py:152`). The second
  line says that the counts go, not what that does to the results.
- The first message still has the raw class name ("this UsageJourneyStep"), as decided.
- **Not in this fix, as it is another modal:** "can't delete" takes its type from the first holder, adds an "s" and
  uses `.lower()`: "these recurrent edge processs", "these gen ai jobs".

## Flags
- **Invariants:** none is touched. The copy stays in application, and cards and words in adapters. No rule of the
  cascade is written again. No migration, saved shape, paid call or library change.
- **Order:**
  1. `#services-have-cards`. Without it, the reproduction cannot pass.
  2. This piece. It does not touch `canvas.py`.
  3. `#group-membership-never-blocks`, so that no commit offers to delete a subgroup under a false warning.
  - `#deleted-member-redraws-lists` has no order with this piece. The plan builds it before the membership piece.
- **Shared with the two pieces of Task 16:**
  - `check_can_delete`, with `#group-membership-never-blocks`: its evidence is at `:113`, above what changes here. Its
    hook also decides whether the trial runs.
  - `htmx_presenter.py`, with `#deleted-member-redraws-lists`, in another method.
  - `test_views_deletion.py`: each reproduction has its own data. Theirs and `rack_system_data` are untouched.
- It is to be approved with the removal of three overrides that Task 8 chose to keep.

## Decisions

Settled by the user on 2026-11-30:

- **Scope.** The confirmation says what a deletion really does, for every object: A to E, where the confirmation is
  the surface.
- **How.** `check_can_delete` always runs the deletion on a throwaway copy, as it did when simplified inputs were
  selected, and compares the objects before and after. One run serves both uses. No rule of the cascade is written a
  second time.
- **Text.** Today's question, or today's mirrored message, stays first. Then up to two lists, the same for every class,
  each shown only when it has something to say, under these headings:
  - "Also deleted:"
  - "Kept, but removed from this usage journey, along with any counts there:"

  Each type is an item: its own label, then the names of its objects ("Job: Alert, Report"). Names replaced numbers,
  which would not say which objects are lost. The "associated with N … This action will delete
  them all" message and its "used in other …" line go.
- **What is listed.** "Also deleted" has the deleted objects that have a card, at every depth, without the object
  itself. "Kept" has the direct nested children that are not deleted.
- **Services.** They are listed, through the corrected `has_canvas_card` and with no exception for them. That
  correction is the bug of [service-card-not-refreshed.md](service-card-not-refreshed.md), and lands first.

No fork is open.
