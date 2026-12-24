/**
 * The `narrate` collector — a setup file of the project's unit tests.
 *
 * Installs a collector for the lifetime of each test file, groups hits by the
 * test that produced them into one story per test, and when the file ends
 * writes its stories as one JSON array under the stories folder of the project's
 * cache (`comprehension_harness/config.ts` — a cache `comprehension_harness/render.ts` reads: `npm ci`
 * wipes it, a unit run rebuilds it). A test that passes through no narrated
 * code adds no story and pays one `getStore` per hook, but for a reproduction
 * (`reproduction` of `declare.ts`): its story is the bug's evidence, written
 * whatever it crossed, with how it failed. A file with no story writes no file.
 *
 * Call site: the hit's `Error` is asked for its structured V8 stack
 * (`Error.prepareStackTrace` returning the CallSite array), which gives the
 * function names; the same frames are then handed to the `prepareStackTrace`
 * vitest installed (vite's module-runner interceptor), which maps them through
 * the transform source maps to the TypeScript positions. The two are zipped
 * frame by frame. A frame the source maps do not give is written with the
 * position it ran at and `mapped: false` (`frames`); the renderer places such
 * a site by what its call says (`SourceIndex.realign`).
 *
 * Depth: V8 keeps ten frames of a stack unless told otherwise, the calls' own and the libraries' among them, so a
 * step six functions deep lost its outermost callers. The limit is raised to `STACK_DEPTH` while the collector is
 * installed, and not at the hit: the call has made its `Error` before the collector hears of it.
 *
 * Nesting: `AsyncLocalStorage`. A hit whose store was set in a different
 * synchronous execution (another `executionAsyncId`) is NESTED under the hit
 * that set it, and leaves the store alone; a hit with no store, or one set in
 * its own synchronous execution, is TOP-LEVEL and sets the store for whatever
 * its execution spawns. Stores from an earlier test are ignored.
 *
 * Identity: a hit carries no id. It is its call site (`site.file`, `site.line`);
 * the renderer derives `<file>#<function>#<ordinal>` from the source.
 *
 * Watch: the thunk is called here, once per hit; a throw is recorded as
 * `{ error: message }` and never fails the test. A call it crosses is no hit: the
 * collector made it, and the app does not.
 *
 * Phase: a hit says whether the test's body made it (`call`) or a hook around it (`setup`, `teardown`): a
 * narrative is told from the body alone. No hook of vitest runs between the last `beforeEach` and the body, so
 * the collector stands where vitest calls the body: `runTask`, which vitest's runner leaves to be given. What a
 * fixture of `test.extend` does is part of the body vitest runs.
 * Times, the cap and a `built` call's one crossing start afresh with each phase. Where the narrative declares
 * its steps, its reference case fails unless its body first crossed them in that order.
 *
 * A run started for a person writes no story and deletes none: with `COMPREHENSION_STORIES=off` in its
 * environment, as the editor extension starts a debug run of one test, the calls are collected as ever and
 * the story files are left as the last whole run wrote them — a debug run would leave its file's stories
 * with that one test.
 *
 * Entered: where the run marks the app's files (`entered.ts`), the story of a declared narrative also holds the
 * functions its body entered between its first call and its last, with those its calls stand in. What a watch
 * enters is left out, as its calls are.
 *
 * Cost: a hit is a source-mapped stack, a watch value and its JSON. A test
 * that loops over a narrated site pays that per pass — an exhaustive case
 * once crossed one site 9,702 times, wrote a 14.8 MB story and timed out
 * under a loaded run. So a site keeps its first
 * `MAX_HITS_PER_SITE` (`story.ts`) hits of a phase in full and only counts the rest
 * (`Story.capped`), decided on the raw V8 position, before anything is mapped.
 * No declared narrative comes near the cap; the renderer's `--check` fails if
 * one ever does, since its stop counts would be short.
 */
import { AsyncLocalStorage, executionAsyncId } from 'node:async_hooks';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join, relative } from 'node:path';
import { TestRunner, afterAll, afterEach, beforeAll, beforeEach, type RunnerTestCase, type RunnerTestSuite } from 'vitest';
import { casesOfTheRun, declaredNarratives, forgetCases } from './declare';
// The types of the calls are the reference's, which the project's copy is word for word (`narrate.ts`).
import type { NarrateCollector, NarrateHit, PlannedSite } from './narrate';
import { callsPath, projectOfConfig } from './project';
import { ENTERED_GLOBAL, MAX_HITS_PER_SITE, STORIES_DIR_SWITCH, STORIES_SWITCH, failureOf } from './story';
import type { CappedSite, EnteredFunction, TestPhase, Story as StoryContract, StoryFrame as StoryFrameContract, StoryHit as StoryHitContract } from '../stack';
import { layout, STORIES_DIR, storyFile } from '../config';
// `event`, `arrival` and `planned` go through the same collector: one hit each,
// tagged by kind; `canonical` too, as a flag on the story rather than a hit.

const ROOT = process.cwd();

/** The project's calls, by their file: the first frame outside it is a call's site. */
const CALLS = callsPath(projectOfConfig());
/** The instance of that module the code under test imports: the test runner gives one a file, whatever the
 *  spelling of the import that reached it, so the collector installed here hears every call of the run. */
const { installNarrateCollector } = (await import(/* @vite-ignore */ CALLS)) as { installNarrateCollector(next: NarrateCollector | null): void };

interface CallSite {
  getFileName(): string | null;
  getLineNumber(): number | null;
  getColumnNumber(): number | null;
  getFunctionName(): string | null;
  getTypeName(): string | null;
  getMethodName(): string | null;
  isAsync(): boolean;
}

/** A frame as this collector writes it: the contract's (`comprehension_harness/stack.ts`), plus what V8 and the source maps say. */
export interface StoryFrame extends StoryFrameContract {
  /** The name the source-mapped frame prints (the `names` entry when there is one). */
  mappedFn: string | null;
  async: boolean;
}

/** A hit as this collector writes it: the contract's, plus what serves the diagnosis of a run. */
export interface StoryHit extends StoryHitContract {
  n: number;
  /** Only on a `planned` hit: the feature, the step's slug and whether the site changes, goes or shows a bug. */
  planned?: PlannedSite;
  site: StoryFrame;
  /** The enclosing frames above it, for the renderer's "inside …" and for diagnosis. */
  stack: StoryFrame[];
  /** The site (`file:line`) this hit is nested under, by the async-context rule above. */
  enclosing: string | null;
  /** For the findings: the raw (unmapped) position vite's transform ran at. */
  rawSite: { file: string; line: number; column: number };
}

export interface Story extends StoryContract {
  hits: StoryHit[];
}

export type { CappedSite };

const writesStories = (process.env[STORIES_SWITCH] ?? '').toLowerCase() !== 'off';

const storiesDir = process.env[STORIES_DIR_SWITCH] || STORIES_DIR;
const storyOf = (testFile: string) => join(storiesDir, basename(storyFile(testFile)));

interface Store {
  testSerial: number;
  siteKey: string;
  asyncId: number;
}

const als = new AsyncLocalStorage<Store>();
let testSerial = 0;
let order = 0;
let hits: StoryHit[] = [];
/** The stories of the test file being run, in test order; written once, when the file ends. */
let stories: Story[] = [];
/** Per test, by phase and raw V8 position of the call site: what `collect` has seen of each site. */
let tallies = new Map<string, CappedSite & { siteKey: string }>();
let phase: TestPhase = 'setup';
let startedAt = 0;
let markedCanonical = false;

/** A function of a marked file (`entered.ts`), and the last test that entered it. */
type Marked = EnteredFunction & { endLine: number; enteredBy: number };
/** The functions of each marked file the run has loaded. */
const markedFiles = new Map<string, Marked[]>();
/** The functions the test's body has entered since its first call; `told` of them by its last. */
let entered: Marked[] = [];
let told = 0;
let telling = false;
/** The functions the test's calls stand in: the first call's was entered before it. */
let tellers = new Set<Marked>();

/** What a marked file calls as it loads, for what it calls as each of its functions starts. A file loaded twice, a
 *  mock's original for one, keeps one table. */
function mark(file: string, table: Array<[fn: string, line: number, endLine: number, complexity: number]>): (of: number) => void {
  const functions = markedFiles.get(file) ?? table.map(([fn, line, endLine, complexity]) => ({ file, fn, line, endLine, complexity, enteredBy: 0 }));
  markedFiles.set(file, functions);
  return (of) => {
    const fn = functions[of];
    if (!telling || reading || fn.enteredBy === testSerial) return;
    fn.enteredBy = testSerial;
    entered.push(fn);
  };
}
// Here and not in a hook: a test file loads the code it tests before any hook runs.
if (writesStories) (globalThis as Record<string, unknown>)[ENTERED_GLOBAL] = mark;

/** The function of a marked file a line is in, the innermost one. */
const holding = (file: string, line: number): Marked | undefined => (markedFiles.get(file) ?? [])
  .filter((f) => f.line <= line && line <= f.endLine)
  .reduce<Marked | undefined>((least, f) => (least && least.endLine - least.line < f.endLine - f.line ? least : f), undefined);

/** The story's `entered`; none where no file is marked. */
function enteredByTest(): EnteredFunction[] | undefined {
  if (markedFiles.size === 0) return undefined;
  return [...new Set([...tellers, ...entered.slice(0, told)])].filter((f) => f.complexity > 0)
    .map((f) => ({ file: f.file, fn: f.fn, line: f.line, complexity: f.complexity, ...(tellers.has(f) ? { tells: true as const } : {}) }));
}

/** `Error.stack` resolved with `prepareStackTrace` swapped for `prepare`, then restored. */
function withPrepare<T>(error: Error, prepare: (e: Error, s: CallSite[]) => T): T {
  const installed = Error.prepareStackTrace;
  Error.prepareStackTrace = prepare as unknown as typeof Error.prepareStackTrace;
  try {
    return error.stack as unknown as T;
  } finally {
    Error.prepareStackTrace = installed;
  }
}

const MAPPED_LINE = /^\s*at (?:(async) )?(?:(.*?) \()?(.+?):(\d+):(\d+)\)?\s*$/;

/** A frame of the calls' own module: the call site is the first frame outside it. */
const inCallsFile = (file: string | null): boolean => file !== null && file.endsWith(CALLS);

/** The structured V8 stack, unmapped — cheap, and the first read: `stack` is computed once per error. */
const rawFrames = (error: Error): CallSite[] => withPrepare(error, (_e, s) => s);

/** How far right a probe frame is moved: no line of a transformed module is that long, so a source map never
 *  answers a column that far out, and only an echo of the probe's own position comes back with one. */
const PROBE_SHIFT = 1_000_000;

/** The frame `cs` moved `PROBE_SHIFT` columns right, in the form vite's interceptor reads a frame in: every
 *  method of the V8 frame, on the prototype, where the interceptor copies them from. */
function probeOf(cs: CallSite): CallSite {
  const methods: Record<string, unknown> = {};
  for (const name of Object.getOwnPropertyNames(Object.getPrototypeOf(cs))) {
    const own = (cs as unknown as Record<string, unknown>)[name];
    if (name !== 'constructor' && typeof own === 'function') methods[name] = (...args: unknown[]) => own.apply(cs, args);
  }
  methods.getColumnNumber = () => (cs.getColumnNumber() ?? 0) + PROBE_SHIFT;
  return Object.create(methods) as CallSite;
}

/**
 * Each frame of `raw` as the source holds it, or marked `mapped: false` with the position it ran at.
 *
 * vite's interceptor remaps each frame through the transform source maps and formats the result. A frame it has
 * no map for, it formats with the position it ran at, as if mapped: a module mocked through `importOriginal`
 * runs under the mock's module node, which holds no map. Nor can its answer be told from the position it ran at,
 * which a mapped frame may share by chance. So each frame is mapped a second time, as a probe moved
 * `PROBE_SHIFT` columns right: a map answers it with a column of the source, and only an echo keeps the shift.
 * The probes go first, in the same call: the interceptor names a frame after the frame below it, so the frames
 * that are read are named as they would be alone. Without an interceptor (plain node), no frame is mapped.
 */
function frames(error: Error, raw: CallSite[]): StoryFrame[] {
  const installed = Error.prepareStackTrace;
  const formatted = installed ? installed(error, [...raw.map(probeOf), ...raw] as unknown as NodeJS.CallSite[]) : null;
  const lines = typeof formatted === 'string' ? formatted.split('\n').slice(1) : [];
  const parsed = (i: number) => (lines[i] ? MAPPED_LINE.exec(lines[i]) : null);
  return raw.map((cs, i) => {
    const probe = parsed(i);
    const m = parsed(raw.length + i);
    const mapped = m !== null && probe !== null && Number(probe[5]) < PROBE_SHIFT;
    const file = mapped ? m[3] : cs.getFileName() ?? '';
    return {
      file: file.startsWith(ROOT) ? relative(ROOT, file) : file,
      line: mapped ? Number(m[4]) : cs.getLineNumber() ?? 0,
      column: mapped ? Number(m[5]) : cs.getColumnNumber() ?? 0,
      ...(mapped ? {} : { mapped: false as const }),
      fn: cs.getFunctionName(),
      mappedFn: m ? m[2] ?? null : null,
      async: cs.isAsync(),
    };
  });
}

/** JSON-safe watch values: Map → object, Set → array, Date → ISO, depth-capped. */
function plain(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) return value ?? null;
  if (depth > 5) return '…';
  if (value instanceof Date) return value.toISOString();
  if (value instanceof Map) return Object.fromEntries([...value].map(([k, v]) => [String(k), plain(v, depth + 1)]));
  if (value instanceof Set) return [...value].map((v) => plain(v, depth + 1));
  if (Array.isArray(value)) return value.map((v) => plain(v, depth + 1));
  if (typeof value === 'function') return `[function ${value.name}]`;
  if (typeof value === 'object') {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, plain(v, depth + 1)]));
  }
  return value;
}

/** Whether a watch, or what a place expects, is being computed. */
let reading = false;

/** A watch's value, or what a place expects: a thunk is called, anything else is the value. A throw is recorded,
 *  and never fails the test. */
function read(said: unknown): unknown {
  if (said === undefined) return undefined;
  reading = true;
  try {
    return plain(typeof said === 'function' ? (said as () => unknown)() : said);
  } catch (err) {
    return { error: err instanceof Error ? err.message : String(err) };
  } finally {
    reading = false;
  }
}

/**
 * The async-context rule of the header, for a hit at `siteKey`: the site it is nested under, or null
 * when it is top-level — in which case it becomes the context of what its execution spawns. A hit
 * past the cap still takes its place here, so the hits kept after it nest as they would have.
 */
function nest(siteKey: string): string | null {
  const store = als.getStore();
  const here = executionAsyncId();
  const inherited = store && store.testSerial === testSerial ? store : undefined;
  if (inherited && inherited.asyncId !== here) return inherited.siteKey;
  als.enterWith({ testSerial, siteKey, asyncId: here });
  return null;
}

function collect(hit: NarrateHit): void {
  if (reading) return;
  if (hit.kind === 'canonical') {
    markedCanonical = true;
    return;
  }
  const tells = phase === 'call' && hit.kind !== 'planned' && hit.kind !== 'section';
  if (tells) {
    telling = true;
    told = entered.length;
  }
  const rawAll = rawFrames(hit.error);
  // Raw and mapped frames are the same frames, so the call site has one index in both.
  const found = rawAll.findIndex((cs) => !inCallsFile(cs.getFileName()));
  const siteIndex = found === -1 ? 0 : found;
  const raw = rawAll[siteIndex] as CallSite | undefined;
  const rawKey = `${phase}:${raw?.getFileName()}:${raw?.getLineNumber()}:${raw?.getColumnNumber()}`;

  const seen = tallies.get(rawKey);
  // A `built` call stands for a place of a plan: its first crossing tells where the place lands, and the
  // others tell nothing more. A place on a path a test loops over is no loop over a narrated site.
  if (seen && hit.planned?.change === 'built') return;
  if (seen && seen.kept >= MAX_HITS_PER_SITE) {
    seen.omitted += 1;
    nest(seen.siteKey);
    return;
  }

  const all = frames(hit.error, rawAll);
  const site = all[siteIndex];
  const siteKey = `${site.file}:${site.line}`;
  if (seen) seen.kept += 1;
  else tallies.set(rawKey, { file: site.file, line: site.line, phase, kept: 1, omitted: 0, siteKey });
  const enclosing = nest(siteKey);
  const teller = tells && site.mapped !== false ? holding(site.file, site.line) : undefined;
  if (teller) tellers.add(teller);

  const watch = read(hit.watch);
  const inCase = casesOfTheRun().current;

  hits.push({
    n: hits.length + 1,
    kind: hit.kind,
    phase,
    sentence: hit.sentence,
    ...(hit.step !== undefined ? { step: hit.step } : {}),
    ...(hit.planned ? { planned: hit.planned } : {}),
    // What this crossing should have seen: said once for the place, or computed for the crossing.
    ...(hit.expect !== undefined ? { expect: read(hit.expect) } : {}),
    watch,
    ...(inCase !== null ? { case: inCase } : {}),
    site,
    stack: all.slice(siteIndex + 1).filter((f) => layout.isApp(f.file) || layout.isTest(f.file)),
    enclosing,
    atMs: Math.round((performance.now() - startedAt) * 10) / 10,
    rawSite: {
      file: raw?.getFileName() ?? '',
      line: raw?.getLineNumber() ?? 0,
      column: raw?.getColumnNumber() ?? 0,
    },
  });
}

/** How many frames a stack keeps while the collector is installed. */
const STACK_DEPTH = 50;
let depthBefore = Error.stackTraceLimit;

beforeAll(({}, suite) => {
  // A file's run rewrites its stories from nothing, and from its start: a test that no longer crosses
  // narrated code (a `planned` site removed, a narrate moved), or a run that dies before its end, would
  // otherwise leave the old stories on disk, and a stale story is read as if the run had written it.
  if (writesStories) rmSync(storyOf(relative(ROOT, suite.file.filepath)), { force: true });
  stories = [];
  depthBefore = Error.stackTraceLimit;
  Error.stackTraceLimit = Math.max(depthBefore, STACK_DEPTH);
  installNarrateCollector(collect);
});
afterAll(({}, suite) => {
  installNarrateCollector(null);
  Error.stackTraceLimit = depthBefore;
  if (stories.length === 0 || !writesStories) {
    stories = [];
    return;
  }
  mkdirSync(storiesDir, { recursive: true });
  writeFileSync(storyOf(relative(ROOT, suite.file.filepath)), JSON.stringify(stories, null, 2));
  stories = [];
});

function startPhase(next: TestPhase): void {
  phase = next;
  startedAt = performance.now();
}

/** The tests whose body `runTask` below was given. */
const bodied = new WeakSet<object>();

/**
 * Runs a test's body: its run is the `call` phase, and a reference case is held to the order its narrative declares.
 *
 * On the prototype of the runner every test of the file runs on, and not in a runner of the project's configuration
 * (`test.runner`): the collector stays the one line a project adds. Not by replacing the body either: vitest gives
 * the body (`getTestFn`) and no way to set it, `TestRunner.setTestFn` being the same reader by mistake (4.1 to 5.1).
 * `afterEach` fails a test that passed without coming through here.
 */
(TestRunner.prototype as { runTask?(task: RunnerTestCase): Promise<void> }).runTask = async (task) => {
  bodied.add(task);
  startPhase('call');
  try {
    await TestRunner.getTestFn(task)();
    holdSequence(task);
  } finally {
    startPhase('teardown');
  }
};

beforeEach(() => {
  testSerial += 1;
  order += 1;
  hits = [];
  tallies = new Map();
  markedCanonical = false;
  entered = [];
  told = 0;
  telling = false;
  tellers = new Set();
  forgetCases();
  startPhase('setup');
});

/** The declared narrative of a test: the nearest enclosing `describe` whose title was declared. */
function narrativeOf(task: RunnerTestCase) {
  for (let suite: RunnerTestSuite | undefined = task.suite; suite; suite = suite.suite) {
    const declared = declaredNarratives.get(suite.name);
    if (declared) return { ...declared, suite };
  }
  return null;
}

/** The first test of a suite in file order, whether the run takes it or not. */
function firstTest(suite: RunnerTestSuite): RunnerTestCase | null {
  for (const task of suite.tasks) {
    const first = task.type === 'suite' ? firstTest(task) : task;
    if (first) return first;
  }
  return null;
}

/** Fails a written reference case whose body did not first cross its narrative's steps in the declared order.
 *  A test expected to fail is left alone: its failure here would read as the one it expects. */
function holdSequence(task: RunnerTestCase): void {
  const told = narrativeOf(task);
  if (!told?.steps || task.fails || firstTest(told.suite) !== task) return;
  const steps = told.steps;
  const observed = [...new Set(hits.flatMap((h) => (h.phase === 'call' && h.step !== undefined && steps.includes(h.step) ? [h.step] : [])))];
  if (observed.join(' ') === steps.join(' ')) return;
  throw new Error(`Narrative reference sequence differs: expected ${steps.join(' → ')}, observed ${observed.join(' → ') || 'none of them'}`);
}

afterEach((ctx) => {
  if (ctx.task.result?.state === 'pass' && !bodied.has(ctx.task)) {
    throw new Error(`narrate collector: "${ctx.task.name}" ran without the collector hearing its body — vitest did not call the \`runTask\` set on its \`TestRunner\`, or a runner of the project's own replaces it`);
  }
  const reproduction = ctx.task.meta.reproduction;
  if (hits.length === 0 && !reproduction) return;
  const file = relative(ROOT, ctx.task.file.filepath);
  // A masked reproduction's failure is expected (`it.fails`), and one that passes fails the run. The state is
  // said from what the test itself did: `afterEach` runs before vitest turns one into the other.
  const state = ctx.task.result?.state;
  const story: Story = {
    file,
    test: ctx.task.name,
    narrative: narrativeOf(ctx.task as RunnerTestCase)?.declaration ?? null,
    canonical: markedCanonical,
    order,
    state: reproduction && ctx.task.fails ? (reproduction.failure ? 'xfailed' : 'fail') : state,
    durationMs: ctx.task.result?.duration ?? null,
    hits,
  };
  if (reproduction) story.reproduction = true;
  if (reproduction?.failure) story.failure = failureOf(reproduction.failure);
  const { cases } = casesOfTheRun();
  if (reproduction && cases.length > 0) story.cases = cases.map(({ name, watch, expect }) => ({ name, watch: plain(watch), expect: plain(expect) }));
  const capped = [...tallies.values()].filter((t) => t.omitted > 0).map(({ siteKey: _, ...site }) => site);
  if (capped.length > 0) story.capped = capped;
  const ran = story.narrative ? enteredByTest() : undefined;
  if (ran) story.entered = ran;
  stories.push(story);
  hits = [];
});
