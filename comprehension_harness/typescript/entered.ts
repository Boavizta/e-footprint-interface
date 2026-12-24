/**
 * The marks that say which functions a test ran: a plugin of the project's unit tests, beside the collector, and of
 * the app its journeys walk, where the page's recorder (`journey-page.ts`) hears them. No product build has it.
 *
 * Each file of the app is given, as it is compiled for the run and never on disk, the table of its functions
 * (`complexity.ts`) and a call at the start of each body. The collector (`collector.ts`) hears those calls and keeps,
 * for a story, the functions entered between its first call and its last (`Story.entered`). With no collector the
 * table goes nowhere and each call does nothing. The marks add no line, and the plugin's source map gives each
 * column its own: a link, a breakpoint and a story's frames lead where they would without them.
 *
 * Vitest keeps compiled files between runs (`fsModuleCache`) and knows a plugin by its name alone, so what this one
 * writes is made part of the key: `configureVitest` below.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, join, relative } from 'node:path';
import { layout } from '../config';
import { projectOfConfig } from './project';
import { ENTERED_GLOBAL } from './story';

const NOT_CODE = /[?&](?:raw|url|inline|worker)\b/;
const CODE = /(?<!\.d)\.[cm]?[jt]sx?$/;

/** What is used of `magic-string`. */
interface Edited {
  prepend(text: string): Edited;
  appendLeft(at: number, text: string): Edited;
  appendRight(at: number, text: string): Edited;
  toString(): string;
  generateMap(options: { source: string; hires: 'boundary'; includeContent: true }): { toString(): string };
}
/** Vitest's own dependency, which no `package.json` line names, so it is asked for from where vitest stands. */
const editor = (): new (text: string) => Edited => {
  const vitest = createRequire(import.meta.url).resolve('vitest/package.json');
  const loaded = createRequire(vitest)('magic-string');
  return loaded.default ?? loaded;
};

/** The text of a file with its marks, and the map back to it; null for a file with no function. */
export async function marked(file: string, text: string): Promise<{ code: string; map: string } | null> {
  // Asked for only when a file is compiled: a run that finds every file in the cache never loads the compiler.
  const { measure } = await import('./complexity');
  const { functions, bodies } = measure(file, text);
  if (functions.length === 0) return null;
  const out = new (editor())(text);
  const mark = '__entered$?.';
  for (const { of, start, end } of bodies) {
    if (end === undefined) out.appendRight(start, `${mark}(${of});`);
    else out.appendRight(start, `(${mark}(${of}),`).appendLeft(end, ')');
  }
  // `var`: in an import cycle a function can be called before its own file has run, when the table is not there yet.
  const table = functions.map((f) => [f.fn, f.line, f.endLine, f.complexity]);
  out.prepend(`var __entered$ = globalThis[${JSON.stringify(ENTERED_GLOBAL)}]?.(${JSON.stringify(file)}, ${JSON.stringify(table)});`);
  return { code: out.toString(), map: out.generateMap({ source: basename(file), hires: 'boundary', includeContent: true }).toString() };
}

/** What is used of the context vitest configures a plugin with: the first name is vitest 5's, the second vitest 4's. */
interface CacheKeyed {
  defineCacheKeyGenerator?(key: () => string): void;
  experimental_defineCacheKeyGenerator?(key: () => string): void;
}

export function enteredFunctions() {
  const { root, calls } = projectOfConfig();
  const here = import.meta.dirname;
  const written = createHash('sha1').update(['entered.ts', 'complexity.ts'].map((f) => readFileSync(join(here, f), 'utf8')).join()).digest('hex');
  return {
    name: 'comprehension-entered-functions',
    enforce: 'pre' as const,
    configureVitest(context: CacheKeyed) {
      (context.defineCacheKeyGenerator ?? context.experimental_defineCacheKeyGenerator)?.(() => written);
    },
    async transform(code: string, id: string) {
      if (NOT_CODE.test(id)) return null;
      const file = relative(root, id.replace(/\?.*$/, ''));
      if (!layout.isApp(file) || layout.isTest(file) || file === calls || !CODE.test(file)) return null;
      return marked(file, code);
    },
  };
}
