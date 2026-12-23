/**
 * The project the TypeScript stack runs in, as the stack reads it: one statement of what its parts would
 * otherwise each assume. `projectOfConfig` reads it from `comprehension.config.json`, where the stack keeps
 * keys of its own beside `module`:
 *
 *  - `stack.calls`: the file the project declares the calls in (`narrate`, `event`, `arrival`, `planned`,
 *    `built`, `canonical`), as a path from the root. It is the project's copy of `narrate.ts` of this folder.
 *    The source index takes a call for one of them when its declaration is in that file (`source.ts`); a
 *    collector, in a test run or in the browser of a journey, takes the first frame outside it for the call
 *    site (`collector.ts`, `journey.ts`); a journey's page loads it by its URL to install its collector on the
 *    app's own instance of the module (`journey-page.ts`);
 *  - `stack.programs`, optional: the other `tsconfig` files, as paths from the root, whose files the source
 *    index reads beside those of `tsconfig.json`: code the app's own program leaves out because it runs
 *    elsewhere than in a page, a service worker for one. Their types are checked by their own program, not here;
 *  - `stack.viewport`: `{ "width": …, "height": … }`, the one size the project's journeys are captured at.
 *    Only `journey.ts` asks for it.
 *
 * The rest is the configuration's own: the folders a call can stand in (`source.app`) and those of the tests
 * (`tests.roots`). The compiler's program is the one of `tsconfig.json` at the root,
 * with the files of `stack.programs`.
 *
 * A reader takes its project as an argument, so a test hands it one written by hand.
 */
import { join } from 'node:path';
import { CONFIG_FILE, ROOT, config } from '../config';

export interface TypeScriptProject {
  /** The repository root, as an absolute path. */
  root: string;
  /** The file the project declares the calls in, as a path from the root. */
  calls: string;
  /** The other `tsconfig` files whose files are read too, as paths from the root. */
  programs?: readonly string[];
  /** The folders a call can stand in, each a path from the root ending in `/`. */
  source: readonly string[];
  /** The folders of test code, written the same way. */
  tests: readonly string[];
  /** The size the project's journeys are captured at; absent for a project that draws none. */
  viewport?: { width: number; height: number };
}

/** A journey's or a case's name as its folder and its page are named: what `journey.ts` writes under, and what the
 *  title reader (`titles.ts`) addresses a screen by. */
export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70);

let read: TypeScriptProject | null = null;

/** The project of the working directory, from its configuration; read once. */
export function projectOfConfig(): TypeScriptProject {
  if (read) return read;
  const { calls, programs, viewport } = config.stack as { calls?: unknown; programs?: unknown; viewport?: { width?: unknown; height?: unknown } };
  if (typeof calls !== 'string') throw new Error(`config: ${CONFIG_FILE} — "stack.calls" is ${calls === undefined ? 'missing' : 'not a string'}: the file the project declares the calls in, as a path from the root`);
  if (programs !== undefined && !(Array.isArray(programs) && programs.every((path) => typeof path === 'string'))) {
    throw new Error(`config: ${CONFIG_FILE} — "stack.programs" is not a list of tsconfig files, each a path from the root`);
  }
  if (viewport !== undefined && (typeof viewport?.width !== 'number' || typeof viewport.height !== 'number')) {
    throw new Error(`config: ${CONFIG_FILE} — "stack.viewport" is not { "width": <number>, "height": <number> }`);
  }
  return (read = {
    root: ROOT,
    calls,
    ...(programs ? { programs: programs as string[] } : {}),
    source: config.source.app,
    tests: config.tests.roots,
    ...(viewport ? { viewport: { width: viewport.width as number, height: viewport.height as number } } : {}),
  });
}

/** The calls' file of a project, as an absolute path. */
export const callsPath = (project: TypeScriptProject) => join(project.root, project.calls);
