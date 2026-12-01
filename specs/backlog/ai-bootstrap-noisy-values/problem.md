# A noisy value in an AI answer is snapped to a wrong choice, silently

**Status:** Parked; no implementation scheduled.
**Recorded:** 2026-11-30, from the diagnosis of `bug-fixes-2026-11` (answer noise in Start with AI).

## Problem and evidence

The production model (zai-glm-5-3-flash) sometimes writes noise into a value, as it does into key names. A noisy
value of a field the builder snaps to a short list is not refused: it falls back to a default, and the modeling is
built wrong.

- The recorded answer writes `"network": "momentsbile"` for the usage pattern "Browse Poland" (line 221),
  smartphone visits whose comment says "assumed on mobile network". Mobile was meant.
  Retrieve it with
  `git show 74efe352:specs/features/bug-fixes-2026-11/diagnostics/evidence/garbled-keys-truncated-server.json`.
- [`_Shared.network`](../../../model_builder/application/ai_bootstrap/dsl.py) (`dsl.py:418-426`) finds no entry for
  it in `NETWORK_ALIASES` (`dsl.py:377-382`), takes `wifi` and records `Resolution("network", "momentsbile", "wifi",
  "fallback")`. The summary lists it under "Changes made to the AI answer", but nothing tells the user it is wrong,
  and the footprint uses the wifi network's intensity.
- `_Shared.devices_for` (`dsl.py:406-416`) falls back to `laptop` the same way. An unknown country is refused
  instead (`dsl.py:428-432`).

Because the answer is built, the retry the batch adds for refused answers (`unbuildable-answer-not-retried`) never
sees it.

## Why parked

The user left value noise to the retry and did not widen the batch (2026-11-30). This case is the one the retry
cannot reach. It is the only network or device value outside the aliases in the 118 recorded answers of the
production model (`ai_sandbox/runs/*/*__zai-glm-5-3-flash__r*.json` and the batch's evidence).

## Constraints and questions

- What makes a value noise rather than an unknown word? The key repair of the batch takes a run holding a space or a
  non-ASCII character; `momentsbile` is plain letters, so that rule alone would not catch it.
- Should a value that matches no alias be refused (and so retried) instead of falling back? That would also refuse
  values the aliases simply lack today (`fallback` resolutions that are right).
- Which fields: the network, the device archetype, the catalog names of `catalogs.py` (cloud provider, instance
  type, GenAI model), which snap by prefix and containment?
- If repaired, how is the user told: a resolution, as the batch does for a renamed key?
