/**
 * What the collector holds a story to, and reads of a failure: the parts of `collector.ts` a test can import.
 * The collector itself is a setup file, which installs its hooks where it is loaded.
 */
import { relative } from 'node:path';
import { stripVTControlCharacters } from 'node:util';
import type { StoryFailure } from '../stack';

const ROOT = process.cwd();

/** The environment switch of a run that writes no story (`comprehension_harness/stack.md` § "Stories"). */
export const STORIES_SWITCH = 'COMPREHENSION_STORIES';

/** The environment switch that sends a run's stories to another folder than the cache's. Only the collector's own
 *  test sets it: its runs write a story the renderer must never read, and a renderer watching the cache (`npm run
 *  comprehension`) re-renders at every change there, between a write of the test and its removal. */
export const STORIES_DIR_SWITCH = 'COMPREHENSION_STORIES_DIR';

/** The global a marked file gives the table of its functions to (`entered.ts`), and the collector answers. */
export const ENTERED_GLOBAL = '__comprehensionEntered';

/**
 * Hits one call site records in full per phase of a test. A page that holds a dozen live reads, each crossing
 * one site at every render, came to about 135 with no loop: the cap leaves room for that, and stops a loop.
 */
export const MAX_HITS_PER_SITE = 200;

/** What a story keeps of the message a reproduction failed with: an assertion's own lines, not a long dump. */
export const MAX_FAILURE_CHARS = 1200;
const STACK_LINE = /\(?((?:\/|[A-Za-z]:\\)[^():]+):(\d+):\d+\)?\s*$/;
const DECLARE_FILE = /comprehension_harness\/typescript\/declare\.ts$/;

/** How a reproduction failed: its message without the colours a run gives its terminal, cut to
 *  `MAX_FAILURE_CHARS`, and the first line of the repository its stack names, outside the dependencies and the
 *  declaration; a null file when the stack names none. */
export function failureOf(thrown: { message: string; stack: string }): StoryFailure {
  const said = stripVTControlCharacters(thrown.message);
  const message = said.length <= MAX_FAILURE_CHARS ? said : `${said.slice(0, MAX_FAILURE_CHARS)}…`;
  for (const row of thrown.stack.split('\n').slice(1)) {
    const at = STACK_LINE.exec(row);
    if (!at || !at[1].startsWith(`${ROOT}/`) || at[1].includes('/node_modules/') || DECLARE_FILE.test(at[1])) continue;
    return { message, file: relative(ROOT, at[1]), line: Number(at[2]) };
  }
  return { message, file: null, line: 0 };
}
