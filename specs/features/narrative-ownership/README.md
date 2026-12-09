# Narrative ownership: brainstorm context

Status: **brainstorming, nothing decided, nothing edited.** This file hands a design discussion about the
comprehension harness over to a new session. It is no spec: once the direction is chosen, `spec-specify` writes
`spec.md` here and this file goes.

The harness is shared: `e-footprint-interface` is the reference, and `e-footprint` takes its files through
`scripts/sync_agent_tooling.py` (see `../../../CLAUDE.md` of the workspace, and `e-footprint/specs/agent-tooling.md`).
Every line reference below is to this repository's copy, `comprehension_harness/render.ts`, identical in
`e-footprint` at the time of writing (synced at interface commit `33410a4a`).

## How the question came up

In `e-footprint`, feature `object-library` (in delivery; `e-footprint/specs/features/object-library/plan.md`),
the user asked to replace the hand-written "Library documents" section of
`e-footprint/specs/architecture/persistence.html` with a narrative, following `specs/workflow.md`
§ "Documentation ownership". A refactoring piece `#library-narrative` was planned (commit `fc78272f` in
`e-footprint`, not yet approved):

- a planned narrative "Hardware is kept in a library and reused in another model", flow id `hardware-library`,
  in `e-footprint/tests/narratives/test_object_library.py`, with six planned steps declared by `narrate.planned`
  in `efootprint/api_utils/object_library.py` (add, copy, save, load, make) and
  `efootprint/api_utils/system_to_json.py` (`workspace_to_json`: beside-models);
- its reference case adds a server of model A to an `ObjectLibrary`, writes it with model A through
  `workspace_to_json`, reads it back with `load_systems` and `load_object_library`, and makes the entry into
  model B.

While planning, the agent could not tell from the map how the new narrative would show the steps it shares with an
existing narrative. It read the cached story files to find out. The finding:

- that reference case goes through `system_to_json` and `load_system_document` several times (each copy is an
  inputs-only save and load; then the workspace write; then two loads). Their `narrate` calls are the steps of the
  **product** narrative "A system is saved to a file and loaded back"
  (`e-footprint/tests/narratives/test_system_file.py`, 8 steps, 2 branches);
- under today's rule (below), a product narrative owns nothing, so the library narrative would retell those 8
  steps among its own 6, several times over: about twenty rows, half of them another narrative's.

The map gap and the retelling are the same problem: the rule that decides what a narrative folds is narrower than
the use the method now makes of narratives (`workflow.md` asks for narratives to replace architecture prose, so
product narratives will increasingly be built on top of each other).

## How "rides on" works today

**Two kinds.** A narrative is declared `@narrative("<title>")` (kind `product`) or `@narrative.mechanism("<title>")`
(kind `mechanism`), in `comprehension_harness/python/declare.py:42-50` (and the TypeScript twin,
`comprehension_harness/typescript/declare.ts`). The kind travels in each story's `narrative` field
(`comprehension_harness/stack.md:61`, and `:130`). An optional `scope="doc"` labels documentation-generation
narratives without changing steps or ownership (`stack.md:146`, `tests/narrative-scope.test.ts`). Mechanism pages
are written under `specs/comprehension_harness/mechanisms/`, product pages under `…/narratives/`.

**Ownership** (`ownership`, `render.ts:333`): only mechanisms own sites. A mechanism owns every site that
**any** of its stories hit (`siteIds`, `render.ts:209`): its reference case's steps and the sites only its other
cases reach. Mechanisms are taken in declaration order; the first to claim a site keeps it.

**Steps** (`deriveSteps`, `render.ts:216`; `ownedByOthers`, `render.ts:421`): a narrative's steps are its
reference case's step hits, grouped by site in first-hit order, minus the sites another narrative owns. Hits in
setup or teardown are not steps (`stack.md:54`).

**Folding** (`deriveItems`, `render.ts:908`): one crossed site is enough. Within one segment (the hits between two
causes), every hit on sites owned by the same other mechanism collapses into **one "rides on" row**, placed at the
first such hit, whether or not those hits are consecutive. The row (`ridesHtml`, `render.ts:868`) lists which of the
mechanism's steps were crossed, linked to its page, with ×n for repeats, the sites crossed beyond its reference case,
and the hit count. So a partial crossing reads "rides on X: step 3 ×2". A hit on a site that is neither a step of
this narrative nor owned by a mechanism throws (`render.ts:936`).

**Page blocks**: a product page's "Rides on" lists every mechanism whose site its reference case hit as a step
(`ridesOnHtml`, `render.ts:1129`); a mechanism page has the mirror "Exercised by" (`exercisedByHtml`,
`render.ts:1111`). `map narrative` prints `Rides on: …` (`map.mjs:210`). A mechanism riding on another mechanism is
folded the same way, and `--check` prints an info line for it (`render.ts:3245-3257`), plus an info line for a
mechanism that crosses product-owned sites.

**What a product narrative does with another product narrative's steps**: nothing special. They are its own steps,
retold.

## Inventory

- `e-footprint`: 2 mechanisms ("A model is constructed from inputs and linked into a system", "An edit voids what
  read it and recomputes what is asked"), 3 product narratives (save/load, example publication `[doc]`, agent class
  metadata), and the planned library narrative. Its rule for kinds: a narrative of the engine
  (`efootprint/abstract_modeling_classes/`) is a mechanism (`e-footprint/.agents/repository.md` § "The stack").
- `e-footprint-interface`: 1 product narrative ("The user bootstraps a modeling from a description"), no mechanism.
- The TypeScript stack (`comprehension_harness/typescript/`) serves other projects with journeys; any change to
  the declaration or the story contract changes it too.

## Options discussed so far

1. **Step ids decide ownership** (first proposal). A step written `narrate("…", step="<flow>:<step>")` belongs to
   the narrative whose reference case lists that id in `@canonical(steps=…)`; another narrative crossing it folds it
   into a "rides on" row, as for a mechanism. Unnamed sites keep today's rule. In `e-footprint`, the save/load
   narrative's 8 steps would get ids. Small, explicit, but it adds a second ownership rule beside the mechanism one.
   Step ids and `@canonical(steps=…)` already exist for planned narratives (`comprehension_harness/README.md`
   § "Planning a narrative before its first run").

2. **Generalize the mechanism logic to every narrative, and make "mechanism" a tag** (the user's proposal, which
   the previous session judged the better direction). Every narrative owns its sites; any narrative crossing
   another's sites shows "rides on". "Mechanism" becomes a label like `doc`: an editorial meaning ("the engine's
   inner workings"), a group on the index page, the `mechanisms/` URL kept so links survive, and no role in
   ownership. `scope="doc"` and the mechanism marker could merge into one `tags=(…)` field.

   Its crux is **who owns a site two narratives both reach**. Today the question barely arises, because only
   mechanisms own and they rarely overlap. Once all narratives own, overlap is the normal case: the library's
   reference reaches the save/load sites, and so does save/load's own reference. Since ownership covers every
   case's sites, a product narrative's branch reached by another narrative's reference is a conflict as well.
   Candidate rules:
   - **explicit**: step ids decide (option 1's rule). Alone, it would require ids on every shared site, today's
     mechanism steps included, since many reference cases build objects and so cross construction;
   - **most specific**: the narrative whose cases reach the fewest distinct sites owns. Save/load (8) beats the
     library (6 + 8), construction (5) beats nearly everything, so today's mechanism ownership falls out of it.
     Count raw crossings: counting the steps left after folding depends on ownership and is circular. Risk: a
     narrative loses its own step to a smaller narrative that happens to cross it;
   - **both** (the previous session's leaning): an id decides; without one, the most specific wins; a tie fails
     `--check` and asks for a step id.

   Consequences named so far:
   - every page gets both "Rides on" and "Ridden by" (today only mechanism pages have the latter);
   - a new `--check` failure: a narrative whose reference owns no site of its own tells nothing. Open: a narrative
     that exists only to show how others fit together might be a legitimate exception;
   - the change touches the stack's contract (`stack.md` story `narrative.kind`), `declare.py` and `declare.ts`,
     `@narrative.mechanism` in both repositories' tests and `repository.md`s, ownership and folding in
     `render.ts`, the map (`map.mjs`, `map-build.ts`), the check, and their tests;
   - it can be validated before adoption: regenerate both repositories' pages with the new rule and diff. The only
     differences should be new "rides on" / "ridden by" rows, and no mechanism should change owner.

3. **A graph-like query API for the harness**: considered and set aside. The harness already holds the graph
   (stories, ownership, rides); the map's design is a screen-sized answer to a question, and a general graph API
   would send agents back to walking raw data, which is what the gap forced here. A missing fact is better closed by
   a line in an existing answer: for instance `map narrative` saying "retells N steps of <narrative>" when a product
   narrative crosses another's unowned sites.

## Questions still open

- Which ownership rule (explicit, most specific, both)? Does "most specific" reproduce today's mechanism ownership
  on every existing story of both repositories?
- Should ownership stay "every site any case reaches", or narrow to the reference case's steps (which would shrink
  conflicts but lose branches from the owner)?
- Is a narrative with no site of its own always an error?
- How is a cycle shown (A folds a step of B while B folds a step of A)? Ownership is per site, so no site is in a
  cycle, but the pages' relation can be mutual.
- Does `map narrative` for a **planned** narrative, which has no run yet, say anything about the narratives it will
  ride on? Today it cannot know; the planned steps name only its own sites.
- What happens to the plan page's grouping of pieces by narrative (`plan.ts` around 2234, pieces grouped by the
  narratives that cross their sites) when crossings fold?
- Order of work (settled): the `e-footprint` piece `#library-narrative` (narrowed to its reference case alone in
  `464d76c3`) is built now, under today's rule: its page retells the save/load steps meanwhile, and its brief says
  so, so the implementer does not work around it. Pages are regenerated from the runs, so the next render after
  the harness change folds those steps into a "rides on" row with no edit of the piece, under the "most specific"
  or "both" rules. Under ids alone, the save/load narrative's 8 steps, plain `narrate` calls today, first need
  `step=` ids listed in its `@canonical(steps=…)`: one `e-footprint` commit that goes with the harness change.

## Where to read next

- `comprehension_harness/README.md` (installation, planned narratives), `comprehension_harness/stack.md` (the
  story contract), `specs/workflow.md` § "Narratives and test ownership" and § "Documentation ownership".
- `render.ts`: the module comment at the top (lines 50-60 describe ownership and "rides on"), then the functions
  cited above.
- `tests/narrative-scope.test.ts` for how `doc` scope is tested; the render tests for "rides on".
- `npm run map` in `e-footprint` for its narratives; `npm run map -- narrative a-system-is-saved` and
  `npm run map -- narrative hardware-is-kept` for the two narratives of the motivating case.
