# Start from AI refuses an answer a second call would have built: production asks the model once

- **Status:** CONFIRMED (feature-sized: the diagnostic maps the current code and what to reuse)
- **Confidence:** high — the chain is read from the code and run by two reproductions at `generate`; the rescue rate
  is the sandbox's recorded runs (10 of 10 first-try build failures of the production model rescued by one retry).
  The time budget depends on a platform limit the repository does not document (§ Flags).
- **Reported:** the user, 2026-11-30: "I've had failures in the start from AI feature with the following prompt:
  [an e-commerce description in four paragraphs: browsing, purchasing, nightly batch, infrastructure]. I'm wondering
  whether that might be due to newlines. Investigate." **The newline hypothesis is disproven** (supervisor's run: 30
  calls of the production model on the description as LF, CRLF and one line fail at the same rate; 4 answers could
  not be built, 3 calls failed at the provider, which is outside this batch). The answers that no local repair can
  save are `evidence/undeclared-job.json` and `evidence/garbled-keys-truncated-server.json`; this diagnostic covers
  them by asking the model again, as the developer sandbox already does.

## Root cause

Production makes one request and builds its answer once: an answer the schema or the builder refuses ends the
generation, although the sandbox shows that the same model, given its answer and the error, corrects it.

1. `model_builder/adapters/views/views_ai_bootstrap.py:76` — `generate(description, scope, complete_mistral)`: the
   view calls the application once. In the reproduction the fake provider holds two answers, the second sound.
2. `model_builder/application/ai_bootstrap/service.py:61` — `completion = complete(system_prompt(scope), description)`:
   one call. Seen: `provider calls: 1`. Should be: a second call when the answer cannot be built.
3. `model_builder/application/ai_bootstrap/service.py:62` → `:53` `build_system(spec)` →
   `model_builder/application/ai_bootstrap/dsl.py:437` — `_lookup` raises. Seen:
   `ValueError: Unknown job 'Product page db' (known: ['Catalog search db'])`. On the recorded answer
   `evidence/undeclared-job.json` the same line raises with the eight declared jobs listed.
4. `model_builder/application/ai_bootstrap/service.py:62` — the exception leaves `generate`; nothing asks again.
   Should be: the description, the first answer and this error sent once more, and the second answer built. Seen:
   `second request carries the first answer: False`, `…its error: False`, `modeling's jobs: None`.
5. `model_builder/adapters/views/views_ai_bootstrap.py:80` — the except clause turns it into "The AI answer could not
   be built into a modeling. Review your description and try again." (`:84-85`).
6. `model_builder/application/ai_bootstrap/service.py:62` — the `Completion` returned is the one call's;
   `model_builder/application/ai_bootstrap/metrics.py:15` (`estimate_call`) estimates cost and impact from it. Once a
   retry exists, returning only the last call would undercount both. Seen today: no completion at all (refused).
   Should be: input tokens 1441 + 2475, output tokens 1592 + 2083, latency 42.06 + 12.21 s.

`garbled-keys-truncated-server.json` fails one stage earlier, in `validate_tolerating_extras`
(`model_builder/application/ai_bootstrap/dsl.py:227`): `ValidationError: 8 validation errors for ModelSpec
| servers.1.cloud | Extra inputs are not permitted [type=extra_forbidden, input_value='ovhcloud' …`. The sibling
diagnostic `answer-noise.md` repairs the noisy keys; what remains (`"server": "Object "`, no such server) fails at
`dsl.py:437` like step 3. Both are answer errors, which the retry covers.

## Reproduction

- `tests/unit_tests/application/test_ai_bootstrap_unbuildable_answer_not_retried.py` ›
  `bug-fixes-2026-11#ask-again-once: an unbuildable answer is asked again once with its error, and the second answer
  is built` — `bug-fixes-2026-11#ask-again-once`, unit (application
  boundary, no database); fails on `dev@6bb0db79`:
  `{'provider calls': 1} != 2 · {"modeling's jobs": None} != ['Catalog search db'] · {'refusal': "ValueError: Unknown
  job 'Product page db' (known: ['Catalog search db'])"} != None · second request carries the first answer / its
  error: False != True`.
- Same file › `bug-fixes-2026-11#count-both-calls: a generation asked again counts both calls' tokens, latency
  and cost` — `bug-fixes-2026-11#count-both-calls`, unit; fails on
  `dev@6bb0db79`: `{'input tokens': None} != 3916 · {'output tokens': None} != 3675 · {'latency s': None} != 54.27 ·
  {"cost is both calls'": False} != True · refusal "ValueError: Unknown job …" != None`. Today it fails at the
  refusal, as the first does; once `#ask-again-once` lands it still fails unless the returned completion counts both
  calls, so each piece turns its own test.
- `tests/unit_tests/adapters/views/test_views_ai_bootstrap_unbuildable_answer_not_retried.py` ›
  `bug-fixes-2026-11#disclose-retry: the description panel discloses a retry's cost and the wait; the summary says
  when both calls are counted` — `bug-fixes-2026-11#disclose-retry`, unit (view, Django test database); fails on
  `dev@6bb0db79`: `Web only: the retry's ceiling False · Web + edge: the retry's ceiling False · both scopes promise
  the generation's estimate False · the wait is told False · a retried summary says both calls are counted False`
  (`a first-try summary does not` already holds). The panel half fails for this piece's own reason (the copy is
  absent, `ai_bootstrap_input.html:31-33`); the summary half stays red after `#ask-again-once` and `#count-both-calls`
  until the summary reads the number of calls. The journey's `description-panel` screen changes too: the plan declares
  it as a planned screen.
- Same file › `bug-fixes-2026-11#log-retry-kind: a rescued generation logs one warning naming the stage and exception
  class, nothing of the answer` — `bug-fixes-2026-11#log-retry-kind`, unit (view, Django test database); fails on
  `dev@6bb0db79`: `rescued False · warnings naming the exception class 0 != 1 · the warning names the build stage
  False` (`content in the logs: []` already holds). It is written at the view so that it holds wherever the plan puts
  the warning (in `generate` or in the view). Once `#ask-again-once` lands, `rescued` turns and the warning count
  stays 0 until this piece.

The view tests run on pytest-django's test database, which is per process here: `settings.py:105-110` gives SQLite
(no `.env.local`, so the branch of `settings.py:206-208` is not taken), whose test database is
`file:memorydb_default?mode=memory&cache=shared`, in memory; sessions are database-backed and the cache is
`LocMemCache` (`settings.py:157-161`), both per process. No other session's test run shares them.

The fake provider is a `Mock` with `side_effect=[first, second]`, each a `Completion` as `complete_mistral` returns
it (`stop_reason="stop"`, tokens and latency of the sandbox's recorded retried call
`ai_sandbox/runs/20261123-114118/07_support_assistant_named_models__zai-glm-5-3-flash__r1.json`). The first answer is
`undeclared-job.json` reduced to one server, one declared job, one step listing that job and the undeclared
`Product page db`, and one usage pattern; the second is the same answer without `Product page db`, as the model's own
comment on that step says it meant ("Product page db merged with catalog search db"). `USE_BOAVIZTAPI_PACKAGE=1`
keeps the build offline.

**What the assertions leave open.** "The second request carried the first answer and its error" is read from every
string of the second call's arguments, whatever shape the port gives them (`texts()` walks arguments, lists, dicts and
dataclasses): it holds for the sandbox's single user message and for a multi-turn port alike. It asserts the error by
its message `Unknown job 'Product page db'`, not its framing. With the user's decision ("as the sandbox does") it can
tighten to `complete.call_args_list[1].args == (system_prompt("web"), RETRY_PROMPT.format(…))` once the text is moved
into the application. `#count-both-calls` asserts no field for the number of calls: the decision puts it in
`Completion` but names no field, and the summary sentence of `#disclose-retry` (shown only when asked twice) is what
holds it; its reproduction is unchanged, and fails for its own reason already (tokens, latency and cost).

`#disclose-retry` asserts the settled sentences except the word before the figures: "up to" and
"0.3 US cent (USD 0.003) when the first answer cannot be built and is asked again" (Web + edge 0.4, 0.004), not
the "~" before the figures (§ Decisions: the copy writes "~", taken at triage). `#log-retry-kind` reads the stage as the word
"build" and the class as `ValueError` in one warning, its other words free; the content checked absent is the
description's and the answer's sentinels and the error text (`Product page db`, `Unknown job`).

A test-side stand-in of the fix (a loop around `build_answer` in a scratch script, never in the working tree) turns
both application tests; returning only the second completion turns the first and not the second.

## Current code and what to reuse

**What the sandbox's retry sends.** `ai_sandbox/run.py:215-224` `RETRY_PROMPT`: the case's description, then
`---`, "Your previous answer was:" and the raw previous output, "It failed with this error:" and the error, "Return the
corrected complete JSON object." It is **one user message**, the system prompt unchanged (`run.py:268`, then
`run.py:239` `providers.complete(model, service.system_prompt(scope), prompt, effort)`). For the production model at
its pin (no `--effort`), `ai_sandbox/providers.py:152-154` delegates to `complete_mistral(system, prompt)`: the
recorded retries of 2026-11-23 (3 of the 10 rescues) went through the production adapter and its two-argument port.
The error is `model_error` (`run.py:229-235`): the first failed stage's text, pydantic's "For further information
visit …" lines removed; the stage texts are `f"{type(error).__name__}: {error}"[:2000]` (`run.py:197`) or
`str(error)[:2000]` for the schema (`run.py:160`). Export failures are not retried, being ours (`run.py:230`).

**What production reuses as is.**
- The port. `complete: Callable[[str, str], Completion]` (`service.py:58`) and `complete_mistral(system_prompt,
  description)` (`model_builder/adapters/ai_provider.py:43`, messages at `:52`) carry a second turn without change: the
  retry is a second call whose user text is the retry prompt. No adapter edit, and `tests/unit_tests/adapters/
  test_ai_provider.py:24` (the exact request of one call) stays true.
- `RETRY_PROMPT` and the error cleaning of `model_error`, moved into `model_builder/application/ai_bootstrap/
  service.py` and imported by `ai_sandbox/run.py`, so that the sandbox measures the text production sends.
- The summing of `SUMMED_KEYS` (`run.py:225`, `:273-275`) for the returned `Completion`.

**What production must change.** `build_answer` drops the parse error: `data, _, error = parse_json(text)` then
`raise ValueError("Invalid JSON answer")` (`service.py:46-48`). The retry must send `error` (the `JSONDecodeError`
text the sandbox sends, `run.py:248`).

**Where the loop belongs.** In `generate` (`service.py:57-62`), the application service: it already owns the
answer's parsing, validation and construction (`build_answer`, `service.py:45`), has no Django or adapter import
(constitution §1.1), and the view keeps one call to it (`views_ai_bootstrap.py:76`). The scope's prompt is looked up
once before the first call (`system_prompt(scope)`, `service.py:42`), so an unknown scope still raises `KeyError` with
no provider call (`tests/unit_tests/adapters/views/test_views_ai_bootstrap.py:272`).

**Which failures are retried** (the user's decision covers parse, schema and build):

| Stage | Today | Retry |
|---|---|---|
| Parse: `service.py:46-48` | `ValueError("Invalid JSON answer")` → "could not be built" (`views_ai_bootstrap.py:80-85`) | **In** |
| Schema: `validate_tolerating_extras`, `dsl.py:227-240` | pydantic `ValidationError` (a `ValueError`) → same | **In** |
| Build: `build_system`, `dsl.py:729`, the library constructing and computing the `System` | `ValueError` (`dsl.py:437`, duplicates, `must reference exactly one of server or genai_api`), `TypeError`, `KeyError`, `ArithmeticError`, `AssertionError`, `InsufficientCapacityError` → same | **In.** The library computes as it builds: the sandbox's `InsufficientCapacityError` retries were build-stage failures (`run.py:174`, `:196`), 3 of the 10 rescues |
| Memory limit during the build: `ComputationMemoryLimitExceeded`, caught at `views_ai_bootstrap.py:81` | → same message | **Out.** The guard latches: once tripped, `must_abort` requires `not self._limit_exceeded` (`e_footprint_interface/computation_memory_middleware.py:218-220`, set at `:235`), so a second build in the same request would compute unguarded |
| Provider: `ProviderError` (`ai_provider.py:60`, `:74`) | "The AI provider could not complete the request" (`views_ai_bootstrap.py:77-79`) | **Out** (outside the batch). A provider failure on the second call ends the generation the same way |
| `prepare_system_for_session` (`views_ai_bootstrap.py:92`; `views.py:46-61`: upgrade, import, recompute) | → "could not be computed" (`:99-102`) | **Out.** Our serialization round trip, the sandbox's "export" stage, which it does not retry (`run.py:230`) |
| `SystemValidationService().validate_for_computation` (`views_ai_bootstrap.py:95`, `:103-106`; no usage pattern, journey without step, edge gaps: `system_validation_service.py:40-71`) | "The generated modeling is incomplete. Describe its usages and infrastructure, then try again." | **Out** (the user, 2026-11-30) |
| Size limit: `PayloadSizeLimitExceeded` (`:96-98`, `:111-113`) | "exceeds this workspace's size limit" | **Out.** A second answer of the same description is as large |
| Memory limit at save (`:114-116`) | "within this instance's memory limit" | **Out**, as above |

**Time.** One call is bounded at 45 s (`timeout_ms=45000, retries=None`, `ai_provider.py:53`); two calls at 90 s, plus
the builds (the sandbox's `compute_s`, build and compute of an answer: median 0.07 s, max 8.71 s over 101 records of
the production model) and the view's preparation, validation and save. The request crosses:

| Limit | Line | 90 s + build |
|---|---|---|
| gunicorn worker timeout 120 s, sync worker (no `worker_class`), `workers = 1`, no thread | `gunicorn.conf.py:13-14` | Survives, about 20 s of margin. **But the instance serves nothing else meanwhile**: one sync worker per scaler, so every other user on that instance waits up to 90 s instead of 45 s |
| nginx `proxy_read_timeout` / `proxy_send_timeout` / `proxy_connect_timeout` 240 s | `docker/conf/nginx.conf:24-26` | Survives |
| Supervisor: no request limit | `docker/conf/supervisord-prod.conf:36-47` | Not a limit |
| Traefik: no timeout set; local Docker only, not production | `docker/conf/traefik.yml:11-20`, `docker/README.md:58-61` | Not in production |
| Clever Cloud's front proxy | not documented: `DEPLOY_TO_PROD.md`, `RELEASE_PROCESS.md` name no request timeout | **Unknown: a gate** |
| HTMX `timeout`: htmx 2.0.6 default 0 (none); the page's config sets only `defaultSettleDelay` | `theme/templates/base.html:14-15` | Survives |
| Browser: an XHR with no timeout | (browser default) | Survives (hypothesis: no browser cuts an XHR at 90 s) |

Meanwhile the browser shows every enabled button disabled (`hx-disabled-elt="button:not(:disabled)"`,
`model_builder/templates/model_builder/side_panels/ai_bootstrap_input.html:26`) and the base loading bar animating
(`theme/static/scripts/loading_bar.js:1-6`, `theme/templates/base.html:33`); no word says how long it can take. A
platform cut would be a request with no response, out of scope here (`.agents/repository.md` § "Planning checks").

**Cost and impact.** The retry's input is the system prompt, the description, the first answer and the error: in the
recorded retries 2,143 to 2,833 input tokens against about 1,440 for a first call, and a full answer out. Recorded
totals: 0.101 → 0.243 US cent, 0.069 → 0.157, 0.102 → 0.215 (2.1× to 2.4× the first call). At the observed rate
(4 of 30; 10 of 104 sandbox records), the mean cost of a generation rises by roughly 15 %, from about 0.12 to about
0.14 US cent (an estimate from those rates).
- `Completion` (`service.py:14-21`) needs the summed `input_tokens`, `output_tokens`, `latency_s` (and
  `cached_input_tokens`, `None` as today), and the number of calls (the user, 2026-11-30). `estimate_call` needs
  no change: its cost is linear in tokens (`metrics.py:26`), and EcoLogits' impact is additive: `llm_impacts` of the
  two recorded calls gives 0.000386812 + 0.000246591 kg, and of their sums 0.000633403 kg, the same to the printed
  digits.
- Copy that changes (`specs/design/writing-style-guide.md`: "US cent" figures, ×, CO2-eq):
  `ai_bootstrap_input.html:31` and `:32` ("Indicative cost: about 0.12 US cent (USD 0.0012)" / "about 0.15 US cent
  (USD 0.0015)", and "A call-specific estimate will be shown after generation.", no longer one call);
  `ai_bootstrap_summary.html:19-23` (the estimates, now of the generation; a line when asked twice). The
  impact line "typically below 1 g CO2-eq" holds (0.63 g for the two recorded calls).

**Privacy and logging.** The second call sends what the first did (system prompt, description) plus the first answer,
which is Mistral's own output, and the error text: names and values taken from that answer (`dsl.py:437` lists the
answer's declared names; pydantic quotes `input_value` excerpts of the answer and field paths; library errors name the
answer's objects and figures, for example `InsufficientCapacityError: Room sensor has available lifespan capacity of
10.0 year …`). Nothing of the session, the other slot or the server goes with it (hypothesis for library error texts in
general; the recorded ones hold it). So "your description is sent to Mistral" (`ai_bootstrap_input.html:31-32`)
still holds, sent twice. "We do not log your prompt or the generated response" (`:33`) holds as long as the retry
logs nothing but a kind: the view logs nothing on an answer refusal today (`views_ai_bootstrap.py:80-85`), and the
architecture page allows a failure's kind only (`specs/architecture/layers-and-wrappers.html#ai-bootstrap`).
Consequence: production does not know its refusal or rescue rate; this batch needed 30 paid calls to measure it
(decided: a retry is logged by kind, `#log-retry-kind`).

**What narrates and tests this flow, and what the pieces touch.**
- `tests/unit_tests/application/test_ai_bootstrap_service.py:69-73` `test_generate_does_not_retry_invalid_answer`
  asserts the opposite of the decision (`complete.assert_called_once()` on an invalid answer). `#ask-again-once`
  rewrites it (a bad answer twice: two calls, then the refusal). `:19` (a sound answer, one call) and `:30`, `:63`
  (`build_answer` refusals) stay.
- `tests/unit_tests/adapters/views/test_views_ai_bootstrap.py`: `:155` (bad answers, the same `Mock` answer twice: still
  refused, still no answer text in the logs), `:177` (stage rejections not retried), `:272` (unknown scope, no call),
  `:109`/`:132` (`call_count == 1` on success) all stay true; a view test of the summary line comes with
  `#disclose-retry`.
- `tests/unit_tests/adapters/test_ai_provider.py`: untouched (port unchanged).
- `tests/narratives/test_ai_bootstrap.py`: the narrated sentence "**One request** carries the scope's `system_prompt`
  and the description to the provider." (`service.py:59`) becomes false; the retry gets its own `narrate` and the
  narrative a case for it (`narrative-write`). `test_an_answer_outside_the_schema_saves_nothing` (around `:152`) now
  crosses two calls and still refuses. The journey page's recorded copy of the sentence
  (`specs/design/journeys-generated/start-a-modeling-with-ai/cases/0036-asks-for-edge-devices-too.json:1304`) is
  regenerated by the journey run.
- `tests/e2e/journeys/test_start_a_modeling_with_ai.py`: the `description-panel` screen (`:28`, `:45`) captures the
  disclosure copy `#disclose-retry` changes: a planned screen. `tests/e2e/test_ai_bootstrap.py:157-177` asserts
  "USD 0.0012", "USD 0.0015", "below 1 g CO2-eq" are contained: it holds if those figures stay.
- The sandbox: `tests/integration/test_ai_bootstrap.py` covers `evaluate` and `replay`, not `run_one`'s retry; moving
  `RETRY_PROMPT` keeps it green.
- **`ai-bootstrap-edge` marks**: no `built(...)`, `{% built %}` or `planned(...)` call stands in
  `service.py`, `ai_provider.py`, `views_ai_bootstrap.py`, `metrics.py`, `dsl.py` or the two side-panel templates
  (grep of `ai-bootstrap-edge#` under `model_builder/`, `theme/`, `ai_sandbox/`: none). Its marks are test titles
  (`@titled("ai-bootstrap-edge#…")` in the service, view, narrative and e2e tests); the pieces change none of those
  tests' lines, except that the archive strip and these pieces both touch `test_ai_bootstrap_service.py`.

**Reference sentences the decision makes false.**
- `specs/design/journeys/ai-bootstrap.html:315` "built from one AI request"; `:451` "one request, the page locked
  while it runs"; `:531` "Build my modeling — one request"; `:532` "Submitting sends one request to the AI provider,
  with the description and nothing else."; the "Unbuildable answer" state (`:586`) now follows a second refusal.
- `specs/architecture/layers-and-wrappers.html:76`: "owns the scope table, answer parsing, validation and construction"
  needs the retry; "The shared `ai_provider.py` makes one bounded request" stays true of one call but now reads as the
  whole generation, and "Developer evaluation and replay reuse the application service" gains the retry text.
- `INSTALL.md:172-174`: "Local CLI evaluation has separate developer-provider and retry options" implies production has
  none.
- `ai_sandbox/README.md:46-48` ("Its HTTP adapter calls the shared application service and bounded Mistral adapter")
  and `:50-55` (the retry described as the sandbox's own): no sentence there says "single call"; they need the retry
  text named as production's.
- `model_builder/application/ai_bootstrap/service.py:59` (the narrated sentence above).

## Fix approach

- `#ask-again-once` — `generate` looks the scope's prompt up once, calls, and on an answer error (parse, schema,
  build: `ValueError` including pydantic's, `TypeError`, `KeyError`, `ArithmeticError`, `AssertionError`,
  `InsufficientCapacityError`; never `ComputationMemoryLimitExceeded` or `ProviderError`) calls once more with
  `RETRY_PROMPT` (description, first answer, `f"{type(error).__name__}: {error}"` cleaned and capped as the sandbox
  does), then builds the second answer; a second refusal raises as today. `build_answer` keeps the parse error in its
  `ValueError`. `RETRY_PROMPT` and the cleaning move from `ai_sandbox/run.py` to the service; the sandbox imports them.
  Docs and narrative sentences above.
- `#count-both-calls` — the `Completion` `generate` returns sums both calls' tokens and latency and holds the number
  of calls; `estimate_call` unchanged.
- `#disclose-retry` — the input panel's cost line, estimate promise and wait, and the summary's line when the number of
  calls is two, in the settled words (§ Decisions).
- `#log-retry-kind` — one warning when an answer is asked again, holding the stage (parse, schema, build) and the
  exception class, never the error text, the description or the answer, as `ai_provider.py:59` and `:73` log a
  provider failure. Recommended place: the retry in `generate` (`service.py:61-62`), where both are known, through
  the standard `logging` module, which constitution §1.1 leaves open to the application; the alternative, the view
  after `generate` returns (`views_ai_bootstrap.py:76`), needs the kind carried out in the result. The reproduction
  holds either.

Refused: a multi-turn port (`complete(system_prompt, messages)`, the first answer as an assistant turn): a change of
the adapter and of the sandbox's three adapters, for a form no recorded run has measured; the decision says "as the
sandbox does". The loop in the view: puts answer handling in the adapter (constitution §1.1 keeps it in the
application). SDK retries (`retries=` of `ai_provider.py:53`): they repeat the same request and fix no answer.

## Places that change

- `model_builder/application/ai_bootstrap/service.py:45-62` — `build_answer` keeps the parse error; `generate` asks
  again once; the narrated sentence at `:59`; `RETRY_PROMPT`, `#ask-again-once`.
- `model_builder/application/ai_bootstrap/service.py:14-21` — `Completion` summed (and the count of calls),
  `#count-both-calls`.
- `ai_sandbox/run.py:215-235` — imports the retry text and its cleaning from the service, `#ask-again-once`.
- `model_builder/templates/model_builder/side_panels/ai_bootstrap_input.html:31-32`,
  `ai_bootstrap_summary.html:18-25` — copy, `#disclose-retry`.
- `model_builder/application/ai_bootstrap/service.py:61-62` — the retry's warning, `#log-retry-kind` (or
  `views_ai_bootstrap.py:76`, if the plan logs it at the view).
- Docs: `specs/architecture/layers-and-wrappers.html:76`, `specs/design/journeys/ai-bootstrap.html:315,451,531-535`,
  `INSTALL.md:172-174`, `ai_sandbox/README.md:46-55`, `#ask-again-once`.

## Beyond the reproduction

- A planned test: an answer refused twice makes two calls and is refused with today's message, the second answer's
  text nowhere in the logs (rewrites `test_ai_bootstrap_service.py:69`).
- A planned test: a `ComputationMemoryLimitExceeded` during the first build is not retried (one call).
- A planned test: an unknown scope still makes no call (`test_views_ai_bootstrap.py:272` holds it today).
- A planned test: the parse error text reaches the second request.
- A gate for the user: the request timeout of Clever Cloud's front proxy on preprod and production, read from the
  platform's documentation or console (or a request held 100 s on preprod), before the retry ships.
- A sweep, free of inference: replay the four recorded answers of `evidence/` through the fixed `build_answer` with the
  sibling repairs, to confirm which ones still need the retry (expected: `undeclared-job`, and
  `garbled-keys-truncated-server` once its keys are repaired).

## Risks and side effects

- A retried generation costs 2.1× to 2.4× one call and takes up to 90 s of provider time; a twice-refused one costs
  that and still refuses.
- One sync gunicorn worker per instance (`gunicorn.conf.py:13`): a 90 s generation blocks every other request of that
  instance for its length. Already 45 s today.
- A second answer may build where the first failed, and still be poorer than a first-try one: the summary's review
  checklist stays the safeguard.
- Order with the sibling diagnostics: their local repairs live in `build_answer` and `dsl.py`, which run on each answer
  before the retry decides; the pieces touch `service.py` together, so the plan orders them, repairs first.

## Flags

- **A paid call**: a retry adds a second inference call on about one generation in eight; its cost and impact are
  disclosed (`#disclose-retry`).
- **A gate only the user can pass, before shipping** (the user, 2026-11-30): the request timeout of Clever Cloud's
  front proxy on preprod and production, undocumented in the repository, against a generation of up to about 100 s.
  It passes on a reading that a request of about 100 s gets its response: the platform's documentation or console
  stating a timeout above 100 s, or a preprod request held 100 s by the server that returns 200. A lower limit
  reopens the time budget (no retry once the first call took long, or a shorter second call) before anything ships.
- **Constitution §1.1** respected: the loop stays in the application, which imports no Django or adapter;
  `ComputationMemoryLimitExceeded` comes from `model_builder/domain/exceptions.py`.
- No migration, no saved shape (nothing of the generation is saved), no library change.

## Decisions

- 2026-11-30 — the user: an unbuildable answer is asked again once, with the error fed back, as the sandbox does.
  Local repairs (a duration of 0, noisy key names, a null comment: the two sibling diagnostics) run first, so the
  retry is spent only on what they cannot hold.
- 2026-11-30 — the user: **45 s per call is kept** (90 s worst case). Shipping is gated on a reading of Clever Cloud's
  front-proxy timeout (§ Flags).
- 2026-11-30 — the user: the "incomplete" refusal of `SystemValidationService` is **not retried**.
- 2026-11-30 — the user: **the proposed copy is taken.** Input panel: "about 0.12 US cent (USD 0.0012), up to about
  0.3 US cent (USD 0.003) when the first answer cannot be built and is asked again" (Web + edge: 0.15 and 0.4),
  "An estimate for this generation will be shown after it." in place of "A call-specific estimate…", and "A
  generation can take up to a minute and a half." Summary, when asked twice: "The first answer could not be built and
  was asked again; these estimates count both calls." `Completion` holds the number of calls.
  Its "about" before the figures is replaced with "~" by the next decision.
- 2026-11-30 — the user: a retry is **logged by kind only**: one warning with the stage and the exception class, never
  the error text, the description or the answer (`#log-retry-kind`).
- 2026-11-30 — taken at triage (the supervisor): the disclosure sentences write an approximation with "~" before the
  number, as `specs/design/writing-style-guide.md` § Numbers rules ("Approximation: **~** before a number"), which
  also corrects the panel's existing "about 0.12" and "about 0.15". The two cost sentences then read:
  - Web only (`ai_bootstrap_input.html:31`): "Indicative cost: ~0.12 US cent (USD 0.0012), up to ~0.3 US cent
    (USD 0.003) when the first answer cannot be built and is asked again."
  - Web + edge (`ai_bootstrap_input.html:32`): "Indicative cost: ~0.15 US cent (USD 0.0015), up to ~0.4 US cent
    (USD 0.004) when the first answer cannot be built and is asked again."
  The reproduction of `#disclose-retry` asserts neither "about" nor "~" and stays as it is.
