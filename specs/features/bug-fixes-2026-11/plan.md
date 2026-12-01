# AI bootstrap answer repairs

Repair usable answers locally, then ask for one corrected answer when parsing, validation or construction still fails.

## #bootstrap-journey-reference

Kind: refactoring

Use the generated journey and bootstrap narrative as the reference for the description panel, answer handling and summary.

The handwritten journey repeats those screens and their request sequence. Keep unique design decisions in their owning reference pages and retain any scenarios the generated journey cannot show.

Confirmed: **Replace the overlapping screens and request sequence in the handwritten AI bootstrap journey with links to the generated journey and narrative.**

## Bug: A zero job duration stops modeling generation

A description can be usable but yield a job with zero duration. The builder refuses the modeling. The job should use the library default and the summary should show that change. [Diagnostic](diagnostics/zero-request-duration.md)

## #zero-duration-is-unset

Omit zero request duration for CPU and GPU jobs and list that choice in the generated summary.

Subset the server-job fields before either constructor so the library chooses its own default. Display “request duration”, the job name and original `0 s`, “library default” and “zero duration omitted”. An unused duration comment follows ordinary unattached-comment handling. Clamping invents a duration. Replay the recorded zero-duration answer offline.

## #prompt-no-zero-duration

Tell the model to estimate durations and lifespans or omit them whenever it would write zero.

Append one shared instruction after loading either scope prompt. Both scopes and the sandbox read the same boundary. This keeps the instruction in one place. A paid comparison of answer rates is outside this delivery.

## Bug: Noisy field names and null comments cause refusals or lose values

An answer can be refused, or a job can silently use a default, because the model put stray characters in a field name or returned a null comment. Recover narrowly identifiable fields, show their renames, and drop empty comments. [Diagnostic](diagnostics/answer-noise.md)

## #noisy-key-repaired

Recover unambiguous noisy keys at schema validation and show their renames in the summary.

Use each initial extra location’s owning class. Require exactly one field obtainable by deleting one contiguous run of at least two characters containing a space or non-ASCII character. Require an unset target and non-null value. Numeric fields reject suffix removal. The first rename fills the target. Similarity could silently change units.

Changed: **Add a regression test for a numeric field followed by a unit suffix.** The approved plan already rejected numeric suffix removal. A key such as `request_duration_s ms` can also match by deleting an overlapping run. The test verifies that the field stays unset and the original key is ignored, so a millisecond value cannot become seconds → affects #noisy-key-repaired "a numeric field followed by a unit suffix stays ignored"; commit 48bff56a

Note: **Validate the value of a repaired key under its canonical name.** If the value fails validation, the retry uses the schema stage. The sandbox receives the same schema error through its shared validator.

## #null-comment-dropped

Drop null entries from declared comment mappings before validating their contents.

Reuse one mapping type across all schema comment declarations. Preserve the existing conversion of numeric comments to text and ordinary validation of other entries. A null has no text to display. Draft sections, noisy values and malformed non-comment inputs keep their existing handling.

## Bug: A correctable answer ends the generation on the first failure

When an AI answer refers to an undeclared job or otherwise cannot be built, the description panel returns a refusal even if a corrected answer would work. Give the provider one chance to correct its answer. [Diagnostic](diagnostics/unbuildable-answer-not-retried.md)

## #ask-again-once

Ask once more after a parse, schema or construction error and use the corrected answer if it builds.

Reuse the sandbox’s single-message format and 2,000-character cleaned error. Retry ValueError, TypeError, KeyError, ArithmeticError, AssertionError and InsufficientCapacityError within answer processing. Keep provider calls, memory aborts and session preparation, completeness and save outside that catch. The two-string port already supports the correction. Reissue the refusal on the second answer’s error.

Changed: **Give the rewritten invalid-answer test a title that describes the two-call behavior.** The approved plan repurposed the single-call test to check that two invalid answers exhaust the correction, preserve the refusal, and keep answer content out of logs. The new title identifies that coverage on the delivery page → affects #ask-again-once "two invalid answers exhaust the correction and keep answer content out of logs"; commit 01133f2f; commit e1950c42

## #count-both-calls

Count both calls in the successful generation’s completion and its estimates.

Keep the successful answer text and stop reason. Sum input tokens, output tokens and provider latency. Sum cached input only if both counts are known. Leave token totals unknown when either component is unavailable. The existing estimator accepts the aggregate directly.

Changed: **Keep omitted token counts unknown at the Mistral adapter.** The approved plan keeps totals unknown when either call lacks a count. The SDK supplies zero for omitted fields, so the adapter now reads only fields the provider supplied and preserves explicit zero and null. Cost stays unavailable when either token count is missing, and impact stays unavailable when the output count is missing, for one call or two → affects #count-both-calls "omitted Mistral token counts stay unknown"; commit cf38deee

## #disclose-retry

Show each scope’s retry cost and maximum wait upfront, and identify estimates that count two calls.

Web only shows ~0.12 US cent (USD 0.0012), up to ~0.3 US cent (USD 0.003) when asked again. Web + edge shows ~0.15 (USD 0.0015), up to ~0.4 (USD 0.004). Show available estimates and distinguish the approximate wait for AI requests from additional modeling preparation.

Changed: **Recapture both panels with the existing journey cases.** The approved plan marked the journey test for recapture. Its cases already visit the description panel in both scopes, so running them again captured the revised copy without a test-source change. Both cases passed and the generated journey was refreshed → unbuilt "Recapture the description panel in both scopes"; commit cc2fd886

Changed: **Describe an approximate wait and show estimates when available.** The approved panel promised a 90-second maximum and an estimate. Provider phase timeouts and modeling preparation make the total variable, and missing usage can leave estimates unavailable. Both scopes now explain those limits. The panel test checks the revised wording and still checks the prices and two-call summary → reason "Web only shows"; test "the description panel discloses a retry's cost and the wait"; affects #disclose-retry:scope-prices; affects #disclose-retry:maximum-wait; commit 639682b4

## #log-retry-kind

Log one warning when the provider is asked again, naming only the answer stage and exception class.

Log at the application retry boundary, where the stage and original exception are already known. Avoid passing diagnostic text, answer content, description or exception trace to the logger.

## Library delivery

The library already shipped zero-duration rejection for job construction and editing in `e-footprint@44f63013` and archived that plan in `bbcc8340`. #zero-duration-is-unset uses the library default independently of the input fix. The checkout already uses the fixed library.

## Delivery

- **answer-repairs** #zero-duration-is-unset #prompt-no-zero-duration #noisy-key-repaired #null-comment-dropped — Local repairs run before either answer can trigger retry. Replay recorded answers offline, including the noisy-key corpus, and check that previously buildable answers still build. Nothing blocks the next lot.
- **answer-retry** #ask-again-once #count-both-calls #disclose-retry #log-retry-kind — Both retry tests start with an undeclared job. The second call makes totals and disclosure reachable. Replay the four recorded answers offline. Before deployment, verify Clever Cloud’s front proxy passes approximately 100 seconds on preproduction and production.
- **journey-reference** (easy) #bootstrap-journey-reference — The generated journey and narrative can replace overlapping material after retry and disclosure land. The proxy gate applies to deployment.
