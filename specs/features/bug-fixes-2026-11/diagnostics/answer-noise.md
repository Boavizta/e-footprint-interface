# Start from AI refuses a sound answer: noise the model writes into its JSON keys, and a null comment

- **Status:** CONFIRMED
- **Confidence:** high — both recorded answers traced through `build_answer`, the noise reproduced on handwritten
  answers in both scopes, the rule and its guard run over every unknown key the production model wrote in the sandbox.
- **Reported:** 2026-11-30, the user: "I've had failures in the start from AI feature with the following prompt:
  [an e-commerce description in four paragraphs: browsing, purchasing, nightly batch, infrastructure]. I'm wondering
  whether that might be due to newlines. Investigate." **The newline hypothesis is disproven.** The description goes to
  the provider alone (`service.py:61`); the parser reads only the answer (`service.py:46`), and JSON ignores
  whitespace between tokens. The supervisor's 30 calls of the production model (zai-glm-5-3-flash, JSON mode) on the
  description as LF, CRLF and one line failed at the same rate: not re-run here, a paid call. Two of the refused
  answers are refused for noise inside the answer itself, recorded as `evidence/garbled-keys-null-comment.json` and
  `evidence/garbled-keys-truncated-server.json`.

## Root cause

The model sometimes writes noise into a key name (`"cpu都没_cores"`, `"server Princeton"`, `"momentsper"`) or writes a
comment as `null`; the schema's strict validation treats a noisy key as an unknown field, so its value is lost, and
when that field was required, or the comment null, the whole answer is refused.

1. `model_builder/application/ai_bootstrap/service.py:49` — `validate_tolerating_extras(data, SCOPES[scope].schema)`:
   the one boundary both scopes cross (`SCOPES`, `service.py:38`: `ModelSpec` and `WebEdgeSpec`).
2. `model_builder/application/ai_bootstrap/dsl.py:63` — every schema class is `extra="forbid"`: a noisy key is an
   `extra_forbidden` error at its location. Answer A: `('jobs', 5, 'cpu都没_cores')`; answer B:
   `('jobs', 1, 'server Princeton')`, `('jobs', 1, 'request objects_duration_s')`,
   `('usage_patterns', 5, 'volume', 'momentsper')`.
3. `dsl.py:233` — `extras` collects those locations. Should be: a noisy key whose field is unset is read as that field
   before this test, so it raises no error at all.
4. `dsl.py:234` — `len(extras) != len(error.errors())` holds when the noisy key took a required field with it: answer B
   carries `('usage_patterns', 5, 'volume', 'per') missing` (`VolumeSpec.per` has no default, `dsl.py:122`), and
   answer A carries `('usage_patterns', 5, 'comments', 'volume###') string_type`. Seen: `True`, so `dsl.py:235`
   re-raises and the answer is refused. Should be: `False`.
5. `dsl.py:71` with `dsl.py:68` — `Comment` passes a `None` through `_number_as_text` unchanged, and pydantic refuses
   it as `string_type`. Every `comments` dict of every class (`dsl.py:84, 91, 105, 112, 134, 159, 166, 182, 199`) is
   `dict[str, Comment]`, so one null comment anywhere refuses the answer. Should be: the entry dropped.
6. `dsl.py:236-241` — when every error is an extra, the noisy keys are deleted and listed. A noisy optional key loses
   its value without refusing: answer A's `cpu都没_cores: 0.5` is dropped and the job takes the library default; the
   reproduction sees `Recipe list 0.1 cores` and `ignored ['jobs.0.cpu都没_cores']`.
7. `dsl.py:476-477` — a noisy `server` key, once stripped, leaves the job with neither `server` nor `genai_api`:
   `ValueError: Job 'Recipe query' must reference exactly one of server or genai_api`. Answer B shows it once its
   `momentsper` is repaired by hand.
8. `model_builder/adapters/views/views_ai_bootstrap.py:80-85` — the `ValidationError` (a `ValueError`) and the build's
   `ValueError` become "The AI answer could not be built into a modeling. Review your description and try again."

The two recorded answers, through `build_answer` (`scope="web"`):

| Answer | Today | Repaired by hand |
|---|---|---|
| A, `garbled-keys-null-comment.json` | refused: 7 `extra_forbidden` and `usage_patterns.5.comments.volume### string_type` | null comment dropped: built, 7 fields ignored, `jobs.5.cpu都没_cores` among them; key also renamed: built, 6 ignored |
| B, `garbled-keys-truncated-server.json` | refused: 7 `extra_forbidden` and `usage_patterns.5.volume.per missing` | as the fix will: `server Princeton` and `request objects_duration_s` renamed, `momentsper` not (decision 5): still refused, `volume.per missing`, left to the retry of the sibling `unbuildable-answer-not-retried`. All three renamed by hand: refused, `Unknown server 'Object '` (the same sibling); with that server fixed: built, ignoring `servers.1.cloud`, `jobs.3.storage`, `usage_patterns.3.spot`, `usage_patterns.4.country in` |

## Reproduction

- `tests/unit_tests/application/test_ai_bootstrap_answer_noise.py` ›
  `bug-fixes-2026-11#noisy-key-repaired: a key with a spaced or non-ASCII run of noise is read as its field, and
  listed as a change` — unit, through `build_answer`, both scopes; fails on `dev@6bb0db79`:
  `server Princeton` → `refused: Job 'Recipe query' must reference exactly one of server or genai_api`;
  `request objects_duration_s` → `built: Recipe query 1 s | listed as a change: False` (0.05 stated);
  `cpu都没_cores` → `built: Recipe list 0.1 cores | listed as a change: False` (0.5 stated); web + edge
  `device Princeton` → `refused: edge_functions.0.device missing`. Each repaired case expects the value stated and a
  resolution other than `exact` whose `requested` names the key written and whose `resolved` names the field read
  (decision 4; the wording is the plan's). Its five cases kept as today pass today and must still:
  `momentsper` (plain letters, decision 5) → `refused: usage_patterns.0.volume.per missing`; `request_duration_ms`,
  `request_duration_minutes`, `country in` beside a set `country`, web + edge `ram_gb_avg` on a device without
  `ram_gb` → dropped and listed, default kept.
- `tests/unit_tests/application/test_ai_bootstrap_answer_noise.py` ›
  `bug-fixes-2026-11#null-comment-dropped: a comment the model wrote as null is dropped, and the answer is built` —
  unit, through `build_answer`, both scopes; fails on `dev@6bb0db79`:
  `refused: usage_patterns.0.comments.volume### string_type` (a noise key beside the real comment, as in answer A),
  `refused: servers.0.comments.cores string_type` (a known field's comment),
  `refused: edge_device_groups.0.comments.Gateway string_type` (web + edge).

Each reads its cases itself; the expected values were checked reachable by building the same answers with the keys
put back by hand.

## Fix approach

- `#noisy-key-repaired` — an unknown key is read as a field of its object's class when that field is the key with one
  run of noise removed, is still unset on the object, is the only such field, and the key's value is not null.
- `#null-comment-dropped` — a `null` in any `comments` dict is dropped before validation, in both scopes.

**The rule, as settled** (decisions 1, 2 and 5). An unknown key is read as a field of its object's class when all hold:

- the field is the key with one contiguous run removed, and it is the only field of the class that is;
- the field is still unset on the object, and the key's value is not null;
- the run is two characters or more and holds a space or a non-ASCII character;
- on a field that holds a number (every field carrying a unit, and `cores`, `gpus`, `value`…), the run does not end
  the key.

Over every recorded field key with a candidate (`ai_sandbox/runs/*/*__zai-glm-5-3-flash__r*.json`, every attempt's
`raw_output`, 118 answers with the two of the evidence, 63 distinct unknown field keys):

| Renamed | Kept apart, and why |
|---|---|
| `cpu都没_cores` → `cpu_cores` (run `都没`) | `momentsper` → `per`: the run `moments` is plain letters (decision 5); the answer stays refused, for the retry |
| | `ram_gb_avg`, `storage_gb_comment_placeholder`, `comments_extra`, `jobs_note`, `jobs-note`, `journeys_final`, `journeys_list`, `journeys_batch`, `journeys_2_placeholder`, `usage_patterns_2_placeholder`, `usage_patterns_batch_placeholder_removed`: the run is an `_`- or `-`-joined segment, a qualifier; the field is also set |
| `server Princeton` → `server` (` Princeton`) | `base_ram_gb+`, `/name`: a one-character ASCII run; set too |
| `request objects_duration_s` → `request_duration_s` (` objects`) | `country in`, `jobs note`: the guard accepts the run, the field is set |
| | `comments Strong`: field set and value null |

Every other unknown key has no field obtained by removing one run (`response_time_s`, `data_kB`, `ram`, `cloud`,
`storage`, `workload_fraction`, `existing_units`, `job`, `d淳ata`, `gen сай Giovanni_api_placeholder`…). Hypothetical
keys the guard refuses: `request_duration_ms` (`m`), `request_duration_minutes` (`minute`, plain letters),
`request_duration_msecs`, `request_duration_millis`, `data_transferred_kbits` (`its`), `request_duration_µs` (`µ`, one
character), `power_kw`, `carbon_intensity_kg_per_kwh` (`k`), `storage_gb_per_week` and `ram_gb_avg` (segments),
`data_transferred_kb per day` (ends the key on a number field), `countryname` (two fields: `name`, `country`).

**Where the repair belongs**: inside `validate_tolerating_extras`, on the `extra_forbidden` locations of the first
validation and before the test of `dsl.py:234`, then validated again: a rename resolves the `missing` error that would
otherwise refuse the answer, and the class of each location is found by following the schema's fields along it, as
`dsl.py:237-239` already follows the data. It serves both scopes and the sandbox (`ai_sandbox/run.py:155`) unchanged.

**Refused:**
- A clause for plain-letter runs (three ASCII letters or more, on a field that holds no number), which repaired
  `momentsper`: dropped by the user (decision 5), noise being what no field name holds.
- `difflib.get_close_matches` (cutoff 0.6): it finds two of the four and proposes `job` → `jobs` (a list for a
  string), and any similarity measure accepts `request_duration_ms` → `request_duration_s` (decision 1).
- A `model_validator(mode="before")` on `Strict`, each class repairing its own keys: it has no location to report,
  needs a validation context to collect the renames, and splits the extras handling over two places.
- Repairing null comments by renaming: `volume###` is set (its field `volume` has its comment), and a null carries no
  text to keep.

## Places that change

- `model_builder/application/ai_bootstrap/dsl.py:227-241` — `validate_tolerating_extras` renames the noisy keys before
  its extras test, and returns the renames, `#noisy-key-repaired`.
- `model_builder/application/ai_bootstrap/service.py:49-54` — `build_answer` adds each rename to the resolutions, shown
  under "Changes made to the AI answer" (decision 4), and its `narrate` sentence (`:50-51`, "a field the schema does
  not know is dropped and listed") says a noisy key of a known field is read as it, `#noisy-key-repaired`.
- `model_builder/application/ai_bootstrap/dsl.py:66-71` and the nine `comments` declarations (`:84, 91, 105, 112, 134,
  159, 166, 182, 199`) — one `comments` type that drops null entries before its items are validated,
  `#null-comment-dropped`.
- `ai_sandbox/run.py:155` — follows a change of the return of `validate_tolerating_extras`, `#noisy-key-repaired`.

## Beyond the reproduction

Other shapes of the same noise in the recorded outputs, which these two pieces do not hold. The user left them to the
retry (decision 6); the batch is not widened.

- **Noise in a value**: answer B's `"network": "momentsbile"` (`mobile`) is snapped to `wifi` as a fallback
  (`dsl.py:419-422`), listed under the changes but wrong, and never refused, so no retry sees it. Parked as
  `specs/backlog/ai-bootstrap-noisy-values/`.
- **Noise in a comment key**: answer B's step comment `user_time_spent_minutes_min`, a comment key `request_durations_s`,
  `request_duration_kb`, `data_transcribed_kb`: each stays an unattached comment, listed under the changes
  (`dsl.py:263-265`); never a refusal. The guard would refuse every one of them anyway (no space, no non-ASCII).
- **Plain letters in a key**: `momentsper` (answer B) refuses the answer; left to the retry (decision 5).
- **Top-level drafts**: `journeys_final`, `journeys_list`, `journeys_batch`, `journeys_2_placeholder`,
  `usage_patterns_2_placeholder` (`20261118-004330/03_smart_building_edge…r1`) hold whole draft sections beside a set
  `journeys`; dropped and listed, as they should be. Top-level notes (`jobs_note`, `jobs note`, `supplementary_notes`,
  `comments`) likewise.
- **An empty or null value where a value is expected**: no `null` on a required field in the recorded answers; one
  `"end_date": ""` refuses an answer (`date_from_datetime_parsing`, `20261118-091235/06_store_chain…r3`, retry). A null
  in `device_counts` would refuse as a null comment does. Neither is a comment, so `#null-comment-dropped` leaves them.
- **Not noise**: `journeys[].comments` (10 recorded, `JourneySpec` has no comments), a step without `name` (2), and the
  old-schema keys of the runs of 2026-11-17/18 (`existing_units`, `server_calls[].job`, `storage_gb_per_week`).
- A check for the fix: the recorded answers through `build_answer` once it lands should show the three renames above
  and no other, and no answer built today refused.

## Risks and side effects

- **A rename can turn a dropped key into a refusal** when the field is unset and the value does not fit it: `jobs note`
  holding a sentence, were `jobs` absent, becomes a `list_type` error. No recorded answer has it (every such key had its
  field set). Undoing a rename whose value then fails would hold it, at the cost of a second pass.
- **A space-joined qualifier on a non-number field** (`server backup`) is read as that field. Recorded: `country in`,
  `jobs note`, both on set fields.
- Two noisy keys for one unset field: the first renamed sets it, the second stays an extra (dropped and listed).
- The null-comment drop is silent: it carries no text, so nothing is lost; listing it would add noise to the summary.

## Flags

- Constitution §1: application layer only (`dsl.py`, `service.py`), no Django import, the library untouched.
- No saved shape, no migration: the answer is transient, and `ignored_fields` and resolutions live in the response only.
- No paid call: every reading here is of recorded answers. The newline statistic is the supervisor's.
- Order with the sibling `unbuildable-answer-not-retried`: answer B is built only once both land; both change
  `service.py` around `:46-54`. With `zero-duration-is-unset` all three touch the same module.
- Doc: `specs/design/journeys/ai-bootstrap.html:651` defines "Ignored answer fields" as unknown fields dropped; a
  repaired key is a change (decision 4), which that page's "changes made to the AI answer" should then name.

## Decisions

1. 2026-11-30, the user: a noisy key name is repaired by strict matching to a field of its object's class: the known
   field is the unknown key with one run of noise removed, and the field is still unset on the object. Not by general
   similarity.
2. 2026-11-30, the user: the removed run must look like noise, never like a unit (`request_duration_ms` must not become
   `request_duration_s`).
3. 2026-11-30, the user: a null comment is dropped instead of refusing the answer.
4. 2026-11-30, the user: a renamed key is shown as a change, under "Changes made to the AI answer": a
   resolution with its before and after (e.g. `jobs.1.server Princeton → server (noise removed)`), not in the ignored
   list.
5. 2026-11-30, the user: noise is a run holding a space or a non-ASCII character, nothing else; the clause for
   three plain letters or more is dropped. `momentsper` is not repaired: that answer is refused and goes to the retry
   of `unbuildable-answer-not-retried`. The full rule stands under "Fix approach".
6. 2026-11-30, the user: the other noise (a noisy value such as `"network": "momentsbile"`, an empty
   `"end_date": ""`, draft sections at the top level) is left to the retry; the batch is not widened. The silent case,
   `momentsbile`, is parked in `specs/backlog/ai-bootstrap-noisy-values/`.
