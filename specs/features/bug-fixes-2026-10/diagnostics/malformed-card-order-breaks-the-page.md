# A file whose card order is malformed breaks the page: an id that cannot be hashed reaches the merge

- **Status:** CONFIRMED
- **Confidence:** high. Reproduced through the real views, and green with the fix in a scratch copy.
- **Reported:** not by a user. Found on 2026-12-01 while planning the card order's bugs, by opening files with invalid
  settings. No file of this kind is known: the application writes none, and the view that saves a drag refuses them.

## Root cause

The canvas checks that the saved order is a mapping of lists, and never what the lists hold. The merge looks each id up
in a dictionary, and Python cannot hash a list or a mapping.

1. `model_builder/domain/interface_config.py`, `normalize_interface_config`: each read of the settings goes through it.
   It normalizes the simplified inputs and leaves the card order as it is.
2. `model_builder/adapters/card_order.py`, `ordered_card_lists`: an order that is no mapping is read as empty.
   `stable_rank_merge` ignores a list that is none.
3. `model_builder/adapters/card_order.py`, `stable_rank_merge`, `if web_id in objects_by_id`: **the failure.** With
   `[["x"]]`, `TypeError: unhashable type: 'list'`; with `[{}]`, the same for `'dict'`. Expected: the id is ignored. A
   number or `null` is ignored today, as they can be hashed.

Opened on its own, such a file stays in the session, so `GET /model_builder/` answers 500 from then on. Added as a
second model, it gets a 500 and the page still opens.

## Reproduction

- `tests/integration/test_malformed_card_order.py` › `a file whose saved card order is malformed opens, and its page
  reloads` — `bug-fixes-2026-10#card-order-cleaned-on-read`, views (integration); fails on
  `e-footprint-interface-worktree@cfdedaad`, with the batch's planned sites:

  ```text
  {'a list for an id': [500, 500]} != {'a list for an id': [200, 200]}
  {'a mapping for an id': [500, 500]} != {'a mapping for an id': [200, 200]}
  ```

Each pair is the status of the opening, then of a reload. The five other shapes pass today, and hold what the checks
that go do now: no mapping, `null`, a text or `null` for a list, and a number for an id.

## Fix approach

- `#card-order-cleaned-on-read` — `normalize_interface_config` also cleans the card order, and the canvas's two checks
  go. It keeps a mapping's lists and their text ids. An order that is no mapping becomes an empty one.

Tried in a scratch copy with the other fixes of the round: the reproduction passes, and so do the round's five others.

Refused: one more check in the merge, beside the two there; refusing the file, whose model is sound.

## Places that change

- `model_builder/domain/interface_config.py` — the cleaning, `#card-order-cleaned-on-read`
- `model_builder/adapters/card_order.py` — its two checks go, `#card-order-cleaned-on-read`

With all the fixes, `tests/unit_tests` and `tests/integration` show no new failure from this one.

## Beyond the reproduction

- What is kept of a partly malformed order: a planned unit test.

## Risks and side effects

- The check of what a drag posts (`save_card_order`) stays. It answers 400 to a malformed request.

## Flags

- The saved shape does not change: no migration. No library change, paid call or device check.
- **Other invalid settings also fail**, for another cause: `specs/features/bug-fixes-2026-11/simplified-inputs-null-crash.md`.

## Decisions

- 2026-12-01, the user: the card order's checks are gathered in one shared place, in this batch. The null simplified
  inputs go to bug-fixes-2026-11.
