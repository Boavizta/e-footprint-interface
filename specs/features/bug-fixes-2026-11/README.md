# bug-fixes-2026-11

**Status:** diagnosed, and its decisions settled, on 2026-11-30: three diagnostics, seven reproductions here and
one in `e-footprint`. Next: `bug-fixes-plan`, in a fresh session, and a session run in `e-footprint` for the library
piece.

**Scope:** AI bootstrap generations that end in a refusal although the description is sound. Thirty calls of the
production model on one e-commerce description (Web only) gave four answers the builder refused and three provider
failures; the description's newlines played no part. The batch covers the refused answers: a job duration of 0, key
names carrying noise, a null comment, and an answer that cannot be built (a step naming a job never declared, a
reference cut short) and is never asked again. Provider failures (HTTP 429, the 45-second timeout) are outside it.

**Across repositories:** `zero-request-duration.md` names one piece of `e-footprint`, the library refusing a request
duration of 0 at input. Its reproduction is `e-footprint/tests/usage/test_job_zero_request_duration.py`; the
library's own plan takes it.

**A gate before shipping:** the retry can hold one request for 90 s. `unbuildable-answer-not-retried.md` § Flags
says which reading of Clever Cloud's front-proxy timeout passes it.

`diagnostics/evidence/` holds the four answers the model returned, as recorded on 2026-11-30. A noisy value read
silently as another is parked under `specs/backlog/ai-bootstrap-noisy-values/`.
