# A folded journey opens when an edit redraws it: its content lacks Bootstrap's `collapse` class

- **Status:** CONFIRMED
- **Confidence:** high. Reproduced in Chromium through the real page and views. Adding the one class turns the
  reproduction green in a scratch copy.
- **Reported:** by the diagnostician of
  [card-edit-leaves-wrapper-without-id.md](card-edit-leaves-wrapper-without-id.md), who saw that a folded journey opens
  when it is renamed while its button still says folded, and suspected the missing class. Both hold. The bug is wider
  than a rename of the journey. The user asked for the diagnosis on 2026-12-01.

**What a user sees.** The redrawn journey is open, and its chevron and `aria-expanded` say folded. A first click only
corrects the chevron, and a second one folds the journey. The lines are drawn as for an open journey: 6 at first, 5 once
folded, 6 after the rename. With the class there are still 5, and the first click opens it. No data is affected.

## Root cause

1. `model_builder/templates/model_builder/object_cards/journey_card.html`, the `flush-…` element: **the cause.** Its
   classes are `accordion-collapse show accordion-all`. Expected: `collapse` too, as in the six other templates of
   `object_cards/` with such an element. Web and edge journeys share this template.
2. Context: Bootstrap hides `.collapse:not(.show)` (`theme/static/css/bs_main.css:3291`). It also adds `collapse` at the
   end of a fold or an unfold, so a journey folds correctly until new HTML replaces it.
3. Context: `restoreAccordionStateInFragment` (`theme/static/scripts/model_builder_main.js`) removes `show` from a
   folded card's new HTML, and corrects its chevron and `aria-expanded`. With no `collapse`, nothing hides the content.
   Seen after a rename: `accordion-collapse accordion-all`, visible. Expected: `accordion-collapse collapse
   accordion-all`, hidden.

**Why no test saw it.** `accordion_should_be_closed` (`tests/e2e/pages/components/object_card.py`) checks that `show` is
absent, not that the content is hidden. The test of the folded state (`tests/e2e/objects/test_usage_journeys.py`) folds
a step, which has the class.

**Age**, read in git, with no older version run: the script dates from `94ec9a08` (2026-03-31). The template already
lacked the class. `specs/architecture/rendering.html` ("HTMX accordion state preservation") says that a card's state is
kept.

## Reproduction

- `tests/e2e/test_folded_cards_after_redraw.py` › `a folded card is still folded, and its button says so, once an edit
  has redrawn it` — `bug-fixes-2026-10#folded-journeys-stay-folded`, browser, served by the test's own process; fails
  on `e-footprint-interface-worktree@94fe0d4b`. Each pair is the content, then what the button says:

  ```text
  {'a journey': {'First journey': ['open', 'folded']}} != {'a journey': {'First journey': ['folded', 'folded']}}
  {'a step, from another journey': {'First journey': ['open', 'folded']}} != {… ['folded', 'folded']}
  {'an edge journey': {'Edge journey': ['open', 'folded']}} != {'an edge journey': {'Edge journey': ['folded', 'folded']}}
  ```

Each case renames the object it names. A server, a device and a group pass today. So does the edge journey of the case
"a group", which nothing redraws yet. XFAIL in 3 runs of 3 as declared, about 7 s each.

Only a browser meets this failure, so the tools do not run it. A test of the class in the HTML would hold the fix's
wording, not what the user sees.

| Code | Result |
|---|---|
| Today | fails on the three values above |
| Today, with the class | passes |
| All the round's other fixes, in a scratch copy | fails on the same three, **and on the edge journey of "a group"** |
| All of them, with the class | passes |

## Fix approach

- `#folded-journeys-stay-folded` — the journey's content has the `collapse` class.

With all the fixes and the class, `tests/unit_tests` and `tests/integration` give the same failures as with all the
fixes alone. The browser reproductions of the edge lists, the leader lines and the card order pass. The wider browser
tests were not run.

Refused: the script adding `collapse` when it removes `show`. It would be a guard for one template, where the others
are right.

## Places that change

- `model_builder/templates/model_builder/object_cards/journey_card.html` — the content's classes,
  `#folded-journeys-stay-folded`

## Beyond the reproduction

- A redraw of the whole canvas goes through the same script and template. As read, it opens folded journeys too, and the
  fix covers it. Not run, and no test is planned: the cause is the same.

## Risks and side effects

- None found. `collapse` with `show` is what the other cards have when open, and what Bootstrap leaves on a journey
  once it has been unfolded.

## Flags

- **Order: before `#links-follow-moved-cards`.** That piece redraws every edge journey at each change of a group.
  Without this fix, each such change would open the folded ones. The reproduction's case "a group" holds it, for a
  rename.
- `journey_card.html` is also edited by `#redrawn-cards-keep-their-id` and `#copies-keep-card-order`, on its root.
- `side_panels/add/add_form_content.html` also has an `accordion-collapse` without `collapse`. It is in a side panel,
  not on a card. Read only, with no effect looked for.
- No library change, migration, saved shape or paid call.

## Decisions

- 2026-12-01, the user: the bug is diagnosed and joins this batch.
- Taken at planning: it goes in the lot `redrawn-cards`, as both pieces are about redrawn cards and share a template.
