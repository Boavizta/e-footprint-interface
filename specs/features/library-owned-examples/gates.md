# Library-owned examples — gates

## Standing calls

- The editable sibling library supplies the seven packaged examples during development on `dev`.

## Post-run operations

1. When e-footprint publishes a release that includes all seven examples, follow the dependency update in the [release process](../../../RELEASE_PROCESS.md). Restore the published dependency and refresh the lock before merging to `main`.
2. Verify the release build shows seven cards with working documentation links. Open Industrial IoT and check for 15 sites with 50 sensors per site. Open Smart building and check for 40 buildings.

## Leads for the global review

- ~~Check the shared Start modeling journey and walkthroughs.~~ The separate AI picker sketch now opens the recorded screen. Chromium verified the link and its prompt action (`99909486`). [AI walkthrough](../../design/journeys/ai-bootstrap.html)
- ~~Check that the changelog presents the home entry and catalogue together.~~ The global review verified the consolidated entry. [Changelog](../../../CHANGELOG.md)
- ~~Check both routes to the catalogue resolver.~~ The isolated review probe loaded each of the seven scenario IDs through the picker POST and `/example/<id>/`. [Catalogue resolver](../../../model_builder/domain/services/example_catalog_service.py)
- ~~Check the dependency and release process together.~~ The global review verified the editable dependency and the instructions for returning to a published pin. [Dependency](../../../pyproject.toml) · [Release process](../../../RELEASE_PROCESS.md)

## Found on the way

- Journey rendering still reports unnamed and duplicate controls on the model canvases, including the clickable results container. The picker link warnings cleared after the tutorial names gained scenario context. [Home journey](../../design/journeys-generated/start-modeling-from-home.html) · [AI journey](../../design/journeys-generated/start-a-modeling-with-ai.html)

## End-of-run gate

- Production asset build passed. Jest passed 306 tests.
- Python passed 1,258 tests, with 4 skipped and 3 expected failures. An initial run used the wrong cache class in the temporary settings. The passing run used the application's `DatabaseCache` on its isolated database.
- Chromium passed 175 browser tests against a temporary local PostgreSQL 18 instance, with 1 skipped and 5 expected failures. The separate journey run passed all 7 cases.
- The parallel SQLite browser run had 173 passes and two calculus-graph failures where the iframe returned “Graph content expired”. Both passed in the full PostgreSQL run. [SQLite concurrency limitation](../../testing.md#flakiness)
- The delivery check passed for both lots. The tooling fix for approved journey titles (`65a6587c`) passed 350 TypeScript and 146 Python harness tests.

## Spend

```text
Usage snapshot: 386 requests · USD API-equivalent (tokens only) · rates 2026-12-01
Known subtotal: 5.9231; unpriced: 31; unattributed: 0
Known tokens: input 1,003,766; cached 51,308,032; write 0; output 88,853
Coverage: 0 source errors; 1 registered intervals missing measurements. Standard mode assumed for 386 requests.
  implementer: 1.9429 (follow-up 0.6369); 91 requests; gpt-6.2-sol; effort medium
  light: 0.1519 (follow-up 0.0000); 73 requests; gpt-6-luna; effort medium
  reviewer: 0.8099 (follow-up 0.0000); 33 requests; gpt-6.2-sol; effort high
  reviewer-global: 0.4394 (follow-up 0.0000); 15 requests; gpt-6.2-sol; effort high
  subagent: 0.2310 (follow-up 0.0000); 35 requests; codex-auto-review, gpt-6.2-sol; effort high, low, medium
  supervisor: 2.3480 (follow-up 0.0000); 139 requests; gpt-6.2-sol; effort high
  e-footprint-interface/library-owned-examples run A task 1: 1.3700; attempts 1; active 5.1 min
  e-footprint-interface/library-owned-examples run A task 2: 1.3828; attempts 1; active 0.0 min
Unassigned-to-task overhead: 3.1703. No inference about completed-task quality or subscription limits.
  Unpriced: codex-auto-review: unknown model (31 requests)
```
