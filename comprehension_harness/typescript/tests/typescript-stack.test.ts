/**
 * The TypeScript stack: its title reader (`comprehension_harness/typescript/titles.ts`), the shape it gives a
 * declared name (`source.ts`) and the `planned` call that tags a site at run time (the calls' file, `narrate.ts`).
 *
 * What is worth fencing: that the source index says which sites declare a watch, what a narrative and a step
 * planned before their run declare, and refuses what is no literal of it; that the reader finds a test under every spelling vitest has, tells a test to write
 * from one that runs, names what a `@planned` comment stands on, and refuses a journey case it cannot
 * attribute. The tools' own tests (`comprehension_harness/tests/`) fence what is done with the answer. The tag
 * word is spelled through `TAG` so that no fixture of this file is itself a site when the renderer scans `tests/`.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import ts from 'typescript';
import { afterEach, describe, expect, it } from 'vitest';
import { ROOT, config } from '../../config';
import * as plan from '../../plan';
import { arrival, built, installNarrateCollector, narrate, planned, type NarrateHit } from '../narrate';
import type { TypeScriptProject } from '../project';
import { LOOKS_DECLARED, TypeScriptSource, hostKeepingFiles, narrativeTestFiles } from '../source';
import { narrative, reproduction } from '../declare';
import { typescriptTitles } from '../titles';

const TAG = `@${'planned'}`;
/** A project written by hand, whatever the one these tests run in: its source under `src/`, its calls the
 *  reference's own file, which every program of this file reads from the disk. */
const PROJECT: TypeScriptProject = { root: ROOT, calls: 'comprehension_harness/typescript/narrate.ts', source: ['src/'], tests: ['tests/'] };
/** The calls' module as a file written here at `src/<name>` imports it. */
const CALLS = `../${PROJECT.calls.replace(/\.ts$/, '')}`;

const scanPlannedComments = (file: string, text: string) => plan.scanPlannedComments(file, text, typescriptTitles);
const scanTodos = (file: string, text: string) => plan.scanTodos(file, text, typescriptTitles);
const scanJourneyCases = (file: string, text: string) => plan.scanJourneyCases(file, text, typescriptTitles);
const scanTitles = (file: string, text: string) => typescriptTitles.read(file, text).tests.filter((t) => !t.planned).map((t) => t.title);

// The calls are the one thing of the stack that runs in production, so a project holds them in its own code:
// the reference is edited, then copied. Held where this stack is the project's own, and nowhere else.
describe('the project\'s copy of the calls', () => {
  const own = 'module' in config.stack && /(?:^|\/)comprehension_harness\/typescript\/index\.ts$/.test(config.stack.module) ? (config.stack as { calls?: string }).calls : undefined;

  it.skipIf(own === undefined)('is the reference, word for word', () => {
    expect(readFileSync(join(ROOT, own!), 'utf8')).toBe(readFileSync(join(ROOT, PROJECT.calls), 'utf8'));
  });
});

describe('planned(…) at run time', () => {
  // The unit project's own collector must never see these hits: its stories are read back as sites under src/.
  const hits: NarrateHit[] = [];
  afterEach(() => {
    installNarrateCollector(null);
    hits.length = 0;
  });

  it('hands the collector the parsed tag and the kind of change', () => {
    installNarrateCollector((hit) => hits.push(hit));
    planned('demo#cut-to-cap', 'The reader **cuts** to the cap.');
    planned.remove('demo#cut-to-cap', 'The old reader goes.');
    expect(hits.map((h) => [h.kind, h.planned, h.sentence])).toEqual([
      ['planned', { feature: 'demo', slug: 'cut-to-cap', change: 'changed' }, 'The reader **cuts** to the cap.'],
      ['planned', { feature: 'demo', slug: 'cut-to-cap', change: 'removed' }, 'The old reader goes.'],
    ]);
  });

  it('hands the collector evidence, and what a place should see, unread: a thunk is the collector\'s to call', () => {
    installNarrateCollector((hit) => hits.push(hit));
    const due = () => ({ due: 2 });
    planned.evidence('demo#cut-to-cap', 'The reader counts the card twice.', () => ({ due: 3 }), { expect: due, distinct: 'id' });
    planned('demo#cut-to-cap', 'The reader **cuts** to the cap.', undefined, { expect: { due: 2 } });
    expect(hits.map((h) => [h.planned?.change, h.expect])).toEqual([['evidence', due], ['changed', { due: 2 }]]);
  });

  it('hands the collector the place a tag names, with its piece', () => {
    installNarrateCollector((hit) => hits.push(hit));
    planned('demo#cut-to-cap:first-cut', 'The reader **cuts** to the cap.');
    expect(hits.map((h) => h.planned)).toEqual([{ feature: 'demo', slug: 'cut-to-cap', place: 'first-cut', change: 'changed' }]);
    expect(() => planned('demo#cut-to-cap:First', 'a bad place')).toThrow(/is not <feature>#<slug> or <feature>#<slug>:<place>/);
  });

  it('hands the collector a built call as a site of the plan: its piece and the place it stands for, no sentence', () => {
    installNarrateCollector((hit) => hits.push(hit));
    built('demo#cut-to-cap:first-cut');
    expect(hits.map((h) => [h.kind, h.planned, h.sentence])).toEqual([['planned', { feature: 'demo', slug: 'cut-to-cap', place: 'first-cut', change: 'built' }, '']]);
    expect(() => built('demo#cut-to-cap')).toThrow(/"demo#cut-to-cap" is not <feature>#<slug>:<place>/);
    installNarrateCollector(null);
    expect(() => built('demo#cut-to-cap')).not.toThrow();
  });

  it('records nothing of an intended step, and hands on the id a built one keeps', () => {
    installNarrateCollector((hit) => hits.push(hit));
    narrate.planned('checkout:read', 'The input is **read**.', { changes: ['demo#cut:first-cut'] });
    expect(hits).toEqual([]);
    narrate.planned.remove('checkout:read', { changes: ['demo#cut'] });
    expect(hits).toEqual([]);
    narrate('The input is **read**.', undefined, { step: 'checkout:read' });
    narrate('The result is **written**.');
    expect(hits.map((h) => [h.kind, h.step])).toEqual([['step', 'checkout:read'], ['step', undefined]]);
  });

  it('hands the collector an arrival, and neither its name nor what a step says it comes after', () => {
    installNarrateCollector((hit) => hits.push(hit));
    arrival('the-rows', 'The read answers.');
    narrate('The rows are shown.', undefined, { step: 'list:show', after: ['the-rows'], via: 'The answer renders the page.' });
    expect(hits.map(({ error: _, watch: __, ...said }) => said)).toEqual([
      { kind: 'arrival', sentence: 'The read answers.' },
      { kind: 'step', sentence: 'The rows are shown.', step: 'list:show' },
    ]);
  });

  it('throws on a malformed tag when a collector listens, and stays silent in production', () => {
    installNarrateCollector(null);
    expect(() => planned('demo', 'no slug')).not.toThrow();
    installNarrateCollector((hit) => hits.push(hit));
    expect(() => planned('demo', 'no slug')).toThrow(/"demo" is not <feature>#<slug>/);
    expect(() => planned.remove('demo#Step', 'bad slug')).toThrow(/is not <feature>#<slug>/);
    expect(hits).toEqual([]);
  });
});

/** A reader over one file written here, at `src/<name>`: the program holds it and what it imports, nothing
 *  else. `types: []` keeps every `@types` package of `node_modules` out, which the compiler would otherwise
 *  load into each program: over a hundred declaration files, half a second a program. */
function sourceOf(name: string, text: string): TypeScriptSource {
  const path = join(PROJECT.root, 'src', name);
  const host = ts.createCompilerHost({});
  const read = host.getSourceFile.bind(host);
  host.getSourceFile = (file, target, ...rest) => (file === path ? ts.createSourceFile(file, text, target, true) : read(file, target, ...rest));
  host.fileExists = ((exists) => (file: string) => file === path || exists(file))(host.fileExists.bind(host));
  return new TypeScriptSource(ts.createProgram({ rootNames: [path], options: { noLib: true, types: [] }, host }), PROJECT);
}

describe('the functions of a file', () => {
  const text = [
    'export function plain(a: number) {',     // 1
    '  return [a].map((x) => x + 1);',         // 2: an inline callback, no function of its own
    '}',                                       // 3
    'export const arrow = async () => {',      // 4
    '  const inner = () => 1;',                // 5
    '  return inner();',                       // 6
    '};',                                      // 7
    'class Reader {',                          // 8
    '  read() { return 1; }',                  // 9
    '}',                                       // 10
    'const table = { pick: () => 2 };',        // 11
  ].join('\n');

  it('names each as a site in it is named, from the line of its name to its last line', () => {
    expect(sourceOf('__functions-demo.ts', text).functions('src/__functions-demo.ts')).toEqual([
      { fn: 'plain', line: 1, endLine: 3 },
      { fn: 'arrow', line: 4, endLine: 7 },
      { fn: 'inner', line: 5, endLine: 5 },
      { fn: 'Reader.read', line: 9, endLine: 9 },
      { fn: 'pick', line: 11, endLine: 11 },
    ]);
  });

  it('gives none of a file outside the program', () => {
    expect(sourceOf('__functions-demo.ts', text).functions('src/__not-there.ts')).toEqual([]);
  });

  // The lot check reads a line a lot took off into the function that held it when the plan was approved.
  it('reads those of a text given, the file as an older commit held it, and none of a file it does not read', () => {
    const source = sourceOf('__functions-demo.ts', text);
    const was = ['// an older head', 'export function gone() {', '  return 0;', '}'].join('\n');
    expect(source.functions('src/__functions-demo.ts', was)).toEqual([{ fn: 'gone', line: 2, endLine: 4 }]);
    expect(source.functions('src/__deleted-since.tsx', was)).toEqual([{ fn: 'gone', line: 2, endLine: 4 }]);
    expect(source.functions('db/078.sql', was)).toEqual([]);
  });
});

describe('where a function is handed on', () => {
  const FILE = 'src/__handed-demo.tsx';
  const lines = [
    'declare const document: any; declare const emitter: any;',
    'declare function setTimeout(run: () => void, ms: number): void;',
    'declare function createRoute(options: unknown): unknown;',
    'declare function wrap<T>(run: T): T;',
    'function refresh() {}',
    'async function later() {}',
    'export function useRefresh() {',
    '  const onVisible = async () => {',
    '    refresh(); // sync',
    '    await later();',
    '    refresh(); // resumed',
    '  };',
    "  document.addEventListener('visibilitychange', onVisible);",
    "  emitter.on('change', {}).then(onVisible as () => void);",
    "  return () => document.removeEventListener('visibilitychange', onVisible);",
    '}',
    'export function arm() {',
    '  setTimeout(() => {',
    '    refresh(); // timer',
    '  }, 10);',
    '}',
    'function guard() { refresh(); /* guard */ }',
    'function probe() { refresh(); /* probe */ }',
    "export const route = createRoute({ path: '/', beforeLoad: guard });",
    'export const deps = { probe };',
    'export function Form() {',
    '  useRefresh();',
    '  const onSend = wrap(() => {',
    '    refresh(); // send',
    '  });',
    '  return <button onClick={onSend} />;',
    '}',
    'export function Named() {',
    '  setTimeout(function tick() {',
    '    refresh(); // tick',
    '    setTimeout(tick, 10);',
    '  }, 10);',
    '  const onReset = wrap(function reset() {',
    '    refresh(); // reset',
    '  });',
    '  setTimeout(async function load() {',
    '    await later();',
    '    refresh(); // loaded',
    '  }, 10);',
    '  return <form onReset={onReset} />;',
    '}',
    'declare function startTimer(run: () => void): number; declare function stopTimer(id: number): void;',
    'export function armOnce() {',
    '  const id = startTimer(() => {',
    '    refresh(); // once',
    '  });',
    '  stopTimer(id);',
    '}',
  ];
  const source = () => sourceOf('__handed-demo.tsx', lines.join('\n'));
  /** The place of a word of the fixture, as a frame of a run would give it. */
  const at = (word: string) => {
    const line = lines.findIndex((l) => l.includes(word));
    return { file: FILE, line: line + 1, column: lines[line].indexOf(word) + 1 };
  };
  const line = (word: string) => at(word).line;
  const fn = (name: string, word: string) => ({ file: FILE, line: line(word), fn: name, narrated: false });

  it('is each reference that hands a named function on, with who does and who refers to that one; a call that takes it back is none', () => {
    const useRefresh = fn('useRefresh', 'function useRefresh');
    expect(source().handed(at('refresh(); // sync'))).toEqual([
      { fn: 'onVisible', how: "handed to document.addEventListener('visibilitychange')", file: FILE, line: line('addEventListener'), by: useRefresh, from: [{ ...fn('Form', 'function Form'), uses: [line('  useRefresh();')] }] },
      { fn: 'onVisible', how: "handed to emitter.on('change').then", file: FILE, line: line('emitter.on'), by: useRefresh, from: [{ ...fn('Form', 'function Form'), uses: [line('  useRefresh();')] }] },
    ]);
  });

  it('is nothing for a function that is only called, and nothing past an await of a named function: it was resumed there', () => {
    expect(source().handed(at('function refresh'))).toEqual([]);
    expect(source().handed(at('refresh(); // resumed'))).toEqual([]);
    expect(['refresh(); // resumed', 'refresh(); // sync', 'refresh(); // loaded', 'declare const document'].map((word) => source().resumed(at(word)))).toEqual([true, false, false, false]);
  });

  it('is the property a function is set as, in the call or the variable that takes the object, at the top of a file too', () => {
    expect(source().handed(at('/* guard */'))).toEqual([{ fn: 'guard', how: 'set as beforeLoad in createRoute', file: FILE, line: line('beforeLoad'), from: [] }]);
    expect(source().handed(at('/* probe */'))).toEqual([{ fn: 'probe', how: 'set as probe of deps', file: FILE, line: line('const deps'), from: [] }]);
  });

  it('is where an inline callback is written; one a call only wraps into a variable is handed on where that variable is', () => {
    expect(source().handed(at('refresh(); // timer'))).toEqual([{ fn: null, how: 'handed to setTimeout', file: FILE, line: line('setTimeout(() =>'), by: fn('arm', 'function arm'), from: [] }]);
    expect(source().handed(at('refresh(); // send'))).toEqual([{ fn: 'onSend', how: 'handed as onClick to <button>', file: FILE, line: line('<button'), by: fn('Form', 'function Form'), from: [] }]);
  });

  it('is where an inline callback is written when it has a name of its own too, under that name', () => {
    const by = fn('Named', 'function Named');
    expect(source().handed(at('refresh(); // tick'))).toEqual([{ fn: 'tick', how: 'handed to setTimeout', file: FILE, line: line('function tick'), by, from: [] }]);
    // It has the one place, so where it was resumed takes nothing from it.
    expect(source().handed(at('refresh(); // loaded'))).toEqual([{ fn: 'load', how: 'handed to setTimeout', file: FILE, line: line('function load'), by, from: [] }]);
    expect(source().handed(at('refresh(); // reset'))).toEqual([{ fn: 'onReset', how: 'handed as onReset to <form>', file: FILE, line: line('<form'), by, from: [] }]);
  });

  it('is where the callback is written when the variable holds what the call returned and no function', () => {
    expect(source().handed(at('refresh(); // once'))).toEqual([{ fn: null, how: 'handed to startTimer', file: FILE, line: line('startTimer(() =>'), by: fn('armOnce', 'function armOnce'), from: [] }]);
  });

  it('says whether the source calls the function: by name or as an element, not where it is handed on or taken back, nor in its own body', () => {
    const called = (word: string) => source().called(at(word));
    expect(['function refresh', '  useRefresh();'].map(called)).toEqual([true, false]);
    expect(called('document.addEventListener')).toBe(true);
    expect(['refresh(); // sync', 'refresh(); // resumed', '/* guard */', 'refresh(); // timer', 'refresh(); // tick', 'refresh(); // send'].map(called)).toEqual([false, false, false, false, false, false]);
    expect(called('declare const document')).toBe(true);
  });

  it('is nothing outside the source, and nothing where no function holds the place', () => {
    expect(source().handed({ file: 'tests/__not-source.ts', line: 1, column: 1 })).toEqual([]);
    expect(source().handed(at('declare const document'))).toEqual([]);
    expect(source().handed({ file: FILE, line: 999, column: 1 })).toEqual([]);
  });
});

describe('what a planned site says the place should see', () => {
  const at = (call: string) => {
    const text = `import { planned } from '${CALLS}';\nexport function count(rows: number[]) {\n  ${call};\n  return rows.length;\n}\n`;
    return sourceOf('__planned-demo.ts', text).sites('src/__planned-demo.ts').map((site) => site.planned);
  };

  it('reads the place a planned call names in its tag, and refuses one on a function that goes or a place a bug shows', () => {
    expect(at(`planned('demo#cut:first-cut', 'The count is read once.')`)).toEqual([{ feature: 'demo', slug: 'cut', place: 'first-cut', sentence: 'The count is read once.', change: 'changed', signature: null }]);
    expect(() => at(`planned('demo#cut:First', 'The count is read once.')`)).toThrow(/"demo#cut:First" names its place after the colon, one kebab-case name/);
    expect(() => at(`planned.remove('demo#cut:first-cut', 'The count goes.')`)).toThrow(/planned.remove\(…\) at src\/__planned-demo.ts:3 names a place, and only a place that becomes code has one: 'demo#cut'/);
    expect(() => at(`planned.evidence('demo#cut:first-cut', 'The count is read twice.')`)).toThrow(/planned.evidence\(…\) .* names a place/);
  });

  it('reads a built call as a site of the plan that says its place and nothing else', () => {
    const read = (call: string) => sourceOf('__built-demo.ts', `import { built } from '${CALLS}';\nexport function count(rows: number[]) {\n  ${call};\n  return rows.length;\n}\n`).sites('src/__built-demo.ts');
    expect(read(`built('demo#cut:first-cut')`).map((site) => [site.kind, site.fn, site.sentence, site.planned])).toEqual([
      ['planned', 'count', '', { feature: 'demo', slug: 'cut', place: 'first-cut', sentence: '', change: 'built', signature: null }],
    ]);
    expect(() => read(`built('demo#cut')`)).toThrow(/built\(…\) at src\/__built-demo.ts:3 takes one literal, '<feature>#<slug>:<place>'/);
    expect(() => read(`built('demo#cut:first-cut', 'a clause')`)).toThrow(/takes one literal/);
  });

  it('reads evidence, its expectation as written and the keys each crossing sees its own of', () => {
    expect(at(`planned.evidence('demo#cut', 'The count is read twice.', () => ({ due: rows.length }), { expect: () => ({ due: rows.length - 1 }), distinct: ['id', 'row'] })`)).toEqual([
      { feature: 'demo', slug: 'cut', sentence: 'The count is read twice.', change: 'evidence', signature: null, expect: '{ due: rows.length - 1 }', distinct: ['id', 'row'] },
    ]);
    expect(at(`planned('demo#cut', 'The count is read once.', () => ({ due: rows.length }), { expect: { due: 2 }, distinct: 'id' })`)).toMatchObject([{ change: 'changed', expect: '{ due: 2 }', distinct: ['id'] }]);
    expect(at(`planned.evidence('demo#cut', 'The count is read twice.')`)).toEqual([{ feature: 'demo', slug: 'cut', sentence: 'The count is read twice.', change: 'evidence', signature: null }]);
  });

  it('reads what a changed place does today, and refuses it on evidence, whose sentence says it', () => {
    expect(at(`planned('demo#cut', 'The count leaves for the reader.', undefined, { today: 'Each row counts itself.' })`)).toEqual([
      { feature: 'demo', slug: 'cut', sentence: 'The count leaves for the reader.', change: 'changed', signature: null, today: 'Each row counts itself.' },
    ]);
    expect(() => at(`planned.evidence('demo#cut', 'Seen.', undefined, { today: 'Each row counts itself.' })`)).toThrow(/evidence is what is seen there today/);
  });

  it('refuses what production would compute: a variable, a thunk with a body, a key that is no literal', () => {
    expect(() => at(`planned.evidence('demo#cut', 'Seen.', undefined, rows)`)).toThrow(/is an object literal/);
    expect(() => at(`planned.evidence('demo#cut', 'Seen.', undefined, { expect: () => { return { due: 2 }; } })`)).toThrow(/expect is an object literal/);
    expect(() => at(`planned.evidence('demo#cut', 'Seen.', undefined, { distinct: [String(rows)] })`)).toThrow(/distinct names keys/);
    expect(() => at(`planned('demo#cut', 'Cut.', undefined, { today: String(rows) })`)).toThrow(/today is a string literal/);
    expect(() => at(`planned.evidence('demo#cut', 'Seen.', undefined, { why: 'x' })`)).toThrow(/expect, distinct and today/);
  });
});

describe('the steps of a narrative', () => {
  const read = (...lines: string[]) => sourceOf('__steps-demo.ts', [`import { arrival, event, narrate, planned, section } from '${CALLS}';`, 'export function checkout(rows: number[]) {', ...lines, '}'].join('\n'));
  const sites = (...lines: string[]) => read(...lines).sites('src/__steps-demo.ts');

  // The page draws no watch column for a site that does not say it has one.
  it('says which sites declare a watch, whatever it returns, and no other', () => {
    expect(sites(
      `narrate('A step.', () => ({}));`, `narrate('No watch.');`, `narrate('No watch.', undefined, { step: 'checkout:none' });`, `narrate('A step.', () => ({}), { step: 'checkout:one' });`,
      `event('A cause.', () => ({ rows }));`, `event('No watch.');`, `planned('demo#cut:one', 'A change.', () => ({ rows }));`, `planned('demo#cut:two', 'No watch.', undefined, { expect: { due: 2 } });`,
      `narrate.planned('checkout:later', 'No watch.', { changes: ['demo#cut:one'] });`,
    ).map((s) => s.hasWatch)).toEqual([true, undefined, undefined, true, true, undefined, true, undefined, undefined]);
  });

  it('reads an intended step with the places it explains, and the id a built one keeps', () => {
    expect(sites(`narrate.planned('checkout:read', 'The input is **read**.', { changes: ['demo#cut:one'] });`, `narrate.planned('checkout:write', 'It is written.');`, `narrate('It is sent.', () => ({ rows }), { step: 'checkout:send' });`, `narrate('It ends.');`)
      .map((s) => [s.kind, s.sentence, s.narration])).toEqual([
      ['step', 'The input is **read**.', { id: 'checkout:read', planned: true, changes: ['demo#cut:one'] }],
      ['step', 'It is written.', { id: 'checkout:write', planned: true, changes: [] }],
      ['step', 'It is sent.', { id: 'checkout:send', planned: false, changes: [] }],
      ['step', 'It ends.', undefined],
    ]);
  });

  it('reads the mark of a step a plan removes, and a step linked to a piece that has no place for it', () => {
    expect(sites(`narrate.planned.remove('checkout:send', { changes: ['demo#cut:one'] });`, `narrate.planned.remove('checkout:end');`, `narrate.planned('checkout:read', 'It is read.', { changes: ['demo#cut'] });`)
      .map((s) => [s.kind, s.sentence, s.narration])).toEqual([
      ['step', '', { id: 'checkout:send', planned: true, changes: ['demo#cut:one'], removes: true }],
      ['step', '', { id: 'checkout:end', planned: true, changes: [], removes: true }],
      ['step', 'It is read.', { id: 'checkout:read', planned: true, changes: ['demo#cut'] }],
    ]);
  });

  it('reads an arrival by its name, and what a step says it comes after, with an id or none', () => {
    const after = { arrivals: ['the-rows', 'the-total'], via: 'The answers render the page.' };
    const said = `after: ['the-rows', 'the-total'], via: 'The answers render the page.'`;
    expect(sites(`arrival('the-rows', 'The read answers.', () => ({ rows }));`, `arrival('the-total', 'The sum answers.');`, `narrate('It is shown.', undefined, { ${said} });`, `narrate('It is sent.', () => ({ rows }), { step: 'checkout:send', ${said} });`)
      .map((s) => [s.kind, s.sentence, s.hasWatch, s.arrival, s.narration?.id, s.after])).toEqual([
      ['arrival', 'The read answers.', true, 'the-rows', undefined, undefined],
      ['arrival', 'The sum answers.', undefined, 'the-total', undefined, undefined],
      ['step', 'It is shown.', undefined, undefined, undefined, after],
      ['step', 'It is sent.', true, undefined, 'checkout:send', after],
    ]);
  });

  it('reads a shell whose body also plans steps, before its call or after its throw', () => {
    const step = (id: string) => `narrate.planned('checkout:${id}', 'A step.');`;
    const shell = sites(step('read'), `planned('demo#cut:one', 'The checkout reads.');`, `throw new Error('planned: demo#cut');`, step('write'));
    expect(shell.find((s) => s.planned)?.planned).toMatchObject({ change: 'added', signature: 'export function checkout(rows: number[])' });
  });

  // A function that holds two places is declared by the first; the throw then follows the other.
  it('reads a shell whose body plans other places before its throw, and its first call alone as declaring it', () => {
    const shell = sites(`planned('demo#cut:one', 'The checkout reads.');`, `narrate.planned('checkout:read', 'A step.');`, `planned('demo#cap:two', 'The cap is read.');`, `throw new Error('planned: demo#cut');`);
    expect(shell.filter((s) => s.planned).map((s) => [s.planned!.place, s.planned!.change, s.planned!.signature])).toEqual([
      ['one', 'added', 'export function checkout(rows: number[])'],
      ['two', 'changed', null],
    ]);
    expect(() => sites(`planned('demo#cut:one', 'The checkout reads.');`, `planned('demo#cap:two', 'The cap is read.');`, `throw new Error('planned: demo#cap');`)).toThrow(/must throw new Error\('planned: demo#cut'\) after its planned\(…\) calls/);
    expect(sites(`planned('demo#cut:one', 'The checkout reads.');`, `planned.evidence('demo#cap', 'The cap is seen.');`, `throw new Error('planned: demo#cut');`).find((s) => s.planned?.place === 'one')?.planned?.change).toBe('changed');
  });

  it('takes a member of another object for no site', () => {
    expect(sites('rows.constructor.call(rows);', `const other = { planned: (_: string) => {} };`, `other.planned('checkout:read');`)).toEqual([]);
  });

  // Read as no site, the call would be in no page and no check: a planned step no order names would pass.
  it('refuses a call of a site whose name nothing declares, its import left out, and takes a local of that name for no site', () => {
    const unimported = (...lines: string[]) => sourceOf('__steps-demo.ts', ['export function checkout(rows: number[]) {', ...lines, '}'].join('\n')).sites('src/__steps-demo.ts');
    expect(() => unimported(`narrate.planned('checkout:read', 'A step.');`)).toThrow(/src\/__steps-demo\.ts:2 calls `narrate`, and nothing there declares that name — import it from /);
    expect(() => unimported(`planned('demo#cut:one', 'A change.');`)).toThrow(/calls `planned`, and nothing there declares that name/);
    expect(unimported('const event = (_: string) => rows;', `event('A cause.');`)).toEqual([]);
  });

  it.each([
    [`narrate.planned(String(rows), 'A step.');`, /its strings literal/],
    [`narrate.planned('checkout', 'A step.');`, /a step's id is a literal, two kebab-case names/],
    [`narrate.planned('checkout:read', 'A step.', { changes: rows as never });`, /changes is an array of literals/],
    [`narrate.planned('checkout:read', 'A step.', { changes: ['demo#cut:Not_A_Place'] });`, /names its place after the colon/],
    [`narrate.planned.remove('checkout:read', 'A step.');`, /narrate\.planned\.remove\('<flow>:<step>'/],
    [`narrate.planned('checkout:read', 'A step.', { changes: ['demo#cut:one', 'demo#cut:one'] });`, /changes names one twice/],
    [`narrate('A step.', undefined, { step: String(rows) });`, /a step's id is a literal/],
    [`narrate(String(rows), undefined, { step: 'checkout:read' });`, /its strings literal/],
    [`narrate('A step.', undefined, rows as never);`, /an object literal holding step, after, via alone/],
    [`narrate('A step.', undefined, { after: ['the-rows'] });`, /after and via go together/],
    [`narrate('A step.', undefined, { via: 'It renders.' });`, /after and via go together/],
    [`narrate('A step.', undefined, { after: [], via: 'It renders.' });`, /after names at least one arrival/],
    [`narrate('A step.', undefined, { after: ['The rows'], via: 'It renders.' });`, /each by its kebab-case name/],
    [`narrate('A step.', undefined, { after: [String(rows)], via: 'It renders.' });`, /after is an array of literals/],
    [`narrate('A step.', undefined, { after: ['the-rows'], via: String(rows) });`, /via is one literal sentence/],
    [`arrival(String(rows), 'The read answers.');`, /its name one kebab-case literal/],
    [`arrival('the-rows', String(rows));`, /its sentence a literal/],
    [`section(String(rows));`, /is written section\('<headline>'\), a literal/],
  ])('refuses %s', (line, message) => {
    expect(() => sites(line)).toThrow(message);
  });
});

describe('what a narrative declares', () => {
  const declared = (call: string) => sourceOf('__narrative-demo.ts', `/** The input precedes the result. */\n${call}\n`).declaration('src/__narrative-demo.ts', 'A checkout');
  const todo = `it.todo('demo#cut: reads then writes');`;

  it('is its summary and its first test, with what it rides on, its tags or an order only where it says one', () => {
    const plain = { summary: 'The input precedes the result.', firstTest: 'reads', line: 2, file: 'src/__narrative-demo.ts', title: 'A checkout' };
    expect(declared(`narrative('A checkout', () => { it('reads', () => {}); });`)).toEqual(plain);
    expect(declared(`narrative('A checkout', { ridesOn: ['A basket is assembled'], tags: ['mechanism', 'doc'] }, () => { it('reads', () => {}); });`))
      .toEqual({ ...plain, ridesOn: ['A basket is assembled'], tags: ['mechanism', 'doc'] });
  });

  it('is, among the cases of a journey, its summary and its first test, and no option: its rides are observed', () => {
    const inJourney = (...lines: string[]) => sourceOf('__narrative-demo.ts', [`import { journey, narrative } from '../comprehension_harness/typescript/journey';`, ...lines].join('\n')).declaration('src/__narrative-demo.ts', 'A checkout');
    const told = `narrative('A checkout', () => { test.describe('a group', () => { test('walks', async () => {}); }); });`;
    expect(inJourney(`journey('Buy a basket', {}, () => {`, '/** The input precedes the result. */', told, '});'))
      .toEqual({ summary: 'The input precedes the result.', firstTest: 'walks', line: 4, journey: { name: 'Buy a basket', slug: 'buy-a-basket' }, file: 'src/__narrative-demo.ts', title: 'A checkout' });
    expect(() => inJourney(told)).toThrow(/stands inside journey\('<name>', …\)/);
    expect(() => inJourney(`journey('Buy a basket', {}, () => { narrative('A checkout', { ridesOn: ['A basket'] }, () => { test('walks', async () => {}); }); });`)).toThrow(/told by the cases of a journey/);
  });

  it('is its intended order, planned while its first test is one to write', () => {
    const steps = `{ steps: ['checkout:read', 'checkout:write'] }`;
    const intended = { steps: ['checkout:read', 'checkout:write'], test: 'demo#cut: reads then writes' };
    expect(declared(`narrative('A checkout', ${steps}, () => { ${todo} it('another', () => {}); });`).intended).toEqual({ ...intended, planned: true });
    expect(declared(`narrative('A checkout', ${steps}, () => { it('demo#cut: reads then writes', () => { canonical(); }); });`).intended).toEqual({ ...intended, planned: false });
  });

  it('is, on a written reference case, the order a plan leaves beside the one that runs', () => {
    const orders = `{ steps: ['checkout:read', 'checkout:write'], planned: ['checkout:read', 'checkout:check'] }`;
    expect(declared(`narrative('A checkout', ${orders}, () => { it('demo#cut: reads then writes', () => {}); });`).intended)
      .toEqual({ steps: ['checkout:read', 'checkout:write'], test: 'demo#cut: reads then writes', planned: false, plannedSteps: ['checkout:read', 'checkout:check'] });
    expect(() => declared(`narrative('A checkout', ${orders}, () => { ${todo} });`)).toThrow(/a case to write declares its one order in steps/);
    expect(() => declared(`narrative('A checkout', { planned: ['checkout:read'] }, () => { it('reads', () => {}); });`)).toThrow(/beside steps, the order that runs/);
  });

  it.each([
    [`{ tags: ['contributor'] }`, todo, /its tags are among mechanism, doc/],
    [`{ tags: [] }`, todo, /its tags are among mechanism, doc/],
    [`{ ridesOn: [] }`, todo, /ridesOn names at least one narrative/],
    [`{ ridesOn: RIDDEN }`, todo, /ridesOn is an array of literals/],
    [`{ scope: 'doc' }`, todo, /its options are an object literal/],
    [`{ steps: [] }`, todo, /steps names at least one/],
    [`{ steps: ['checkout:read', 'checkout:read'] }`, todo, /steps names one twice/],
    [`{ steps: ['read'] }`, todo, /a step's id is a literal/],
    [`{ steps: STEPS }`, todo, /steps is an array of literals/],
    [`{ steps: ['checkout:read'] }`, '', /its first test is its reference case/],
    [`{ steps: ['checkout:read'] }`, `it.each([1])('reads %s', () => {}); ${todo}`, /no table and no reproduction/],
    [`{ steps: ['checkout:read'] }`, `${todo} it('another', () => { canonical(); });`, /canonical\(\) marks no other/],
  ])('refuses %s over %s', (options, body, message) => {
    expect(() => declared(`narrative('A checkout', ${options}, () => { ${body} });`)).toThrow(message);
  });

  it('is found in a test beside the code it tests as in one under the tests\' folder, and in no dependency', () => {
    const root = mkdtempSync(join(tmpdir(), 'narrative-tests-'));
    const declares = (depth: string) => `import { narrative } from '${depth}comprehension_harness/typescript/declare';\n`;
    for (const [file, text] of [
      ['src/lib/a.test.ts', declares('../../')],
      ['src/lib/plain.test.ts', "import { it } from 'vitest';\n"],
      ['src/node_modules/dep/b.test.ts', declares('../../../')],
      ['tests/flows/c.test.tsx', declares('../../')],
      ['tests/flows/helper.ts', declares('../../')],
      ['tests/walks/d.journey.spec.ts', "import { journey, narrative, screen } from '../../comprehension_harness/typescript/journey';\n"],
      ['tests/walks/e.journey.spec.ts', "import { journey, screen } from '../../comprehension_harness/typescript/journey';\n"],
    ]) {
      mkdirSync(join(root, file, '..'), { recursive: true });
      writeFileSync(join(root, file), text);
    }
    try {
      expect(narrativeTestFiles({ ...PROJECT, root, source: ['src/', 'src/lib/'], tests: ['tests/', 'absent/'] })).toEqual(['src/lib/a.test.ts', 'tests/flows/c.test.tsx', 'tests/walks/d.journey.spec.ts']);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('refuses another tag, and a ride on no title, when the file runs', () => {
    expect(() => narrative('A checkout', { tags: ['contributor' as never] }, () => {})).toThrow(/the tags of "A checkout" are among mechanism, doc, not \["contributor"\]/);
    expect(() => narrative('A checkout', { ridesOn: [''] }, () => {})).toThrow(/"A checkout" rides on narratives named by their titles/);
  });
});

describe('a name read from a place that is no site', () => {
  it('is resolved and used in the scope of the function opened on its line, a test\'s own', () => {
    const text = [
      `import { narrate } from '${CALLS}';`,  // 1
      'declare function it(title: string, body: () => void): void;', // 2
      'const basket = 1;',                         // 3
      `it('sums the \`lines\`', () => {`,          // 4
      '  const lines = basket;',                   // 5
      `  narrate('A step.');`,                     // 6
      '  void lines;',                             // 7
      '});',                                       // 8
    ].join('\n');
    const source = sourceOf('__scope-demo.ts', text);
    const test = { file: 'src/__scope-demo.ts', line: 4, column: 1, fn: '(module)' };
    const lines = { file: test.file, line: 5, column: 9 };
    expect(source.resolve(test, 'lines')).toEqual({ linked: true, rule: '1b', at: lines });
    expect(source.resolve(test, 'narrate')).toMatchObject({ linked: true, rule: 1, at: { file: PROJECT.calls } });
    expect(source.resolve(test, 'basket')).toMatchObject({ linked: true, rule: 2 });
    expect(source.useSite(test, 'lines', lines)).toEqual({ file: test.file, line: 7, column: 8 });
    expect(source.resolve({ ...test, line: 3 }, 'lines')).toMatchObject({ linked: false });
  });
});

describe('a program made after another', () => {
  it('parses again the file saved since, and no other: a render kept live pays for what changed', () => {
    const dir = mkdtempSync(join(tmpdir(), 'kept-files-'));
    const [untouched, saved] = ['untouched.ts', 'saved.ts'].map((name) => join(dir, name));
    writeFileSync(untouched, 'export const kept = 1;\n');
    writeFileSync(saved, 'export const before = 1;\n');
    const options = { noLib: true, types: [] };
    const program = (previous?: ts.Program) => ts.createProgram({ rootNames: [untouched, saved], options, host: hostKeepingFiles(options), oldProgram: previous });

    const first = program();
    writeFileSync(saved, 'export const after = 2;\n');
    // A save is told by its time: this one is a second later, whatever the grain of the clock.
    utimesSync(saved, new Date(), new Date(Date.now() + 1000));
    const second = program(first);

    expect(second.getSourceFile(untouched)).toBe(first.getSourceFile(untouched));
    expect(second.getSourceFile(saved)!.text).toBe('export const after = 2;\n');
    rmSync(dir, { recursive: true });
  });
});

describe('the shape of a declared name', () => {
  it.each(['OrderBand', 'latestPriors', 'SETTINGS_COLUMNS'])('takes `%s` for one: a type, a function, a constant', (name) => expect(LOOKS_DECLARED.test(name)).toBe(true));

  // A table or a column is named in a sentence and declared nowhere: the check must not hold it to a declaration.
  it.each(['user_preferences', 'push_enabled_at', 'total', 'id'])('does not take `%s` for one', (name) => expect(LOOKS_DECLARED.test(name)).toBe(false));
});

describe('what a comment site stands on', () => {
  const on = (file: string, text: string) => scanPlannedComments(file, text).map((s) => s.on);

  it('is the name the declaration under it gives, a docblock between them skipped', () => {
    expect(on('src/rule.ts', `// ${TAG} demo#cut the bounds gain the cap\n/**\n * Each figure's bounds.\n */\nexport function orderBounds(rule: Rule) {\n`)).toEqual(['orderBounds']);
    expect(on('src/rule.ts', `// ${TAG} demo#cut gains a field\nexport interface OrderRule {\n// ${TAG} demo#cut gains an entry\nexport const LIMITS = {\n`)).toEqual(['OrderRule', 'LIMITS']);
  });

  it('is the title of the test under it, so a removal says which test goes', () => {
    expect(on('tests/x.test.ts', `  // ${TAG}.remove demo#cut held by the reference case\n  it('a tap moves the figure, and it\\'s not saved', async () => {\n`)).toEqual(['it "a tap moves the figure, and it\'s not saved"']);
    expect(on('tests/x.test.ts', `// ${TAG} demo#cut the rows gain the cap\nit.each<Row>([\n`)).toEqual(['it.each, a table of cases']);
    // Two comments stacked on one test stand on that test, both of them.
    expect(on('tests/x.test.ts', `// ${TAG} demo#cut reads Y's range\n// ${TAG} demo#cut reads the fourth row\nit('the reference case', () => {\n`)).toEqual(['it "the reference case"', 'it "the reference case"']);
  });

  it('is the declaration past blank lines, and nothing over a line that declares nothing, nor outside TypeScript', () => {
    expect(on('src/a.ts', `// ${TAG} demo#cut a note\n\nexport function far() {}\n`)).toEqual(['far']);
    expect(on('src/a.ts', `// ${TAG} demo#cut a note\nsetup();\n\nexport function far() {}\n`)).toEqual([null]);
    expect(on('src/a.ts', `// ${TAG} demo#cut the select names the column\n  .select(COLUMNS)\n`)).toEqual([null]);
    expect(on('db/078.sql', `-- ${TAG} demo#cut the column\nALTER TABLE t ADD COLUMN c int;\n`)).toEqual([null]);
  });
});

describe('the tests of a file', () => {
  const file = 'tests/x.test.ts';
  const wrap = (...lines: string[]) => `describe('x', () => {\n${lines.join('\n')}\n});\n`;

  it('reads every test title but a todo\'s: plain, with a modifier, from a table', () => {
    expect(scanTitles(file, wrap(`it('one', () => {});`, `it.skip('two', () => {});`, `test.each([1, 2])('three %s', () => {});`, `it.todo('four');`, 'it.each`\na\n${1}\n`(\'five $a\', () => {});'))).toEqual(['one', 'two', 'three %s', 'five $a']);
  });

  it('tells a test to write from a tagged test that runs, each with its line', () => {
    const text = wrap(`it.todo('demo#cut: lists two [rule-is-the-judge]');`, `test.todo('demo#cut: reads in order');`, `it('demo#cut: written', () => {});`, `it('orders#band: lists the due rows', () => {});`, `it('untagged', () => {});`);
    expect(scanTodos(file, text).map((t) => [`${t.feature}#${t.slug}`, t.line, t.title, t.rule, t.written])).toEqual([
      ['demo#cut', 2, 'lists two', 'rule-is-the-judge', false],
      ['demo#cut', 3, 'reads in order', null, false],
      ['demo#cut', 4, 'written', null, true],
      ['orders#band', 5, 'lists the due rows', null, true],
    ]);
  });

  const read = (path: string, text: string) => typescriptTitles.read(path, text).tests.map(({ title, reproduction, body }) => ({ title, reproduction, body }));
  const failing = (lines: string[]) => wrap(`reproduction('demo#cut: counts what is due [due-is-total]', async () => {`, ...lines, '});');
  const fixed = (lines: string[]) => wrap(`  it('demo#cut: counts what is due [due-is-total]', async () => {`, ...lines.map((l) => `  ${l}`), '  });');
  const body = ['  const due = count();', '  expect(due).toBe(2);'];

  it('reads a reproduction as a written test failing today, whose hash its fix keeps when it edits no line of it', () => {
    const [before] = read(file, failing(body));
    expect(before).toEqual({ title: 'demo#cut: counts what is due [due-is-total]', reproduction: true, body: expect.stringMatching(/^[0-9a-f]{12}$/) });
    const [after] = read(file, fixed(body));
    expect(after).toEqual({ ...before, reproduction: undefined });
    expect(read(file, failing(['  const due = count();', '  expect(due).toBe(3);']))[0].body).not.toBe(before.body);
    expect(scanTodos(file, failing(body))).toMatchObject([{ written: true, reproduction: true, body: before.body }]);
  });

  it('reads a browser reproduction by its mask, which its hash leaves out, and hashes no untagged test', () => {
    const masked = `test('demo#cut: shows the due count', async ({ page }) => {\n  test.fail(process.env.REPRO_UNMASK !== '1');\n  await page.goto('/');\n});\n`;
    const unmasked = `test('demo#cut: shows the due count', async ({ page }) => {\n  await page.goto('/');\n});\n`;
    const [failingNow] = read('tests/e2e/x.spec.ts', masked);
    expect(failingNow.reproduction).toBe(true);
    expect(read('tests/e2e/x.spec.ts', unmasked)).toEqual([{ ...failingNow, reproduction: undefined }]);
    expect(read(file, wrap(`it('untagged', () => { expect(1).toBe(1); });`))).toEqual([{ title: 'untagged', reproduction: undefined, body: undefined }]);
  });

  // A fixture edited under a reproduction changes what it runs on, though no line of the test moved.
  it('reads what a written test of a plan rests on in its own file, and follows it no further than the file', () => {
    const helpers = (text: string) => typescriptTitles.read(file, text).tests.map((t) => t.helpers?.map((h) => h.name));
    const text = (rows: string) => [
      `import { count } from '../src/count';`,
      `const ROWS = ${rows};`,
      'function due(rows: number[]) { return count(rows) + OFFSET; }',
      'const OFFSET = 1;',
      'const unused = 0;',
      `describe('x', () => {`,
      '  const seed = () => [...ROWS];',
      `  reproduction('demo#cut: counts what is due', () => {`,
      '    const local = seed();',
      '    expect(due(local)).toBe(2);',
      '  });',
      `  it('untagged', () => { expect(due(seed())).toBe(2); });`,
      '});',
    ].join('\n');
    expect(helpers(text('[1, 2]'))).toEqual([['OFFSET', 'ROWS', 'due', 'seed'], undefined]);
    const [[before], [after]] = [text('[1, 2]'), text('[1, 2, 3]')].map((t) => typescriptTitles.read(file, t).tests);
    expect(after.body).toBe(before.body);
    expect(after.helpers!.filter((h, i) => h.hash !== before.helpers![i].hash).map((h) => h.name)).toEqual(['ROWS']);
  });

  it('says what a comment above a reproduction stands on', () => {
    expect(scanPlannedComments(file, `// ${TAG} demo#cut the count is due\nreproduction('demo#cut: counts', () => {\n`).map((s) => s.on)).toEqual(['reproduction "demo#cut: counts"']);
  });
});

describe('reproduction(…)', () => {
  it('refuses a title that names no piece', () => {
    expect(() => reproduction('counts what is due', () => {})).toThrow(/is not '<feature>#<slug>: <title>' — /);
  });
});

describe('the journey cases of a journey test', () => {
  it('reads each todo under its journey, the feature a string or a constant of the file', () => {
    const cases = scanJourneyCases('tests/e2e/journeys/a.journey.spec.ts', [
      "const CAP = 'demo';",
      "journey('Change the rule', {}, () => {",
      "  todo(CAP, 'rule-card', 'a fourth row sits under the three');",
      "  todo('other', 'rule-card', 'not ours');",
      '});',
    ].join('\n'));
    expect(cases.map((c) => [c.feature, c.journey, c.screen, c.title, c.line])).toEqual([
      ['demo', 'Change the rule', 'rule-card', 'a fourth row sits under the three', 3],
      ['other', 'Change the rule', 'rule-card', 'not ours', 4],
    ]);
  });

  it('refuses a journey case it cannot attribute', () => {
    expect(() => scanJourneyCases('a.journey.spec.ts', "journey('J', {}, () => { todo(feature(), 's', 't'); });")).toThrow(/a\.journey\.spec\.ts:1 — todo\(feature, screen, title\) takes three strings/);
    expect(() => scanJourneyCases('a.journey.spec.ts', "todo('demo', 's', 't');")).toThrow(/todo\(\) stands inside journey/);
    expect(scanJourneyCases('a.journey.spec.ts', "journey('J', {}, () => {});")).toEqual([]);
  });

  it('gives each journey with its screens: where a case first reaches one, how often, and what a feature plans', () => {
    const read = (text: string) => typescriptTitles.read('a.journey.spec.ts', text).journeys!;
    const [journey, ...rest] = read([
      "const CAP = 'demo';",
      "journey('Change the rule', { who: 'A learner.', wants: 'To set it.', now: '2026-01-01T00:00:00Z' }, () => {",
      "  plannedScreen(CAP, 'rule-undone', { from: 'rule', by: 'taps Undo', what: 'w', mockup: 'm' });",
      "  plannedScreen(CAP, 'rule-saved', { from: 'rule', by: 'taps Save', what: 'w', mockup: 'm' });",
      "  test('one', async ({ page }) => { await screen(page, 'rule', { why: 'w' }); await screen(page, 'rule-saved', { why: 'w' }); });",
      "  test('two', async ({ page }) => { await screen(page, 'rule', { why: 'w' }); });",
      '});',
    ].join('\n'));
    expect(rest).toEqual([]);
    expect(journey).toEqual({ name: 'Change the rule', slug: 'change-the-rule', who: 'A learner.', wants: 'To set it.', file: 'a.journey.spec.ts', line: 2, column: 1, screens: [
      { id: 'rule-undone', line: 3, visits: 0, plannedBy: 'demo' },
      { id: 'rule-saved', line: 5, visits: 1 },
      { id: 'rule', line: 5, visits: 2 },
    ] });
    expect(() => read("journey('J', {}, () => { screen(page, id(), {}); });")).toThrow(/a\.journey\.spec\.ts:1 — screen\(\) names its screen by a string/);
    expect(() => read("const at = () => screen(page, 'rule', {}); journey('J', {}, () => {});")).toThrow(/screen\(\) stands inside journey/);
  });

  // The lot check takes a written case for the planned one it replaces by its feature, its journey and its title.
  it('gives a written case its journey, so a case written under its approved title is no untagged test', () => {
    const file = 'tests/e2e/journeys/a.journey.spec.ts';
    const before = [
      "journey('Choose an example', {}, () => {",
      "  todo('demo', 'picker', 'opens the picker');",
      "  todo('demo', 'picker', 'keeps the active model');",
      "  todo('other', 'picker', 'keeps Close visible');",
      '});',
    ].join('\n');
    const after = [
      "journey('Choose an example', {}, () => {",
      "  test('opens the picker', async () => {});",
      "  test('keeps Close visible', async () => {});",
      '});',
      "journey('Edit a model', {}, () => {",
      "  test('keeps the active model', async () => {});",
      '});',
      "test('outside any journey', async () => {});",
    ].join('\n');
    expect(typescriptTitles.read(file, after).tests.map((t) => [t.title, t.journey])).toEqual([
      ['opens the picker', 'Choose an example'],
      ['keeps Close visible', 'Choose an example'],
      ['keeps the active model', 'Edit a model'],
      ['outside any journey', undefined],
    ]);
    expect(plan.testChanges('demo', file, before, after, typescriptTitles)).toMatchObject({
      came: ['opens the picker', 'keeps Close visible', 'keeps the active model', 'outside any journey'],
      untagged: ['keeps Close visible', 'keeps the active model', 'outside any journey'],
      deleted: [],
    });
  });
});
