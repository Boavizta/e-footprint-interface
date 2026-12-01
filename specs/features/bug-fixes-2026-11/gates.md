# November AI bootstrap bug fixes — gates

## Standing calls

- Replay the recorded answers offline and use the local fake provider for browser tests. The plan leaves paid answer-rate comparisons outside this delivery.

## Post-run operations

1. Before deploying the retry, verify that Clever Cloud's front proxy can keep an HTTP request open for approximately 100 seconds on both preproduction and production. Record the observed request duration and HTTP status for each environment from a controlled delayed response. A proxy timeout leaves deployment pending.

   Preproduction result:

   Production result:

## Found on the way

- Four integration assertions fail on the approved baseline and the repair lot. The default reference system and the `ai_chatbot`, `genai_video`, and `iot_industrial` example JSON files contain library version `27.1.0`, while the local editable source reports `27.2.0`. The version field is the sole difference in the example round trips. The failing tests are `tests/integration/test_efootprint_version.py` and `tests/integration/test_intro_examples_load_and_compute.py`.

## Leads for the global review

- ~~`answer-repairs`: Check that both attempts run the same repairs and that the sandbox preserves raw input for its repair list.~~ Offline probes showed the successful answer contributes its repair list once and the sandbox preserves the original input across both validations. See `model_builder/application/ai_bootstrap/service.py` and `ai_sandbox/run.py`.
- ~~`answer-retry`: Check omitted usage in the sandbox's default Flash entry.~~ An offline probe confirmed that the shared adapter preserves omitted usage through to estimate suppression. See `model_builder/adapters/ai_provider.py` and `ai_sandbox/providers.py`.
- ~~`journey-reference`: Check retry and generation estimates across references.~~ The authored journey, narrative and summary agree on one correction, one save and estimates for the calls used. `639682b4` corrects the input panel's wait and estimate availability wording.

## End-of-run gate

The gate ran against `639682b4` on local services.

| Check | Result |
|---|---|
| Python without E2E and the browser-based harness tests | 1,412 passed, four known fixture version failures listed above |
| Harness journey tests | 14 passed |
| Ordinary browser suite | 167 passed, one expected failure |
| AI bootstrap browser tests | 8 passed |
| AI bootstrap scope journeys | Both passed and the generated journey was refreshed |
| Jest | 306 passed |
| JavaScript development build | Passed |

The valid Python run collected stories. An initial run with collection disabled could not exercise the collector tests. The journey renderer reported accessibility observations for emoji names and unnamed controls.

## Spend

```text
Usage snapshot: 527 requests · USD API-equivalent (tokens only) · rates 2026-09-30
Known subtotal: 0.1430; unpriced: 471; unattributed: 0
Known tokens: input 1,290,872; cached 73,630,464; write 0; output 130,570
Coverage: 0 source errors; 8 registered intervals missing measurements. Standard mode assumed for 527 requests.
  implementer: 0.0000 (follow-up 0.0000); 148 requests; gpt-6.2-sol; effort medium
  light: 0.0558 (follow-up 0.0000); 29 requests; gpt-6-luna; effort medium
  reviewer: 0.0000 (follow-up 0.0000); 83 requests; gpt-6.2-sol; effort high
  reviewer-global: 0.0000 (follow-up 0.0000); 26 requests; gpt-6.2-sol; effort high
  subagent: 0.0872 (follow-up 0.0000); 54 requests; codex-auto-review, gpt-6-luna, gpt-6.2-sol; effort high, low, medium
  supervisor: 0.0000 (follow-up 0.0000); 187 requests; gpt-6.2-sol; effort high
  e-footprint-interface/bug-fixes-2026-11 run A task 1: 0.0000; attempts 1; active 1.3 min
  e-footprint-interface/bug-fixes-2026-11 run A task 2: 0.0000; attempts 1; active 2.5 min
  e-footprint-interface/bug-fixes-2026-11 run A task 3: 0.0000; attempts 0; active 0.0 min
Unassigned-to-task overhead: 0.1430. No inference about completed-task quality or subscription limits.
  Unpriced: gpt-6.2-sol: unknown model (453 requests)
  Unpriced: codex-auto-review: unknown model (18 requests)
```
