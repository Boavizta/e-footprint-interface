/**
 * `journey` and `screen` — a design journey declared in the Playwright test
 * that walks it, as a narrative is declared in the vitest file that produces its story
 * (`comprehension_harness/typescript/declare.ts`). For an app its bundler's dev
 * server serves a module a URL, each with its source map inlined, as Vite's does.
 *
 *   journey('Study a message', { who, wants, now }, () => {
 *     test('…', async ({ page }) => {          // the first case is the canonical run
 *       …
 *       await screen(page, 'review-band', { why: '…' });
 *     });
 *   });
 *
 * `journey` wraps `test.describe`. It pins what a capture must not vary with
 * (the project's viewport, `stack.viewport` of `comprehension.config.json`;
 * UTC, en-US, reduced motion, a fixed clock) and runs the cases in declaration
 * order in one worker. Around each case it installs the page's recorder
 * (`journey-page.ts`) and, after it, writes one JSON under
 * `<docs>/design/journeys-generated/<journey>/cases/` (gitignored): the ordered
 * screens and, before each, what led to it — the user's actions, the
 * `event`s they fired and the `narrate` steps the app crossed, read from the
 * browser. `comprehension_harness/journey-render.ts` draws the page from those files.
 *
 * `screen(page, id, { why })` marks a screen at the moment it is reached. The
 * id is the literal: `<journey>#<id>` is the screen's address. It captures the
 * DOM as HTML (`captures/<case>/<nn>-<id>.html`, the stylesheet shared under
 * `css/`), lists the screen's controls with the role and name the
 * accessibility tree gives each, and closes the segment of actions and stories
 * that led here. Reaching an id a second time in one case is a RETURN: the
 * capture is compared with the first and only kept when it differs. So a state
 * of a screen worth seeing has an id of its own: the card after a save is
 * `review-rule-saved`, not a second `review-rule`.
 *
 * `seeded(page)` ends the fixture part of a case: what the page recorded while
 * the test was seeding IndexedDB is not part of the journey.
 *
 * `serverStep(page, step, server)` answers a step the server takes in the
 * journey: the run is browser-only, so the app believes it is online and this
 * is what it reaches. `step` is a declaration of `server-steps.ts` — its
 * name, the sentence that says what the server does, the method and URL shape,
 * how it answers from `server` (a small mutable state, so a save and the read
 * after it agree) and `truth`, the server test that pins what the real
 * server does. The narrative test of the same flow answers the same
 * declarations (`server-fetch.ts`), so both tiers name one step
 * one way. Each call answered is recorded on the cause that led to it — what
 * was sent, what was answered — and the page draws it as a boundary row
 * linking `truth`. `serverCalls(page, name)` gives a case the calls a step
 * answered so far, to assert on.
 *
 * A call no step answers fails the case. Every request the page sends to
 * another origin than the app's is a named step: one that reaches no step
 * goes on to the routes the case installed before the journey's own, which
 * answer or refuse it, and the next `screen` — or the end of the case —
 * throws, listing each method and URL once. A case with no connection has no
 * server to name: what the app sends anyway is refused by the routes the
 * project's own helper installs above this rule, and is not counted.
 *
 * A case that answers server steps waits for the server. An online page may
 * call the server in a chain when it loads, and what it shows depends on the
 * answers, so `screen`, `seeded` and the end of the case first wait until the
 * document has sent a call and then none for 300 ms. Without it a screen is
 * taken mid-chain, and the calls of the page the seed was planted on are told
 * as the journey's.
 *
 * `pauseClock(page)` stops the page's timers; from there `elapse(page, ms,
 * why)` is the only way its time passes, and it is a cause of the journey: a
 * debounce running out leads to a save as a tap leads to a sheet. A screen
 * whose look depends on a timer (a line that leaves after 2 s) is only the
 * same from run to run on a paused clock. A capture needs two frames of the
 * page, so a screen taken on a paused clock costs it `2 × FRAME_MS` of its time.
 *
 * `todo(feature, screenId, title)`, beside the cases, declares a case a feature
 * will add at a screen: one criterion of that feature's spec, as a title with
 * no body. Playwright lists it as a fixme; the feature's spec page lists it
 * under the screen (`comprehension_harness/journey-render.ts`).
 *
 * `plannedScreen(feature, screenId, { from, by, what, mockup })`, beside the cases,
 * declares a screen a feature will add: no case reaches it yet, so there is no
 * capture to hold its mockup against. It is drawn after the screen it is reached
 * `from`, a captured one or another planned one, with what the user does there
 * (`by`). A screen that exists and changes is `planned` on its own `screen(…)`.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { test, type Page, type Route, type TestInfo } from '@playwright/test';
import { TraceMap, originalPositionFor } from '@jridgewell/trace-mapping';
import {
  CONTROL_SELECTOR, capturePage, clearControlStamps, installRecorder, listControls, settlePage, twoFrames,
  type ControlDescriptor, type PageEntry,
} from './journey-page';
import { projectOfConfig } from './project';
import {
  addStep, answerRequest, bindStep, unansweredLines, type BoundStep, type ServerCall, type ServerStep,
} from './server-steps';
import { CONFIG_FILE, JOURNEYS } from '../config';
import type { Cause, Control, JourneyCase, NewScreen, PlannedCase, ScreenRecord, StorySite } from '../stack';

// What a run writes is the shape the journey pages read: the tools' own types (`comprehension_harness/stack.ts`).
export type { Cause, Control, JourneyCase, NewScreen, PlannedCase, ScreenRecord, ServerCall, StorySite };

const ROOT = process.cwd();
export const JOURNEYS_OUT = join(ROOT, JOURNEYS);

const project = projectOfConfig();
/** The calls' file as the dev server serves it: the path of its URL. */
const CALLS_URL = `/${project.calls}`;

/** The one size the project's journeys are captured at. */
function viewport(): { width: number; height: number } {
  if (!project.viewport) throw new Error(`journey: ${CONFIG_FILE} — "stack.viewport" is missing: { "width": …, "height": … }, the one size this project's journeys are captured at`);
  return project.viewport;
}

export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70);

export interface JourneyIntent {
  /** Who walks it. */
  who: string;
  /** What they want from it. */
  wants: string;
  /** The instant every case runs at (ISO). A capture shows dates; they must not move. */
  now: string;
}

export interface ScreenOptions {
  /** Why the screen is the way it is — the one kind of prose with no better source. */
  why: string;
  /** A planned change of this screen: the feature and its mockup fragment (repo-relative), which carries the screen's address. */
  planned?: ScreenRecord['planned'];
}


type LogEntry = PageEntry | { kind: 'nav'; url: string } | { kind: 'server'; call: ServerCall } | { kind: 'time'; ms: number; why: string; url: string };

/** A frame of the page's faked clock, in its milliseconds. */
const FRAME_MS = 16;

interface Run {
  journey: JourneyCase['journey'];
  dir: string;
  caseSlug: string;
  baseURL: string;
  log: LogEntry[];
  screens: ScreenRecord[];
  html: string[];
  narrate: string;
  /** The case paused the page's clock (`pauseClock`): its timers and its frames wait for `elapse`. */
  clockPaused: boolean;
  /** The server steps the case answers (`serverStep`), each with its state. */
  steps: BoundStep[];
  /** The page's route that answers them is installed. */
  stepsRouted: boolean;
  /** Every call a step answered in this case, seeding included (`serverCalls`). */
  answered: ServerCall[];
  /** Calls the page sent that no step answered, as `METHOD path?query`. */
  unanswered: string[];
  /** Calls a step could not answer: its stand-in threw. */
  broken: string[];
  /**
   * The page's requests to another origin, as the journey's routes see them: how many are being answered, when one
   * last arrived or was answered (this process's clock), and how many the document now loaded has sent.
   */
  calls: { inFlight: number; lastAt: number; sinceLoad: number };
}

const runs = new WeakMap<Page, Run>();
const maps = new Map<string, Promise<TraceMap | null>>();

function runOf(page: Page): Run {
  const run = runs.get(page);
  if (!run) throw new Error('journey: screen()/seeded() called outside a journey(…) case');
  return run;
}

/** The source map Vite inlined in a dev module, by the URL the browser loaded it from. */
function mapOf(url: string): Promise<TraceMap | null> {
  let found = maps.get(url);
  if (!found) {
    found = (async () => {
      const source = await (await fetch(url)).text();
      const m = /\/\/# sourceMappingURL=data:application\/json;(?:charset=[^;]+;)?base64,([A-Za-z0-9+/=]+)\s*$/.exec(source);
      return m ? new TraceMap(Buffer.from(m[1], 'base64').toString('utf8')) : null;
    })().catch(() => null);
    maps.set(url, found);
  }
  return found;
}

const FRAME = /^\s*at (?:(.+?) \()?(https?:\/\/[^\s)]+?):(\d+):(\d+)\)?\s*$/;

/** The call site of a browser hit, in TypeScript coordinates: the first frame outside the calls' file, through Vite's source map. */
async function siteOf(stack: string): Promise<StorySite> {
  for (const line of stack.split('\n')) {
    const m = FRAME.exec(line);
    if (!m) continue;
    const url = new URL(m[2]);
    if (url.pathname === CALLS_URL) continue;
    const map = await mapOf(m[2]);
    const mapped = map ? originalPositionFor(map, { line: Number(m[3]), column: Number(m[4]) - 1 }) : null;
    return {
      file: url.pathname.replace(/^\//, ''),
      line: mapped?.line ?? Number(m[3]),
      fn: m[1]?.replace(/^(?:async |new )/, '') ?? null,
    };
  }
  return { file: '?', line: 0, fn: null };
}

/** The recorded entries since the last drain, as causes: the opening, then one per action. */
async function drain(page: Page, run: Run): Promise<Cause[]> {
  await page.evaluate(() => (window as unknown as { __jt?: { flush: () => void } }).__jt?.flush());
  await page.evaluate(() => 0);
  const entries = run.log.splice(0);
  const causes: Cause[] = [];
  const stepIndex = new Map<string, Cause['steps'][number]>();
  const open = (url: string): Cause => {
    const cause: Cause = { kind: 'open', url, events: [], steps: [], navigations: [], server: [] };
    causes.push(cause);
    stepIndex.clear();
    return cause;
  };
  let current: Cause | null = null;
  for (const entry of entries) {
    if (entry.kind === 'nav') {
      const path = entry.url.replace(run.baseURL, '');
      if (current === null) current = open(path);
      else current.navigations.push(path);
    } else if (entry.kind === 'action') {
      current = {
        kind: 'action', url: entry.url, type: entry.type, key: entry.key,
        // An index is only meaningful against the screen it was stamped at: the latest one.
        control: entry.control,
        on: { tag: entry.tag, text: entry.text, title: entry.title, ariaLabel: entry.ariaLabel },
        events: [], steps: [], navigations: [], server: [],
      };
      causes.push(current);
      stepIndex.clear();
    } else if (entry.kind === 'time') {
      current = { kind: 'time', url: entry.url, elapsed: { ms: entry.ms, why: entry.why }, events: [], steps: [], navigations: [], server: [] };
      causes.push(current);
      stepIndex.clear();
    } else if (entry.kind === 'server') {
      if (current === null) current = open(new URL(page.url()).pathname + new URL(page.url()).search);
      current.server.push(entry.call);
    } else {
      if (current === null) current = open(new URL(page.url()).pathname + new URL(page.url()).search);
      const site = await siteOf(entry.stack);
      if (entry.hitKind === 'event') {
        current.events.push({ sentence: entry.sentence, site, watch: entry.watch });
      } else {
        const key = `${site.file}:${site.line}`;
        const seen = stepIndex.get(key);
        if (seen) seen.count += 1;
        else {
          const step = { sentence: entry.sentence, site, count: 1 };
          stepIndex.set(key, step);
          current.steps.push(step);
        }
      }
    }
  }
  return causes;
}

const STATE_ATTRS = / data-capture-(?:focus|scroll="[^"]*")/g;
const withoutState = (html: string) => html.replace(STATE_ATTRS, '');
/** Where the focus sits (`focus`) or what is scrolled (`scroll`), as a comparable string. */
function stateOf(html: string, what: 'focus' | 'scroll'): string {
  const lines = html.split('\n');
  return lines.flatMap((line, i) => (what === 'focus'
    ? (line.includes(' data-capture-focus') ? [`${i}`] : [])
    : (/ data-capture-scroll="([^"]*)"/.exec(line)?.slice(1).map((v) => `${i}:${v}`) ?? []))).join(' ');
}

const ARIA_ENTRY = /^([a-z]+)(?: "((?:[^"\\]|\\.)*)")?/;

/**
 * The first entry of an aria snapshot, as written before YAML quoted it. The snapshot is YAML, and an
 * entry holding `: ` is a quoted scalar — `- 'button "Increase: the count"'` — so a pattern anchored
 * on `- button` read every control named with a colon as no control at all.
 */
function firstAriaEntry(snapshot: string): string | null {
  const line = snapshot.trim().split('\n')[0] ?? '';
  if (!line.startsWith('- ')) return null;
  const entry = line.slice(2);
  if (entry.startsWith("'")) {
    const m = /^'((?:[^']|'')*)'/.exec(entry);
    return m ? m[1].replace(/''/g, "'") : entry;
  }
  if (entry.startsWith('"')) {
    const m = /^"((?:[^"\\]|\\.)*)"/.exec(entry);
    return m ? (JSON.parse(`"${m[1]}"`) as string) : entry;
  }
  return entry;
}

async function controlsOf(page: Page): Promise<Control[]> {
  const listed = await page.evaluate(listControls, CONTROL_SELECTOR);
  const controls: Control[] = [];
  for (const c of listed) {
    let role: string | null = null;
    let name: string | null = null;
    if (!c.pointerOnly) {
      const snapshot = await page.locator(`[data-jt-c="${c.i}"]`).ariaSnapshot({ timeout: 2_000 }).catch(() => '');
      const entry = firstAriaEntry(snapshot);
      const m = entry === null ? null : ARIA_ENTRY.exec(entry);
      // An empty snapshot is an element the tree does not hold. One that is there and cannot be read is a parser gap.
      if (snapshot.trim() !== '' && !m) throw new Error(`journey: cannot read the role of control ${c.i} (<${c.tag}> "${c.text}") from its aria snapshot: ${snapshot.trim().split('\n')[0]}`);
      if (m) { role = m[1]; name = m[2] !== undefined ? m[2].replace(/\\(.)/g, '$1') : null; }
    }
    controls.push({ ...c, role, name });
  }
  await page.evaluate(clearControlStamps);
  return controls;
}

/** The line of the test file a function of this module was called from; read before its first `await`. */
function callerLine(): number {
  return Number(/:(\d+):\d+\)?$/.exec(new Error().stack?.split('\n')[3] ?? '')?.[1] ?? 0);
}

/** Marks a screen of the journey at the moment the case reaches it. Await what makes it "reached" first. */
export async function screen(page: Page, id: string, options: ScreenOptions): Promise<void> {
  const line = callerLine();
  const run = runOf(page);
  if (!/^[a-z][a-z0-9-]*$/.test(id)) throw new Error(`journey: screen id "${id}" must be kebab-case — it is an address`);

  // A case that answers server steps is online: its screen is the page once the server has said all it had to say.
  if (run.steps.length > 0) await serverQuiet(run, `before screen "${id}"`);
  const before = await drain(page, run);
  failOnUnnamedCalls(run, `before screen "${id}"`);
  const narrate = await page.evaluate(() => (window as unknown as { __jt?: { narrate: string } }).__jt?.narrate ?? 'absent');
  if (narrate !== 'installed') throw new Error(`journey: the narrate collector is "${narrate}" at screen "${id}" — stories of this page load may be incomplete`);
  run.narrate = narrate;

  const controls = await controlsOf(page);
  const address = `${run.journey.slug}#${id}`;
  const runningAnimations = await page.evaluate(settlePage);
  // The page's frames are on its clock: paused, they come only when the clock is run.
  if (run.clockPaused) await page.clock.runFor(2 * FRAME_MS);
  else await page.evaluate(twoFrames);
  const captured = await page.evaluate(capturePage, { address, title: `${run.journey.name} · ${id}`, runningAnimations });

  const cssHash = createHash('sha256').update(captured.css).digest('hex').slice(0, 12);
  const cssFile = join('css', `app-${cssHash}.css`);
  if (!existsSync(join(run.dir, cssFile))) {
    mkdirSync(join(run.dir, 'css'), { recursive: true });
    writeFileSync(join(run.dir, cssFile), captured.css);
  }
  const n = run.screens.length;
  const file = join('captures', run.caseSlug, `${String(n + 1).padStart(2, '0')}-${id}.html`);
  const html = captured.html.replace('__JOURNEY_CSS__', relative(dirname(file), cssFile));

  // A return is judged on the DOM. Where the focus sits and how far a box is scrolled are state the capture
  // writes down as attributes; they are compared apart, so "the same screen, scrolled" does not read as another screen.
  const firstVisit = run.screens.findIndex((s) => s.id === id);
  const identical = firstVisit >= 0 ? withoutState(run.html[firstVisit]) === withoutState(html) : null;
  const moved = firstVisit >= 0
    ? { focus: stateOf(run.html[firstVisit], 'focus') !== stateOf(html, 'focus'), scroll: stateOf(run.html[firstVisit], 'scroll') !== stateOf(html, 'scroll') }
    : null;
  if (identical !== true) {
    mkdirSync(dirname(join(run.dir, file)), { recursive: true });
    writeFileSync(join(run.dir, file), html);
  }
  run.html.push(html);
  run.screens.push({
    id,
    why: options.why,
    line,
    url: captured.url,
    ...(options.planned ? { planned: options.planned } : {}),
    capture: identical === true ? null : file,
    css: cssFile,
    sha: createHash('sha256').update(html).digest('hex').slice(0, 16),
    bytes: Buffer.byteLength(html),
    counts: captured.counts,
    returnsTo: firstVisit >= 0 ? firstVisit : null,
    identicalToFirstVisit: identical,
    movedSinceFirstVisit: moved,
    controls,
    before,
  });

  // Opt-in evidence for the capture's fidelity: the live screen and the capture opened standalone, as images.
  if (process.env.JOURNEY_SHOTS && identical !== true) {
    const shots = join(run.dir, 'shots', run.caseSlug);
    mkdirSync(shots, { recursive: true });
    const base = join(shots, `${String(n + 1).padStart(2, '0')}-${id}`);
    await page.screenshot({ path: `${base}.live.png`, animations: 'disabled', caret: 'hide' });
    const viewer = await page.context().newPage();
    await viewer.setViewportSize(viewport());
    await viewer.goto(`file://${join(run.dir, file)}`);
    await viewer.screenshot({ path: `${base}.capture-raw.png`, animations: 'disabled' });
    // Scroll offsets are attributes in a capture; nothing in it applies them (it carries no script).
    await viewer.evaluate(() => {
      for (const el of Array.from(document.querySelectorAll('[data-capture-scroll]'))) {
        const [top, left] = el.getAttribute('data-capture-scroll')!.split(',').map(Number);
        el.scrollTop = top; el.scrollLeft = left;
      }
    });
    await viewer.screenshot({ path: `${base}.capture.png`, animations: 'disabled' });
    await viewer.close();
  }
}

/**
 * One request of the page, at one of the journey's two routes. A request that is a step of the case is
 * answered by it and recorded. Any other goes on to the routes under this one; at the `floor`, the last
 * route of the page before the browser context's refusals, it is written down first: it reached no step.
 */
async function answerRoute(run: Run, route: Route, floor: boolean): Promise<void> {
  run.calls.inFlight += 1;
  run.calls.sinceLoad += 1;
  run.calls.lastAt = Date.now();
  try {
    await answerOrPass(run, route, floor);
  } finally {
    run.calls.inFlight -= 1;
    run.calls.lastAt = Date.now();
  }
}

async function answerOrPass(run: Run, route: Route, floor: boolean): Promise<void> {
  const request = route.request();
  const url = new URL(request.url());
  const line = `${request.method()} ${url.pathname}${url.search}`;
  let found: ReturnType<typeof answerRequest>;
  try {
    const sent: unknown = request.postData() ? request.postDataJSON() : null;
    found = answerRequest(run.steps, { method: request.method(), url, headers: request.headers(), sent });
  } catch (err) {
    run.broken.push(`${line} — ${err instanceof Error ? err.message : String(err)}`);
    return route.abort();
  }
  if (!found) {
    if (floor) run.unanswered.push(line);
    return route.fallback();
  }
  const { answer, call } = found;
  run.log.push({ kind: 'server', call });
  run.answered.push(call);
  const exposed = Object.keys(answer.headers ?? {});
  return route.fulfill({
    status: answer.status,
    headers: { ...answer.headers, ...(exposed.length > 0 ? { 'access-control-expose-headers': exposed.join(', ') } : {}) },
    ...(answer.body === undefined ? {} : { contentType: 'application/json', body: JSON.stringify(answer.body) }),
  });
}

/** How long the page must have sent nothing to the server for a screen to be taken, and how long it may take to get there. */
const QUIET_MS = 300;
const QUIET_BUDGET_MS = 10_000;

/**
 * Waits until the page has spoken to the server and stopped: the document now loaded has sent a call, none is
 * being answered and none arrived or was answered for `QUIET_MS`. What an online page shows depends on the
 * answers it has had, and a load may be a chain of calls a few milliseconds apart, so a screen taken at the first
 * quiet instant would be taken mid-chain, at another link from run to run. A document that has sent nothing yet
 * has not started, whatever the time since it loaded: a case that answers server steps is one whose page calls
 * the server when it loads. Measured on this process's clock: the page's may be paused.
 */
async function serverQuiet(run: Run, where: string): Promise<void> {
  const started = Date.now();
  for (;;) {
    const quietFor = Date.now() - run.calls.lastAt;
    if (run.calls.sinceLoad > 0 && run.calls.inFlight === 0 && quietFor >= QUIET_MS) return;
    if (Date.now() - started > QUIET_BUDGET_MS) {
      throw new Error(run.calls.sinceLoad === 0
        ? `journey "${run.journey.name}", case "${run.caseSlug}": the page sent the server nothing in ${QUIET_BUDGET_MS} ms, ${where} — a case that answers server steps is online, and an online page calls the server when it loads`
        : `journey "${run.journey.name}", case "${run.caseSlug}": the page was still calling the server ${QUIET_BUDGET_MS} ms on, ${where} (${run.calls.inFlight} call(s) being answered)`);
    }
    await new Promise((resolve) => setTimeout(resolve, run.calls.sinceLoad > 0 && run.calls.inFlight === 0 ? Math.max(QUIET_MS - quietFor, 1) : 20));
  }
}

/** Throws when the page made a call that is no named step of the case, each call once. */
function failOnUnnamedCalls(run: Run, where: string): void {
  if (run.unanswered.length === 0 && run.broken.length === 0) return;
  const parts: string[] = [];
  if (run.unanswered.length > 0) {
    parts.push(
      `the page made ${run.unanswered.length} call(s) no server step answers, ${where} — every call a page makes in a journey is a named step (serverStep):`,
      ...unansweredLines(run.unanswered),
    );
  }
  if (run.broken.length > 0) parts.push(`a server step could not answer, ${where}:`, ...unansweredLines(run.broken));
  // Said once: the end of the case does not repeat what a screen already threw.
  run.unanswered.length = 0;
  run.broken.length = 0;
  throw new Error(`journey "${run.journey.name}", case "${run.caseSlug}": ${parts.join('\n')}`);
}

/**
 * Answers a step the server takes in the journey: `step` is its declaration (`server-steps.ts`), `server`
 * the state it answers from. Every call answered is recorded on the cause that led to it.
 */
export async function serverStep<S>(page: Page, step: ServerStep<S>, server: S): Promise<void> {
  const run = runOf(page);
  addStep(run.steps, bindStep(step, server));
  if (run.stepsRouted) return;
  run.stepsRouted = true;
  // Registered now, so above whatever the case routed before it; the floor
  // installed with the journey sits under those and sees what none of them took.
  await page.route((url) => run.steps.some((s) => s.step.path === url.pathname), (route) => answerRoute(run, route, false));
}

/** The calls the named step answered so far in this case, in order, seeding included. */
export function serverCalls(page: Page, name: string): ServerCall[] {
  const run = runOf(page);
  if (!run.steps.some((s) => s.step.name === name)) throw new Error(`journey: serverCalls("${name}") — the case answers no step of that name`);
  return run.answered.filter((call) => call.name === name);
}

/** Stops the page's timers at the journey's instant. From here its time passes only through `elapse`. */
export async function pauseClock(page: Page): Promise<void> {
  const run = runOf(page);
  await page.clock.pauseAt(new Date(run.journey.now));
  run.clockPaused = true;
}

/** Lets `ms` of the page's time pass on a paused clock. `why` says what that wait is to the user; it is a cause of the journey. */
export async function elapse(page: Page, ms: number, why: string): Promise<void> {
  const run = runOf(page);
  if (!run.clockPaused) throw new Error('journey: elapse() needs pauseClock() first — on a running clock the time has already passed by itself');
  // What the page recorded so far belongs to the cause before this one.
  await page.evaluate(() => (window as unknown as { __jt?: { flush: () => void } }).__jt?.flush());
  await page.evaluate(() => 0);
  const url = new URL(page.url());
  run.log.push({ kind: 'time', ms, why, url: url.pathname + url.search });
  await page.clock.runFor(ms);
}

/** Ends the fixture part of a case: nothing recorded so far belongs to the journey. */
export async function seeded(page: Page): Promise<void> {
  const run = runOf(page);
  // The page the seed was planted on has calls of its own in flight; answered after this line, they would be told as the journey's.
  if (run.steps.length > 0) await serverQuiet(run, 'at seeded()');
  await page.evaluate(() => (window as unknown as { __jt?: { flush: () => void } }).__jt?.flush());
  await page.evaluate(() => 0);
  run.log.length = 0;
}

async function attach(page: Page, testInfo: TestInfo, journey: JourneyCase['journey'], dir: string): Promise<void> {
  const baseURL = testInfo.project.use.baseURL ?? '';
  const run: Run = {
    journey, dir, caseSlug: slug(testInfo.title), baseURL, log: [], screens: [], html: [], narrate: 'pending', clockPaused: false,
    steps: [], stepsRouted: false, answered: [], unanswered: [], broken: [], calls: { inFlight: 0, lastAt: 0, sinceLoad: 0 },
  };
  runs.set(page, run);
  // The floor of the rule "every call is a named step": the first route of the page, so the last one asked.
  const appOrigin = new URL(baseURL).origin;
  await page.route((url) => /^https?:$/.test(url.protocol) && url.origin !== appOrigin, (route) => answerRoute(run, route, true));
  await page.clock.setFixedTime(new Date(journey.now));
  await page.exposeBinding('__jtEmit', (_source, entries: PageEntry[]) => { run.log.push(...entries); });
  await page.addInitScript(installRecorder, { selector: CONTROL_SELECTOR, calls: CALLS_URL });
  page.on('framenavigated', (frame) => {
    if (frame === page.mainFrame()) run.log.push({ kind: 'nav', url: frame.url() });
  });
  // A new document: what the one before it sent says nothing of this one (`serverQuiet`).
  page.on('request', (request) => {
    if (request.isNavigationRequest() && request.frame() === page.mainFrame()) run.calls.sinceLoad = 0;
  });
}

async function detach(page: Page, testInfo: TestInfo): Promise<void> {
  const run = runOf(page);
  // A call sent after the last screen is a call of the case: it is waited for, so that it is judged. A case
  // that has already failed is not made to wait for a page that may never have loaded.
  if (run.steps.length > 0 && testInfo.status === 'passed') await serverQuiet(run, 'at the end of the case');
  const after = await drain(page, run).catch(() => []);
  const unnamed = run.unanswered.length > 0 || run.broken.length > 0;
  const record: JourneyCase = {
    journey: run.journey,
    title: testInfo.title,
    slug: run.caseSlug,
    line: testInfo.line,
    status: unnamed ? 'failed' : testInfo.status,
    narrate: run.narrate,
    screens: run.screens,
    after: after.filter((c) => c.kind === 'action'),
  };
  mkdirSync(join(run.dir, 'cases'), { recursive: true });
  writeFileSync(join(run.dir, 'cases', `${String(testInfo.line).padStart(4, '0')}-${run.caseSlug}.json`), `${JSON.stringify(record, null, 2)}\n`);
  failOnUnnamedCalls(run, 'by the end of the case');
}

/** The journey whose cases are being declared: where a `todo` and a `plannedScreen` go. */
let declaring: { todos: PlannedCase[]; newScreens: NewScreen[] } | null = null;
const ADDRESS = /^[a-z][a-z0-9-]*$/;

/** Declares a case `feature` will add at screen `screenId`: a criterion of its spec, as a title. It runs nothing. */
export function todo(feature: string, screenId: string, title: string): void {
  if (!declaring) throw new Error('journey: todo() is declared inside journey(…), beside its cases');
  if (!ADDRESS.test(feature) || !ADDRESS.test(screenId)) throw new Error(`journey: todo("${feature}", "${screenId}", …) — a feature folder's name, then a screen id`);
  declaring.todos.push({ feature, screen: screenId, title, line: callerLine() });
  test.fixme(`todo ${feature} · ${screenId}: ${title}`, () => {});
}

/** Declares a screen `feature` will add, reached `from` another when the user does what `by` says. It runs nothing. */
export function plannedScreen(feature: string, screenId: string, { from, by, what, mockup }: Pick<NewScreen, 'from' | 'by' | 'what' | 'mockup'>): void {
  if (!declaring) throw new Error('journey: plannedScreen() is declared inside journey(…), beside its cases');
  if (![feature, screenId, from].every((name) => ADDRESS.test(name)) || from === screenId) throw new Error(`journey: plannedScreen("${feature}", "${screenId}", { from: "${from}", … }) — a feature folder's name, a new screen's id, then the id of the screen it is reached from`);
  declaring.newScreens.push({ feature, screen: screenId, from, by, what, mockup, line: callerLine() });
}

/** Declares a journey: the cases inside are its runs, the first one canonical. */
export function journey(name: string, intent: JourneyIntent, cases: () => void): void {
  test.describe(name, () => {
    const declared = { todos: [] as PlannedCase[], newScreens: [] as NewScreen[] };
    // One worker, declaration order: the folder is rewritten from nothing by the run, and the first case is the spine.
    test.describe.configure({ mode: 'default' });
    test.use({ viewport: viewport(), timezoneId: 'UTC', locale: 'en-US', colorScheme: 'light', contextOptions: { reducedMotion: 'reduce' } });

    let meta: JourneyCase['journey'];
    let dir: string;
    test.beforeAll(({}, testInfo) => {
      meta = { name, slug: slug(name), ...intent, viewport: viewport(), file: relative(ROOT, testInfo.file), ...declared };
      dir = join(JOURNEYS_OUT, meta.slug);
      // A stale case or capture would be rendered as if this run had written it.
      for (const sub of ['cases', 'captures', 'shots']) rmSync(join(dir, sub), { recursive: true, force: true });
      mkdirSync(dir, { recursive: true });
      // The stylesheet folder is content-addressed and survives; the journey's own record does not.
      writeFileSync(join(dir, 'journey.json'), `${JSON.stringify(meta, null, 2)}\n`);
    });
    test.beforeEach(async ({ page }, testInfo) => attach(page, testInfo, meta, dir));
    test.afterEach(async ({ page }, testInfo) => detach(page, testInfo));

    declaring = declared;
    try { cases(); } finally { declaring = null; }
  });
}
