/**
 * `narrative` — a narrative declared where its story is produced.
 *
 * A thin wrapper around vitest's `describe`: the title is the narrative's name,
 * the docblock immediately above the call is its one-line summary (the renderer
 * reads it from the source), the first `it` is canonical unless another calls
 * `canonical()` (of the calls' file, `narrate.ts`), every other `it` is a variant. The kind —
 * product, or mechanism — is the one describe-level fact the wrapper adds:
 * `narrative(…)` declares a product narrative, `narrative.mechanism(…)` a
 * mechanism one. A plain `describe` declares nothing: its stories are written
 * (every test that crosses narrated code gets one) and not rendered as a
 * narrative.
 *
 * Both take options between the title and the body, as `describe` does:
 *  - `scope: 'doc'` labels a narrative about generating or authoring documentation, and changes nothing else;
 *  - `steps: ['<flow>:<step>', …]` is the order its reference case crosses its named steps in, written before
 *    the case has run. The sentences are beside the code (`narrate.planned`). The reference case is then the
 *    first test, an `it.todo(…)` until it is written: `canonical()` in another is refused. Written, its body
 *    crosses each step for the first time in that order, or the collector fails it.
 *
 * The declaration is kept in a registry the collector (`comprehension_harness/typescript/collector.ts`)
 * reads when it writes a story, so the story carries its narrative's title and
 * kind; the renderer derives the pages from that, with no list of its own.
 *
 * `reproduction('<feature>#<slug>: <title> [<rule>]', fn)` is a written test that fails today, for the bug its
 * piece fixes: it asserts what should be. A run expects its failure, strictly (`it.fails`): the suite is green
 * while the bug stands, and the fix cannot land without the declaration becoming `it(…)` under the same title,
 * its body untouched. Its story is the bug's evidence, written whatever it crossed, with how it failed
 * (`Story.reproduction`, `Story.failure`), so it observes everything it has to and asserts once, at its end: a
 * story stops where its test fails. It is one test, not one a case: it reads its cases itself.
 * `REPRO_UNMASK=1` runs every reproduction as a plain `it`, so its real failure is printed: the editor
 * extension's debug run sets it.
 */
import { describe, it, type TestContext } from 'vitest';

import type { NarrativeDeclaration, NarrativeKind, NarrativeScope } from '../stack';

export type { NarrativeDeclaration, NarrativeKind };

/** What a narrative says beside its title and its tests: the header. */
export interface NarrativeOptions {
  scope?: NarrativeScope;
  steps?: readonly string[];
}

/** Declared narratives of this test file, by title: what a story says of each, and its intended order. */
export const declaredNarratives = new Map<string, { declaration: NarrativeDeclaration; steps: readonly string[] | null }>();

type Factory = () => void;

function declare(kind: NarrativeKind) {
  function declared(title: string, factory: Factory): void;
  function declared(title: string, options: NarrativeOptions, factory: Factory): void;
  function declared(title: string, second: NarrativeOptions | Factory, third?: Factory): void {
    const options = typeof second === 'function' ? {} : second;
    const factory = typeof second === 'function' ? second : third;
    // A test file is run without its types being checked.
    if (options.scope !== undefined && options.scope !== 'doc') throw new Error(`narrative: the scope of "${title}" is 'doc' or left out, not ${JSON.stringify(options.scope)}`);
    declaredNarratives.set(title, { declaration: { title, kind, ...(options.scope ? { scope: options.scope } : {}) }, steps: options.steps ?? null });
    describe(title, factory);
  }
  return declared;
}

/** `narrative('…', () => { it(…) })` — a product narrative; `narrative.mechanism(…)` — a mechanism one. */
export const narrative = Object.assign(declare('product'), { mechanism: declare('mechanism') });

/** What a reproduction leaves on its test for the collector: that it is one, and how it failed. */
export interface ReproductionMeta {
  failure?: { message: string; stack: string };
}

declare module 'vitest' {
  interface TaskMeta {
    reproduction?: ReproductionMeta;
  }
}

export const REPRODUCTION_UNMASKED = process.env.REPRO_UNMASK === '1';

/** `<feature>#<slug>: <title>`, the title of a test of a plan (`comprehension_harness/plan.ts`, `parseTodoTitle`). */
const TAGGED = /^[a-z0-9]+(?:-[a-z0-9]+)*#[a-z0-9]+(?:-[a-z0-9]+)*: \S/;

/** A written test that fails today for the bug its piece fixes: the header. */
export function reproduction(title: string, fn: (context: TestContext) => unknown, timeout?: number): void {
  if (!TAGGED.test(title)) throw new Error(`reproduction: "${title}" is not '<feature>#<slug>: <title> [<rule>]' — a reproduction is a test of its piece`);
  (REPRODUCTION_UNMASKED ? it : it.fails)(title, async (context) => {
    const meta: ReproductionMeta = {};
    context.task.meta.reproduction = meta;
    try {
      await fn(context);
    } catch (error) {
      meta.failure = error instanceof Error ? { message: error.message, stack: error.stack ?? '' } : { message: String(error), stack: '' };
      throw error;
    }
  }, timeout);
}
