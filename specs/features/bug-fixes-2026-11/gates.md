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

- `answer-repairs`: Check that retry runs the same repairs on both answers and that the sandbox preserves the raw input across its two validation passes so it can report one repair list. See `model_builder/application/ai_bootstrap/service.py` and `ai_sandbox/run.py`.
- `answer-retry`: Check that the sandbox's default Flash entry receives the same treatment of omitted usage as the production estimate. See `model_builder/adapters/ai_provider.py` and `ai_sandbox/providers.py`.
- `journey-reference`: Check that the authored journey, generated narrative, and summary agree about retry and generation estimates. See `specs/design/journeys/ai-bootstrap.html` and `model_builder/templates/model_builder/side_panels/ai_bootstrap_summary.html`.
