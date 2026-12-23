/**
 * `narrative` — a narrative declared where its story is produced.
 *
 * A thin wrapper around vitest's `describe`: the title is the narrative's name,
 * the docblock immediately above the call is its one-line summary (the renderer
 * reads it from the source), the first `it` is canonical unless another calls
 * `canonical()` (of the calls' file, `narrate.ts`), every other `it` is a variant. A plain
 * `describe` declares nothing: its stories are written (every test that crosses narrated code
 * gets one) and not rendered as a narrative.
 *
 * It takes options between the title and the body, as `describe` does:
 *  - `ridesOn: ['<title>', …]` names the narratives it rides on: where it crosses their steps, its page folds
 *    them into one row that links theirs;
 *  - `tags: ['mechanism']` or `['doc']` labels what it is about, and changes nothing else;
 *  - `steps: ['<flow>:<step>', …]` is the order its reference case crosses its named steps in, written before
 *    the case has run. The sentences are beside the code (`narrate.planned`). The reference case is then the
 *    first test, an `it.todo(…)` until it is written: `canonical()` in another is refused. Written, its body
 *    crosses each step for the first time in that order, or the collector fails it.
 *
 * The declaration is kept in a registry the collector (`comprehension_harness/typescript/collector.ts`)
 * reads when it writes a story, so the story carries its narrative's title; what the
 * declaration says beside it is read from the source (`source.ts`), and the renderer derives
 * the pages from both, with no list of its own.
 *
 * `reproduction('<feature>#<slug>: <title>', fn)` is a written test that fails today, for the bug its
 * piece fixes: it asserts what should be. A run expects its failure, strictly (`it.fails`): the suite is green
 * while the bug stands, and the fix cannot land without the declaration becoming `it(…)` under the same title,
 * its body untouched. Its story is the bug's evidence, written whatever it crossed, with how it failed
 * (`Story.reproduction`, `Story.failure`), so it observes everything it has to and asserts once, at its end: a
 * story stops where its test fails. It is one test, not one a case: it reads its cases itself.
 * Where it reads several cases, it names them (`observedCases`), so the page says in which of them the bug shows.
 * `REPRO_UNMASK=1` runs every reproduction as a plain `it`, so its real failure is printed: the editor
 * extension's debug run sets it.
 */
import { describe, it, type TestContext } from 'vitest';

import { NARRATIVE_TAGS, type NarrativeDeclaration, type NarrativeTag, type ObservedCase } from '../stack';

export type { NarrativeDeclaration, NarrativeTag };

/** What a narrative says beside its title and its tests: the header. */
export interface NarrativeOptions {
  ridesOn?: readonly string[];
  tags?: readonly NarrativeTag[];
  steps?: readonly string[];
  /** Beside `steps` on a narrative that runs: the whole order a plan leaves. Read from the source alone. */
  planned?: readonly string[];
}

/** Declared narratives of this test file, by title: what a story says of each, and its intended order. */
export const declaredNarratives = new Map<string, { declaration: NarrativeDeclaration; steps: readonly string[] | null }>();

type Factory = () => void;

/** `narrative('…', () => { it(…) })`, or with its options before the body. */
export function narrative(title: string, factory: Factory): void;
export function narrative(title: string, options: NarrativeOptions, factory: Factory): void;
export function narrative(title: string, second: NarrativeOptions | Factory, third?: Factory): void {
  const options = typeof second === 'function' ? {} : second;
  const factory = typeof second === 'function' ? second : third;
  // A test file is run without its types being checked.
  if (options.tags !== undefined && !(Array.isArray(options.tags) && options.tags.every((tag) => NARRATIVE_TAGS.includes(tag)))) throw new Error(`narrative: the tags of "${title}" are among ${NARRATIVE_TAGS.join(', ')}, not ${JSON.stringify(options.tags)}`);
  if (options.ridesOn !== undefined && !(Array.isArray(options.ridesOn) && options.ridesOn.every((ridden) => typeof ridden === 'string' && ridden.trim()))) throw new Error(`narrative: "${title}" rides on narratives named by their titles, not ${JSON.stringify(options.ridesOn)}`);
  declaredNarratives.set(title, { declaration: { title }, steps: options.steps ?? null });
  describe(title, factory!);
}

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
  if (!TAGGED.test(title)) throw new Error(`reproduction: "${title}" is not '<feature>#<slug>: <title>' — a reproduction is a test of its piece`);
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

type Values = Record<string, unknown>;

/** The cases of the test being run, and the one its body is in: read by the collector. */
let run: { cases: ObservedCase[]; current: string | null } = { cases: [], current: null };
export const casesOfTheRun = () => run;
export function forgetCases(): void {
  run = { cases: [], current: null };
}

/** The keys of a case whose value is not the one it should be. */
const wrongKeys = (seen: Values, should: Values) => Object.keys(should).filter((key) => JSON.stringify(seen[key]) !== JSON.stringify(should[key]));

/**
 * The cases of a test that reads several, each named, so that the bug's page says which of them go wrong and
 * which hold today, and in which one each place was crossed. `see` runs one case and keeps what it saw beside
 * what it should have; it asserts nothing. `hold`, the test's last line, asserts them all at once. The body is
 * the same once the test is a plain `it(…)`.
 *
 *     const cases = observedCases();
 *     await cases.see('a card with nothing left', { charged: 0 }, async () => ({ charged: await pay(empty) }));
 *     cases.hold();
 */
export function observedCases() {
  const own: typeof run = { cases: [], current: null };
  run = own;
  return {
    async see<T extends Values>(name: string, should: Partial<T>, look: () => T | Promise<T>): Promise<T> {
      if (own.current !== null) throw new Error(`observedCases: "${name}" is seen inside "${own.current}" — cases are seen one after the other, each awaited`);
      if (own.cases.some((c) => c.name === name)) throw new Error(`observedCases: two cases are named "${name}"`);
      own.current = name;
      try {
        const seen = await look();
        own.cases.push({ name, watch: seen, expect: should });
        return seen;
      } finally {
        own.current = null;
      }
    },
    hold(): void {
      if (own.cases.length === 0) throw new Error('observedCases: no case was seen');
      const wrong = own.cases.flatMap(({ name, watch, expect }) => {
        const [seen, should] = [watch as Values, expect as Values];
        const keys = wrongKeys(seen, should);
        return keys.length ? [`${name}: ${keys.map((key) => `${key} ${JSON.stringify(seen[key])}, should be ${JSON.stringify(should[key])}`).join('; ')}`] : [];
      });
      if (wrong.length) throw new Error(`${wrong.length} of ${own.cases.length} cases went wrong\n${wrong.join('\n')}`);
    },
  };
}
