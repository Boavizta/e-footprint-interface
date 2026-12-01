# AI answer refused on a job duration of 0: the builder passes `request_duration_s: 0` to the library, which accepts it and divides by it while the `System` is built

- **Status:** CONFIRMED
- **Confidence:** high. The recorded answer fails with `ZeroDivisionError` through `build_answer`. The same answer
  builds once that one field is dropped. The handwritten recipe app fails the same way with only that field set to 0,
  on a cpu server and on a gpu server, in both scopes.
- **Reported (2026-11-30):** "I've had failures in the start from AI feature with the following prompt: [an
  e-commerce description in four paragraphs: browsing, purchasing, nightly batch, infrastructure]. I'm wondering
  whether that might be due to newlines. Investigate." **The newline hypothesis is disproven.** The supervisor made
  30 calls of the production model on the description, as LF, CRLF and one line, and all three failed at the same
  rate. This diagnostic covers one of the refused answers,
  `diagnostics/evidence/zero-request-duration.json`. Its last job, "Image ingestion", has `request_duration_s: 0`,
  `data_transferred_kb: 0` and `data_stored_kb: 0`. The other refusals have diagnostics of their own.

## Root cause

The schema and the builder treat a stated 0 as a real duration. The library refuses only negative quantities, so it
takes a `Job` that runs in no time, then divides the job's data by that duration when `System` pulls its capacity
guards. Everything below was observed on `dev@6bb0db79`, with the library at `../e-footprint@9f07f41c` (a path
dependency, `pyproject.toml:44`).

1. `model_builder/application/ai_bootstrap/dsl.py:100`: `request_duration_s: Optional[float] = None` sets no bound,
   so `0` validates.
2. `model_builder/application/ai_bootstrap/dsl.py:291`: `if value is not None:` is `True` for `0`.
   - Line 292 then sets `kwargs["request_duration"] = SourceValue(0 * u.s)`.
   - It should see 0 as unset, leave the key out, and record a `Resolution`.
   - Lines 488 and 491 apply this for `GPUJob` and `Job` alike.
3. `../e-footprint/efootprint/abstract_modeling_classes/modeling_object.py:425`: the only magnitude check is
   `np.any(input_value.magnitude < 0)`. `0 s` passes, so `Job.from_defaults` builds the job (`dsl.py:492`).
4. `model_builder/application/ai_bootstrap/dsl.py:778`: `System(...)` → `../e-footprint/efootprint/core/system.py:77`
   `pull_guard_attributes` → `storage.py:207` `nb_of_instances` → `storage.py:178`
   `full_cumulative_storage_need_per_job` → `job.py:243` `hourly_data_stored_per_usage_pattern` → `job.py:227`.
5. `../e-footprint/efootprint/core/usage/job.py:221` divides
   `getattr(self, data_exchange_type) * ExplainableQuantity(1 * u.hour) / self.request_duration` by `0 s`, which
   raises `ZeroDivisionError: division by zero` (`explainable_quantity.py:169`, then pint). The data does not
   matter: the "Image ingestion" job has 0 kB of data, and the recipe job has 100 kB. Both fail the same way.
   - The library is inconsistent on this point. The occurrence side tolerates a 0 duration on purpose:
     `../e-footprint/efootprint/core/usage/compute_nb_occurrences_in_parallel.py:31` returns an
     `EmptyExplainableObject` when `event_duration.magnitude == 0`. The rate side at `job.py:221` does not.
6. `model_builder/adapters/views/views_ai_bootstrap.py:80` catches the error as an `ArithmeticError`, and line 84
   answers "The AI answer could not be built into a modeling. Review your description and try again." Nothing in the
   description can be reviewed to change this.

The precedent for the fix is in the same builder. A negative growth is set to 0 and listed:
`model_builder/application/ai_bootstrap/dsl.py:529-532`, with
`Resolution("growth", …, "0 % a year", "the editor accepts no negative growth")`. The summary panel lists such
changes under "Changes made to the AI answer" (`model_builder/templates/model_builder/side_panels/ai_bootstrap_summary.html:27-28`,
for every resolution whose `how != "exact"`).

### The other zero fields

The supervisor already found that every other numeric field builds at 0, except the three below. I tested them on
`_handwritten_01_recipe_app.json`, Web only:

- **Job `cpu_cores: 0`**: builds.
- **Job `gpus: 0`** (on a gpu server with `gpus: 4`): builds.
- **Server `gpus: 0`**: refused with `InsufficientCapacityError` "GPU box has available RAM capacity of 0.0
  gigabyte_ram but is asked for 0.0 gigabyte_ram". The cause is that `ram = ram_per_gpu * compute`
  (`../e-footprint/efootprint/core/hardware/gpu_server.py:112`) is 0, so `server_base.py:254` raises. It is a named
  error, caught at `views_ai_bootstrap.py:81`, but its message does not point at the GPU count.

I also checked the Web + edge durations on `_handwritten_04_ev_charging.json`:

- **Edge `lifespan_years: 0`**: refused with `InsufficientCapacityError` ("available lifespan capacity of 0.0 year but
  is asked for 6.0 year").
- **Edge `usage_span_years: 0`**: builds.
- **Job `request_duration_s: 0`** in the `web_edge` scope: `ZeroDivisionError`. The builder path is shared.

### The ordinary job form (the ownership question)

A user who types 0 as a job's request duration in the interface also gets a raw failure.

- The quantity input allows 0: `model_builder/templates/model_builder/side_panels/dynamic_form_fields/explainable_quantity.html:15-17`
  sets `min="0"` unless the quantity can be negative.
- I probed it once with a throwaway test, since deleted. It posted `Job_request_duration=0`,
  `Job_request_duration__unit=second` to `/model_builder/edit-object/<job id>/` on `minimal_system_data`, with
  `RAISE_EXCEPTIONS` unset and recomputation both off and on. Each time the response was status 500 with
  `HX-Reswap: none`, the standard exception modal said **"division by zero"**
  (`exception_modal_content.html` → `modal_template.html:15`), and the saved session was unchanged.
- The path:
  - `views_edition.py:83` → `use_cases/edit_object.py:115` → `use_cases/simplified_inputs.py:157`
    `persist_structural_change` → `domain/entities/web_core/model_web.py:202` `persist_to_cache` →
    `system.total_footprint` → `storage.py:207` → … → `job.py:221`.
  - `ModelingUpdate` accepted the value, through the same `check_input_value` and `modeling_object.py:425`.
  - The computation at save then failed, and `render_exception_modal_if_error` (`exception_handling.py:139-143`)
    turned the error into the modal.

So the library accepts an input it cannot compute, and both of its callers in the interface meet it as a raw
`ZeroDivisionError`.

## Reproduction

**Baseline on 2026-12-01.** The current editable library includes the input fix (`44f63013`, archived in
`bbcc8340`). The interface reproduction now records `ValueError: Attribute request_duration should be strictly
positive but is zero` for both constructors, which still receive the stated zero. Omitting the field builds both
jobs at their 1 s library default. The reproduction still holds and its expected result is unchanged.

- `tests/unit_tests/application/test_ai_bootstrap_zero_request_duration.py` › `a zero job duration is built as
  unset, the library default applying, and the change is listed` (piece
  `bug-fixes-2026-11#zero-duration-is-unset`). Python unit test at the application boundary (`build_answer`): no
  database and no provider.
  - Its input is the handwritten recipe app with one job's `request_duration_s` set to 0. It runs twice: "Recipe
    list" on its cpu server, and "Recipe query" moved onto a gpu server, so that both `Job` and `GPUJob` are covered
    (`dsl.py:488`, `dsl.py:491`).
  - It fails on `dev@6bb0db79` (`--runxfail`):
    `{'what the builder does': {'Recipe list on a cpu server': 'refused: ZeroDivisionError: division by zero',
    'Recipe query on a gpu server': 'refused: ZeroDivisionError: division by zero'}} != {… 'built', … 'built'}`.
    The duration and listing observations are empty.
  - It discriminates. With the field left out instead of set to 0, which is what the fix does to the spec, the
    durations read `Job 1.0 s, default 1.0 s` and `GPUJob 1.0 s, default 1.0 s` (scratch probe), as the test expects.
    The listing part then still waits on the new `Resolution`.
  - The default it expects comes from the library class (`default_values['request_duration']`), not from a number
    written in the test.
  - It asserts only that some resolution names the job with `how != "exact"`. The resolution's kind and wording
    are for the plan to choose.
- `../e-footprint/tests/usage/test_job_zero_request_duration.py` › `a zero request duration is refused at
  construction and on a live edit, naming the input` (piece `bug-fixes-2026-11#zero-duration-refused`, **repository
  `e-footprint`**). Library unit test, made of real objects with no mocks.
  - It covers `Job.from_defaults` and `GPUJob.from_defaults` built with `request_duration=SourceValue(0 * u.s)`, and
    a live `Job` assigned `0 s`. The live assignment goes through `ModelingUpdate`, the path the interface's edit
    takes (`modeling_update.py:84` → `check_input_value`).
  - It fails on `e-footprint@e99f0204` (`--runxfail`): all three are `'accepted'`, where the test expects
    `'refused, naming request_duration'`, and the live job is left at `'0.0 s'` where it expects `'1.0 s'`.
  - It asserts only a `ValueError` whose message names `request_duration`, and that the live value is unchanged. The
    wording is the library plan's to choose.
  - Under `--runxfail` it first failed for the wrong reason: a `Server` built with no storage. I caught that and fixed
    the fixture. The xfailed run alone would not have shown it.
  - Before writing it, I checked that the library has the stack's reproduction form (`../e-footprint/.agents/repository.md`
    § "The stack"; the `reproduces` call in `comprehension_harness/python/declare.py`). The library's check passes
    with the file in place.
  - The library has no folder `specs/features/bug-fixes-2026-11/` yet. Per its `.agents/repository.md`
    § "Diagnosis", its piece is planned by a session run there, which opens that folder and its plan and adopts this
    reproduction.
- `#prompt-no-zero-duration`: no reproduction. Its effect is on what the model writes, which only a paid call shows.
  A test that greps the prompt for the new line would only repeat the edit. It is a piece of its own and not part of
  the first one: the builder piece is what makes a 0 harmless, and this one only makes it rarer.

### What the job form shows for a value the library already refuses

This is what a 0 will show once the library refuses it. I probed it with a throwaway test, since deleted, on
`minimal_system_data` with `RAISE_EXCEPTIONS` unset:

- **Edit, `Job_request_duration=-1`:** status **422**, `HX-Reswap: none`, `openModalDialog`. The standard modal reads
  the library's own message, "Value -1 s for attribute request_duration should be positive but is negative", and the
  session is unchanged.
  - The path is `object_factory.py:353-356`. That code wraps the `ValueError` that `ModelingUpdate` raises in an
    `InputValidationError`, which `views_edition.py:84-85` renders with 422.
- **Create** (`/model_builder/add-object/JobBase/`, `Job_request_duration=-1`): status **500**, `HX-Reswap: none`,
  the same modal with the same message, and the session is unchanged. A construction `ValueError` is not translated
  (the only translations are `object_factory.py:295` and `:355`), so `render_exception_modal_if_error`
  (`exception_handling.py:139-143`) renders it.

**No interface piece is needed for the form.** Once the library refuses 0, both paths show its message in the
standard modal and save nothing. The status differs between the two (422 on edit, 500 on create), as it already does
for a negative value. That is outside this bug.

## Fix approach

- `#zero-duration-is-unset` (interface): in the builder, a job's `request_duration_s` of 0 is treated as unset. The
  key is left out of the kwargs so that `from_defaults` applies the library default, and a `Resolution` is appended
  for the summary's "Changes made to the AI answer", the same way a negative growth is handled (`dsl.py:529-532`).
  - It covers `Job` and `GPUJob`.
  - A GenAI job has no `request_duration_s` (`dsl.py:482`).
  - The field's comment, if there is one, is then not taken. `_Comments.close` (`dsl.py:263-265`) reports it as
    "unattached", which is the existing behaviour for comments on unset fields.
- `#prompt-no-zero-duration` (interface): `system_prompt.md` and `system_prompt_web_edge.md` each gain one line in the
  field notes telling the model never to write 0 for a duration or a lifespan: estimate it, or leave the field out.
  - Both prompts carry `request_duration_s` (`system_prompt.md:30`, `system_prompt_web_edge.md:36`).
  - The edge prompt also has `lifespan_years`, which the line covers. How the builder handles a `lifespan_years` of 0
    is out of this batch.
- `#zero-duration-refused` (**library, `e-footprint`**): a request duration of 0 is refused at input with an actionable
  `ValueError`, beside the existing negative check at `../e-footprint/efootprint/abstract_modeling_classes/modeling_object.py:425-426`.
  - That check is reached from construction (`_set_input_passively`, `modeling_object.py:603`) and from a live edit
    (`modeling_update.py:84`), so both are covered.
  - How a class declares a strictly positive input (beside `attributes_that_can_have_negative_values`, or on
    `JobBase` in `efootprint/core/usage/job.py`) is the library plan's to choose.
  - It sits next to the in-flight `agent-guidance#trial-errors`, which touches the same check. Its scope, "reject
    only already-invalid numbers" (`../e-footprint/specs/features/agent-guidance/plan.md` § `#trial-errors`), does not
    include a 0 duration, so the library session sequences the two.
  - Hydrating a saved JSON that holds a 0 duration is a question for that plan. Such a modeling cannot have been
    saved through the interface, because the computation at save fails today.

**Order:** the interface relies on `#zero-duration-refused` only for the job form, which then shows the library's
message in place of "division by zero". `#zero-duration-is-unset` does not depend on it: the builder never passes a 0
to the library, so the builder piece and its reproduction can land before or after the library piece.

Refused alternatives:

- **Refuse the answer with a clearer message.** Nothing in the description can be fixed by the user, and the user has
  decided otherwise.
- **Clamp 0 to a small positive value.** That invents a number the model never meant. The library default is what
  an unset field already gets.
- **Coerce in the pydantic schema** (`gt=0`, or a validator turning 0 into `None`). `gt=0` refuses the whole answer.
  A silent validator loses the `Resolution`, because the schema has no access to the resolutions list.
- **The library computes a 0 duration consistently**, as its occurrence side already does
  (`compute_nb_occurrences_in_parallel.py:31`). This is a hypothesis drawn from the code, not run: the products at
  `job.py:226` would be empty, so the job's data would vanish from the footprint without a word. The user decided
  against it.
- **An interface form guard** (`min` above 0). This is a reader-side guard against what the library owns
  (`.agents/repository.md` § "Planning checks"). The user decided against it.

## Places that change

- `model_builder/application/ai_bootstrap/dsl.py`: `build_job` (lines 475-494), or `_apply_fields` (lines 286-292)
  for the `request_duration_s` field alone. The place is for the plan to choose. `#zero-duration-is-unset`
- `model_builder/application/ai_bootstrap/system_prompt.md`, field notes (lines 35-41). `#prompt-no-zero-duration`
- `model_builder/application/ai_bootstrap/system_prompt_web_edge.md`, its field notes. `#prompt-no-zero-duration`
- `../e-footprint/efootprint/abstract_modeling_classes/modeling_object.py:425-426`, the input check, and its
  declaration on `JobBase` in `../e-footprint/efootprint/core/usage/job.py` if the plan puts one there.
  `#zero-duration-refused`, in `e-footprint`'s own plan. This batch's interface plan points at it under
  `## Planned elsewhere`.

## Beyond the reproduction

- The recorded answer `diagnostics/evidence/zero-request-duration.json` should build after the fix. On today's code,
  dropping its one zero duration makes it build (scratch probe). The plan can make this a second check of the piece,
  or a gate.
- Whether the prompt line lowers the rate of zero durations can only be shown by paid calls of the model. That is a
  gate for the user, if wanted.
- Once `#zero-duration-refused` lands, typing 0 in the job form should show the library's message. That is a manual
  look, or an interface test the plan may add. The edit and create paths already render a library `ValueError`
  readably (§ "What the job form shows").

## Risks and side effects

- A job the model really meant as instantaneous gets the library's 1 s. That is the same outcome as leaving the field
  unset, and it is now visible in the summary.
- The builder fix applies only to `request_duration_s`. Server `gpus: 0` and edge `lifespan_years: 0` still refuse an
  answer with a named `InsufficientCapacityError`. Both are out of this batch (§ Decisions).

## Flags

- **Across repositories:** `#zero-duration-refused` is a library piece. The library has no folder for this batch;
  a session run in `e-footprint` opens `specs/features/bug-fixes-2026-11/`, plans the piece, and adopts the
  reproduction already written there. The interface plan points at it. The order is in § Fix approach.
- **Saved state:** none in the interface. The library plan decides what hydration does with a 0 duration.
- **Out of this batch:** server `gpus: 0`, whose message misleads ("RAM capacity of 0.0 … asked for 0.0"), and the
  builder's handling of `lifespan_years: 0`. Both are left to the retry of the sibling diagnostic.
- **No paid call** was made. All evidence comes from the recorded answer and the handwritten cases.

## Decisions

- 2026-11-30 (user): a job's `request_duration_s` of 0 is treated as unset by the builder, so the library default
  applies, and it is listed for the user under "Changes made to the AI answer", the way the builder already lists a
  negative growth set to 0.
- 2026-11-30 (user): the instructions sent to the model (`system_prompt.md`, and `system_prompt_web_edge.md`, which
  carries the same field) gain a line telling it never to write 0 for a duration or a lifespan: estimate it or leave
  the field out. This covers the edge `lifespan_years`. It is the piece `#prompt-no-zero-duration`, with no
  reproduction.
- 2026-11-30 (user): who owns the zero. **The library refuses a request duration of 0 at input**, with an actionable
  message beside its existing negative check. This is `#zero-duration-refused`, planned in `e-footprint`'s own plan,
  and this batch points at it. The builder piece `#zero-duration-is-unset` stays.
- 2026-11-30 (user): server `gpus: 0` and the builder-side handling of `lifespan_years: 0` are out of this batch, left
  to the retry of the sibling diagnostic.
