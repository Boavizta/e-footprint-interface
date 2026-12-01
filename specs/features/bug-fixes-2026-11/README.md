# bug-fixes-2026-11

**Status.** All three interface lots are implemented and reviewed. Delivery decisions are on the
[delivery page](../../comprehension_harness/plans/bug-fixes-2026-11-delivery.html). The `e-footprint`
fix has shipped and its plan is archived.

**Scope:** AI bootstrap generations that end in a refusal although the description is sound. Thirty calls of the
production model on one e-commerce description (Web only) gave four answers the builder refused and three provider
failures; the description's newlines played no part. The batch covers the refused answers: a job duration of 0, key
names carrying noise, a null comment, and an answer that cannot be built (a step naming a job never declared, a
reference cut short) and is never asked again. Provider failures (HTTP 429, the 45-second timeout) are outside it.

**Across repositories.** The library rejects a request duration of 0 at input as of `44f63013`.
Its regression test is `e-footprint/tests/usage/test_job_zero_request_duration.py`.

The [gates](gates.md) record the local checks and the Clever Cloud front-proxy verification due before deployment.

`diagnostics/evidence/` holds the four answers the model returned, as recorded on 2026-11-30. A noisy value read
silently as another is parked under `specs/backlog/ai-bootstrap-noisy-values/`.
