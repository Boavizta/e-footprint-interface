/**
 * The stack's collector (`comprehension_harness/typescript/collector.ts`), run as a test run installs it: a
 * vitest of its own in `collector-run/`, a small project with its own configuration whatever the one this test
 * runs in, whose stories, written to a folder of its own rather than a cache, are read back, then deleted.
 *
 * What is worth fencing: that a reproduction has a story whatever it crossed, which says it failed as expected
 * and how, at which line of the test; that a place's expectation is read at each crossing; that a hit says
 * whether a hook or the body made it, the cap and a retry included; that a reference case is held to its
 * narrative's declared order, and nothing else is; that a frame the source maps do not give is marked, not passed
 * off as a line of the source; that a deep step keeps its outermost callers; which functions a story says its test entered; and what a run started for a person leaves of the stories — none written, none
 * deleted.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { storyFile } from '../../config';
import { MAX_HITS_PER_SITE, STORIES_DIR_SWITCH, STORIES_SWITCH, failureOf } from '../story';

/** The project these runs are started in: its own configuration, and its tests under `tests/`. */
const PROJECT = join(dirname(fileURLToPath(import.meta.url)), 'collector-run');

/** Where these runs write their stories: a folder of their own, never the cache a renderer reads and watches. */
const STORIES = mkdtempSync(join(tmpdir(), 'collector-stories-'));

/** Runs one file of the folder under the collector, and gives what it printed; its exit status is no part of what is read. */
function run(file: string, env: Record<string, string> = {}): string {
  try {
    return execFileSync('npx', ['vitest', 'run', `tests/${file}`], { cwd: PROJECT, env: { ...process.env, [STORIES_DIR_SWITCH]: STORIES, ...env }, stdio: 'pipe', encoding: 'utf8' });
  } catch (failed) { // A reproduction that passes fails its run, and is read from its story all the same.
    const { stdout, stderr } = failed as { stdout: string; stderr: string };
    return stdout + stderr;
  }
}

const storyOf = (file: string) => join(STORIES, basename(storyFile(`tests/${file}`)));

describe('how a reproduction failed', () => {
  it('is text for a page: none of the colours a run gives its terminal', () => {
    expect(failureOf({ message: 'expected \u001b[32m2\u001b[39m to be \u001b[31m3\u001b[39m', stack: 'Error\n    at node:internal' })).toEqual({ message: 'expected 2 to be 3', file: null, line: 0 });
  });
});

describe('the collector', () => {
  afterAll(() => {
    rmSync(STORIES, { recursive: true, force: true });
  });

  it('writes a reproduction\'s story whatever it crossed: it failed as expected, and how', () => {
    run('reproducing.run.ts');
    const stories = JSON.parse(readFileSync(storyOf('reproducing.run.ts'), 'utf8')) as Array<{ test: string; state: string; reproduction?: boolean; failure?: { message: string; file: string | null; line: number }; cases?: unknown; hits: unknown[] }>;
    const [counts, eachRow, crossesNothing, inCases, passes] = stories;
    expect(stories.map((s) => [s.test, s.state, s.reproduction, s.hits.length])).toEqual([
      ['demo#cut: counts what is due', 'xfailed', true, 1],
      ['demo#cut: sees each row', 'xfailed', true, 2],
      ['demo#cut: fails before crossing anything', 'xfailed', true, 0],
      ['demo#cut: charges what is due', 'xfailed', true, 2],
      // The fix made it pass: `it.fails` fails it, and its story says no failure of its own.
      ['demo#cut: passes once fixed', 'fail', true, 0],
    ]);
    expect(counts.failure).toEqual({ message: expect.stringContaining('expected { due: 3 } to deeply equal { due: 2 }'), file: 'tests/reproducing.run.ts', line: 11 });
    expect((eachRow.hits as Array<{ planned: unknown; watch: unknown; expect: unknown }>).map(({ planned, watch, expect }) => ({ planned, watch, expect }))).toEqual([
      { planned: { feature: 'demo', slug: 'cut', change: 'evidence' }, watch: { row: 1, from: 1 }, expect: { from: 1 } },
      { planned: { feature: 'demo', slug: 'cut', change: 'evidence' }, watch: { row: 2, from: 1 }, expect: { from: 2 } },
    ]);
    expect(crossesNothing.failure).toEqual({ message: 'a stale count: 3', file: 'tests/reproducing.run.ts', line: 20 });
    // Each case with what it saw and should have, and each crossing under the case it was made in.
    expect(inCases.cases).toEqual([
      { name: 'a late basket', watch: { due: 3 }, expect: { due: 2 } },
      { name: 'a basket on time', watch: { due: 3 }, expect: { due: 3 } },
    ]);
    expect((inCases.hits as Array<{ case?: string }>).map((h) => h.case)).toEqual(['a late basket', 'a basket on time']);
    expect(inCases.failure).toEqual({ message: '1 of 2 cases went wrong\na late basket: due 3, should be 2', file: 'tests/reproducing.run.ts', line: 32 });
    expect(passes.failure).toBeUndefined();
    expect(passes.cases).toBeUndefined();
  }, 60_000);

  it('tells the hits of the body from those of the hooks around it, each phase with its own cap and its own crossing of a built call', () => {
    const printed = run('phases.run.ts');
    type Told = { test: string; state: string; narrative: unknown; capped: unknown; hits: Array<{ kind: string; phase: string; watch: { from: string } | null }> };
    const [body, retried] = JSON.parse(readFileSync(storyOf('phases.run.ts'), 'utf8')).filter((s: Told) => s.state === 'pass') as Told[];
    const count = (story: Told, kind: string) => story.hits.filter((h) => h.kind === kind).reduce<Record<string, number>>((n, h) => ({ ...n, [h.phase]: (n[h.phase] ?? 0) + 1 }), {});
    expect(body.narrative).toEqual({ title: 'A run crosses steps' });
    expect(count(body, 'step')).toEqual({ setup: MAX_HITS_PER_SITE, call: 2, teardown: 1 });
    expect(count(body, 'planned')).toEqual({ setup: 1, call: 1, teardown: 1 });
    expect(body.hits.every((h) => h.kind !== 'step' || h.watch?.from === h.phase)).toBe(true);
    expect(body.capped).toEqual([{ file: 'tests/phases.run.ts', line: 10, phase: 'setup', kept: MAX_HITS_PER_SITE, omitted: 2 }]);
    expect(retried.test).toBe('crosses it once a try');
    expect(count(retried, 'step')).toEqual({ setup: MAX_HITS_PER_SITE, call: 1, teardown: 1 });
    // A body it did not hear would be told as its hooks': the test fails rather than leave such a story.
    expect(printed).toContain('"runs a body the collector does not hear" ran without the collector hearing its body');
  }, 60_000);

  it('fails a reference case whose body did not first cross the declared steps in order, and holds no other test to it', () => {
    run('sequence.run.ts');
    const stories = JSON.parse(readFileSync(storyOf('sequence.run.ts'), 'utf8')) as Array<{ test: string; state: string; hits: Array<{ step?: string }> }>;
    expect(stories.map((s) => [s.test, s.state])).toEqual([
      ['crosses them in order, one again', 'pass'],
      ['is a variant, held to no order', 'pass'],
      ['crosses them reversed', 'fail'],
      ['crosses one of them', 'fail'],
      ['crosses the first in a hook alone', 'fail'],
      ['is no reference case', 'pass'],
    ]);
    expect(stories[0].hits.map((h) => h.step)).toEqual(['checkout:read', 'checkout:write', 'checkout:read']);
  }, 60_000);

  it('takes no hit of a call crossed while a watch or an expectation is computed, and goes on after one that threw', () => {
    run('reading.run.ts');
    const [{ hits }] = JSON.parse(readFileSync(storyOf('reading.run.ts'), 'utf8')) as Array<{ hits: Array<{ sentence: string; watch: unknown; expect?: unknown }> }>;
    expect(hits.map((h) => [h.sentence, h.watch, h.expect])).toEqual([
      ['The late ones are shown.', { late: [1] }, undefined],
      ['One cannot be read.', { error: 'no value' }, undefined],
      ['The day is compared.', { due: 1 }, { due: 2 }],
    ]);
  }, 60_000);

  it('keeps the outermost callers of a step many functions deep', () => {
    run('crossing.run.ts');
    const stories = JSON.parse(readFileSync(storyOf('crossing.run.ts'), 'utf8')) as Array<{ test: string; hits: Array<{ stack: Array<{ fn: string | null }> }> }>;
    const [{ stack }] = stories.find((s) => s.test === 'crosses a step deeper than the stack a run keeps by default')!.hits;
    expect(stack.map((f) => f.fn).slice(0, 21)).toEqual([...Array<string>(20).fill('descend'), 'outermost']);
  }, 60_000);

  it('marks a frame the source maps do not give, with where it ran, and leaves a mapped one unmarked', () => {
    run('crossing.run.ts');
    type Frame = { file: string; line: number; column: number; fn: string | null; mapped?: false };
    const stories = JSON.parse(readFileSync(storyOf('crossing.run.ts'), 'utf8')) as Array<{ test: string; hits: Array<{ kind: string; site: Frame; rawSite: { line: number; column: number }; stack: Frame[] }> }>;
    const { hits } = stories.find((s) => s.test === 'crosses calls the source maps do not give')!;
    const frame = (f: Frame) => [f.file, f.fn, f.mapped];
    expect(hits.map((h) => [h.kind, ...frame(h.site), h.stack.map(frame)])).toEqual(['step', 'planned'].map((kind) => [
      kind, 'tests/crossing.run.ts', 'countRows', false, [['tests/crossing.run.ts', 'tellRows', false], ['tests/crossing.run.ts', null, undefined]],
    ]));
    // An unmapped site holds where the running code was, which the renderer places by what its call says.
    expect(hits.map((h) => [h.site.line, h.site.column])).toEqual(hits.map((h) => [h.rawSite.line, h.rawSite.column]));
    expect(stories.flatMap((s) => (s.test === 'crosses calls the source maps do not give' ? [] : s.hits.map((h) => h.site.mapped)))).toEqual([undefined, undefined, undefined, undefined]);
  }, 60_000);

  it('writes, for a declared narrative, the functions its body entered from its first call to its last, a watch\'s left out, and those its calls stand in', () => {
    run('entered.run.ts');
    type Told = { test: string; entered?: unknown[]; hits: Array<{ site: { file: string; line: number; column: number; fn: string } }> };
    const [told, untold] = JSON.parse(readFileSync(storyOf('entered.run.ts'), 'utf8')) as Told[];
    expect(told.entered).toEqual([
      // Its loop and the ternary of its inline callback, one level in.
      { file: 'app/basket.ts', fn: 'charge', line: 15, complexity: 3, tells: true },
      { file: 'app/basket.ts', fn: 'discount', line: 8, complexity: 1 },
    ]);
    expect(untold.entered).toBeUndefined();
    // The marks move no frame.
    expect(told.hits.map(({ site }) => [site.file, site.line, site.column, site.fn])).toEqual([['app/basket.ts', 17, 3, 'charge'], ['app/basket.ts', 20, 3, 'charge']]);
  }, 60_000);

  it('writes a story of a test that crosses a call, and a run with the stories off leaves the file as it was', () => {
    run('crossing.run.ts');
    const written = JSON.parse(readFileSync(storyOf('crossing.run.ts'), 'utf8'));
    type Hit = { kind: string; sentence: string; watch: unknown };
    expect(written.map((s: { test: string; hits: Hit[] }) => [s.test, s.hits.map((h) => [h.kind, h.sentence, h.watch])])).toEqual([
      ['crosses one step', [['step', 'The run **crosses** a step.', { n: 1 }]]],
      ['crosses an arrival, then the step that needs it', [['arrival', 'The read answers.', { rows: 2 }], ['step', 'The rows are shown.', undefined]]],
      ['crosses calls the source maps do not give', [['step', 'The rows are counted.', { total: 0 }], ['planned', '', undefined]]],
      ['crosses a step deeper than the stack a run keeps by default', [['step', 'The bottom is reached.', undefined]]],
    ]);

    writeFileSync(storyOf('crossing.run.ts'), '"as the last whole run left it"');
    run('crossing.run.ts', { [STORIES_SWITCH]: 'off' });
    expect(readFileSync(storyOf('crossing.run.ts'), 'utf8')).toBe('"as the last whole run left it"');

    rmSync(storyOf('crossing.run.ts'));
    run('crossing.run.ts', { [STORIES_SWITCH]: 'off' });
    expect(existsSync(storyOf('crossing.run.ts'))).toBe(false);
  }, 60_000);
});
