// @vitest-environment node
/**
 * The journey helper of the TypeScript stack: what `journey.ts` writes for a Playwright test that walks
 * screens.
 *
 * A small project is written to a temporary folder, a page a dev server of this process serves a module
 * a URL, then as a bundle. It is run by its own Playwright process, as a journey run is, and its journey folder is read back.
 * A project that has no browser test draws no journey: without `@playwright/test` these cases are skipped.
 */
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer as serveFiles } from 'node:http';
import { createServer as listenOn, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { JourneyCase, Story } from '../../stack';
import { marked } from '../entered';
import { measure } from '../complexity';
import { IN_PART, PRINT_URL, type Print, type RanRecord } from '../story';

const STACK = join(dirname(fileURLToPath(import.meta.url)), '..');

/** The folder of `@playwright/test`, or null in a project that does not have it. */
const PLAYWRIGHT = (() => {
  try {
    return dirname(createRequire(import.meta.url).resolve('@playwright/test/package.json'));
  } catch {
    return null;
  }
})();

// The page's recorder loads the calls' file as the document starts, and has to be in before the first render.
// An app renders after many imports; this one asks for its one module once the calls' file has run.
const ENTRY = `import './narrate';

void import('./basket').then(({ opened }) => opened(document.getElementById('root')!));
`;
const APP = `import { built, event, narrate, planned, section } from './narrate';
function counted() {
  narrate('The articles are counted.');
  return articles > 0 ? articles : 0;
}

function isFull(count: number): boolean {
  return count > 9 ? true : false;
}

function greeted(root: HTMLElement): void {
  if (location.search === '') root.title = 'Welcome';
}

function thanked(root: HTMLElement): void {
  if (articles > 0) root.title = 'Thank you';
}

let articles = 0;

export function opened(root: HTMLElement): void {
  narrate('The basket **opens empty**.');
  root.innerHTML = '<h1>Basket</h1><p id="count">0</p><p id="left"></p>'
    + '<button id="add">Add: one article</button><button id="check">Check the stock</button><input id="note" value="">'
    + '<div id="tall" style="height: 100px; overflow: auto"><p style="height: 400px">Terms</p></div>';
  root.querySelector('#add')!.addEventListener('click', () => tapped(root));
  root.querySelector('#tall')!.addEventListener('late', () => narrate('The seed is still **settling**.'));
  root.querySelector('#check')!.addEventListener('click', () => {
    event('The customer checks the stock.');
    void stock(root.querySelector('#left')!);
  });
  greeted(root);
  root.querySelector('button')!.disabled = isFull(articles);
  if (location.search === '?stock') void stock(root.querySelector('#left')!);
}

function tapped(root: HTMLElement): void {
  event('The customer adds an article.', () => ({ before: counted() }));
  if (isFull(articles)) return;
  add();
  root.querySelector('#count')!.textContent = String(articles);
  thanked(root);
}

function add(): void {
  for (let i = 0; i < 2; i += 1) narrate('The basket **counts one more**.');
  planned('gift-cards#pay:cover', 'The gift card covers the article.');
  built('gift-cards#balance:read');
  articles += 1;
}

async function stock(line: Element): Promise<void> {
  const answer = await fetch('https://shop.invalid/stock').then((r) => r.json() as Promise<{ left: number }>, () => null);
  if (answer === null) return;
  section('The answer is shown');
  narrate('The stock line **says what is left**.', () => ({ left: answer.left }));
  line.textContent = \`\${answer.left} left\`;
  setTimeout(function left() {
    narrate('The stock line **leaves**.');
    line.textContent = '';
  }, 2000);
}
`;
const PAGE = `<!doctype html>
<html><head><title>Basket</title><style>button { color: rgb(1, 2, 3); }</style></head>
<body><div id="root"></div><script type="module" src="/shop/main.ts"></script></body></html>
`;
const STOCK_STEP = `const readStock = declareServerStep<{ left: number }>({
  name: 'read-stock',
  does: 'The server says how many articles are left.',
  method: 'GET',
  path: '/stock',
  truth: 'server-checks/stock.test.ts',
  partOf: 'the count of the shop',
  answer: (server) => ({ status: 200, body: { left: server.left } }),
});
`;
const IMPORTS = `import { expect, test } from '@playwright/test';
import { event } from '../shop/narrate';
import { elapse, journey, narrative, pauseClock, plannedScreen, screen, seeded, serverCalls, serverStep, todo } from '${STACK}/journey';
import { declareServerStep } from '${STACK}/server-steps';
`;
const JOURNEY = `${IMPORTS}
const FEATURE = 'gift-cards';
${STOCK_STEP}
journey('Fill a basket', { who: 'A customer', wants: 'Their articles in the basket', now: '2026-01-15T10:00:00Z' }, () => {
  test('adds an article', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('h1')).toHaveText('Basket');
    await screen(page, 'basket', { why: 'The basket opens empty.' });

    await page.locator('#add').click();
    await expect(page.locator('#count')).toHaveText('1');
    await screen(page, 'basket', { why: 'The article is counted.' });

    await page.locator('#note').fill('for a friend');
    await page.locator('#tall').evaluate((box) => { box.scrollTop = 30; });
    await screen(page, 'basket', { why: 'A note is typed, the terms scrolled.' });
  });

  test('looks only', async ({ page }) => {
    await page.goto('/');
    await page.locator('#add').click();
    await expect(page.locator('#count')).toHaveText('1');
    await seeded(page);
    await screen(page, 'basket', { why: 'What came before was the seed.' });
    await screen(page, 'basket', { why: 'Nothing happened since.' });
    await page.locator('#add').click();
    await expect(page.locator('#count')).toHaveText('2');
  });

  test('sees what is left', async ({ page }) => {
    await serverStep(page, readStock, { left: 3 });
    await pauseClock(page);
    await page.goto('/?stock');
    await expect(page.locator('#left')).toHaveText('3 left');
    await screen(page, 'stock', { why: 'The server said three are left.' });
    expect(serverCalls(page, 'read-stock')).toHaveLength(1);

    await elapse(page, 2000, 'The customer reads the line for two seconds.');
    await expect(page.locator('#left')).toHaveText('');
    await screen(page, 'stock-read', { why: 'The line has left.' });
  });

  /** The customer asks what is left, and the server says it. */
  narrative('The customer checks the stock', () => {
    test('asks for the stock with the clock paused', async ({ page }) => {
      await serverStep(page, readStock, { left: 3 });
      await pauseClock(page);
      event('The customer comes back to the basket.', () => ({ articles: 0 }));
      await page.goto('/');
      await page.locator('#check').click();
      await expect(page.locator('#left')).toHaveText('3 left');
      await screen(page, 'stock', { why: 'The server said three are left.' });
    });

    test('adds without asking', async ({ page }) => {
      await page.goto('/');
      await expect(page.locator('h1')).toHaveText('Basket');
      await seeded(page);
      await page.locator('#tall').evaluate((box) => { box.dispatchEvent(new Event('late')); });
      await page.locator('#add').click();
      await screen(page, 'basket', { why: 'The basket has one.' });
    });

    test('comes back to a seeded basket', async ({ page }) => {
      await page.goto('/');
      await expect(page.locator('h1')).toHaveText('Basket');
      await seeded(page);
      event('The customer opens the basket again.');
      await page.locator('#tall').evaluate((box) => { box.dispatchEvent(new Event('late')); });
      await page.goto('/');
      await expect(page.locator('h1')).toHaveText('Basket');
      await screen(page, 'basket', { why: 'The basket opens again.' });
    });
  });

  todo(FEATURE, 'basket', 'a gift card shows its balance');
  plannedScreen(FEATURE, 'card-typed', { from: 'basket', by: 'types a card number', what: 'The balance is shown.', mockup: 'docs/card-typed.html' });
});
`;
// The cases of a run that fails: each says what it was refused for.
const REFUSED = `${IMPORTS}
// What no step answers goes no further than the browser.
test.beforeEach(async ({ context }) => { await context.route(/shop\\.invalid/, (route) => route.abort()); });

journey('Refused', { who: 'A customer', wants: 'Nothing', now: '2026-01-15T10:00:00Z' }, () => {
  test('calls a server no step names', async ({ page }) => {
    const refused = page.waitForEvent('requestfailed');
    await page.goto('/?stock');
    await refused;
    await screen(page, 'stock', { why: 'The page asked for the stock.' });
  });

  test('names a screen as no address', async ({ page }) => {
    await page.goto('/');
    await screen(page, 'Basket', { why: 'A capital.' });
  });
});

test('marks a screen outside a journey', async ({ page }) => {
  await page.goto('/');
  await screen(page, 'basket', { why: 'No journey.' });
});
`;
const VIEWPORT = { width: 390, height: 844 };
const configuration = (stack: Record<string, unknown>) => JSON.stringify({
  name: 'shop',
  stack: { module: join(STACK, 'index.ts'), calls: 'shop/narrate.ts', ...stack },
  cache: '.cache',
  docs: 'docs',
  hub: null,
  actor: 'customer',
  source: { scan: [], app: ['shop/'], product: ['shop/'], words: [], mechanisms: [], chips: [] },
  tests: {
    roots: ['checks/', 'refused/', 'server-checks/'], files: '\\.spec\\.ts$', narrative: [], browser: ['checks/', 'refused/'],
    journeys: '\\.journey\\.spec\\.ts$', server: { roots: ['server-checks/'], namedIn: ['checks/'] },
  },
  pagesNamingCode: [],
  commands: { tool: ['npx', 'tsx'], tests: ['npx', 'vitest', 'run'], journeys: ['npx', 'playwright', 'test', 'checks'] },
  planDiff: null,
}, null, 2);
const RUNNER = `export default {
  testDir: '.',
  testMatch: /\\.journey\\.spec\\.ts$/,
  workers: 1,
  reporter: 'line',
  use: { baseURL: process.env.JOURNEY_RUN_URL, browserName: 'chromium', headless: true },
};
`;
const PROJECT: Record<string, string> = {
  'comprehension.config.json': configuration({ viewport: VIEWPORT }),
  'playwright.config.ts': RUNNER,
  'index.html': PAGE,
  'shop/main.ts': ENTRY,
  'shop/basket.ts': APP,
  'shop/narrate.ts': readFileSync(join(STACK, 'narrate.ts'), 'utf8'),
  'server-checks/stock.test.ts': '// What the real server answers.\n',
  'checks/basket.journey.spec.ts': JOURNEY,
  'refused/refused.journey.spec.ts': REFUSED,
};
const FOLDER = 'docs/design/journeys-generated/fill-a-basket';

/** The 1-based line of the one line of `source` that holds `text`. */
function lineOf(source: string, text: string): number {
  const lines = source.split('\n').flatMap((line, i) => (line.includes(text) ? [i + 1] : []));
  if (lines.length !== 1) throw new Error(`"${text}" is on ${lines.length} lines`);
  return lines[0];
}

/** A port nothing listens on: the dev server takes a number, and reads 0 as its default one. */
function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = listenOn();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address() as AddressInfo;
      probe.close(() => resolve(port));
    });
  });
}

const roots: string[] = [];

/** Writes a project to a folder of its own. */
function project(files: Record<string, string>): string {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'journey-run-')));
  roots.push(root);
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), text);
  }
  return root;
}

/**
 * Runs Playwright in a project, as its journeys' command would, and gives what it printed and how it ended.
 * Not awaited on a blocked thread: the dev server the page loads from is this process's.
 */
function playwright(root: string, url: string, ...args: string[]): Promise<{ status: number; said: string }> {
  return playwrightWith({}, root, url, ...args);
}

function playwrightWith(more: Record<string, string>, root: string, url: string, ...args: string[]): Promise<{ status: number; said: string }> {
  const env = { ...process.env, ...more, JOURNEY_RUN_URL: url, NODE_PATH: join(PLAYWRIGHT!, '..', '..'), CI: '1', FORCE_COLOR: '0' };
  return new Promise((resolve) => {
    execFile(process.execPath, [join(PLAYWRIGHT!, 'cli.js'), 'test', ...args], { cwd: root, env, encoding: 'utf8' }, (err, stdout, stderr) => {
      resolve({ status: err === null ? 0 : typeof err.code === 'number' ? err.code : 1, said: `${stdout}${stderr}` });
    });
  });
}

const casesOf = (root: string): JourneyCase[] => readdirSync(join(root, FOLDER, 'cases')).sort()
  .map((file) => JSON.parse(readFileSync(join(root, FOLDER, 'cases', file), 'utf8')) as JourneyCase);

/** The marks `enteredFunctions` makes, which reads the project of the process it is in: this one's, and not the one served. */
const marks = (root: string) => ({ name: 'marks', enforce: 'pre' as const, transform: (code: string, id: string) => (id === join(root, 'shop/basket.ts') ? marked('shop/basket.ts', code) : null) });

/** Serves a project as one bundle that keeps what a journey reads, and its print, as the harness's README says to make it. */
async function bundled(root: string): Promise<{ url: string; close: () => void }> {
  const { build } = await import('vite');
  const outDir = join(root, 'dist');
  await build({
    root, configFile: false, logLevel: 'silent', mode: 'development', plugins: [marks(root)],
    build: {
      outDir, minify: false, sourcemap: true, target: 'esnext',
      rollupOptions: {
        input: { index: join(root, 'index.html'), calls: join(root, 'shop/narrate.ts') },
        preserveEntrySignatures: 'strict', treeshake: { annotations: false },
        output: { entryFileNames: (chunk) => (chunk.name === 'calls' ? 'shop/narrate.ts' : 'assets/[name].js'), sourcemapPathTransform: (source, map) => `/${relative(root, join(dirname(map), source))}` },
      },
    },
  });
  const functions = Object.fromEntries(measure('shop/basket.ts', APP).functions.map(({ fn }) => [`shop/basket.ts#${fn}`, `print of ${fn}`]));
  const print: Print = { start: 'print of the start', functions, tests: { 'checks/basket.journey.spec.ts': 'print of the test' } };
  const server = serveFiles((request, response) => {
    const { pathname } = new URL(request.url!, 'http://localhost');
    if (pathname === PRINT_URL) { response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(print)); return; }
    const file = join(outDir, pathname === '/' ? 'index.html' : pathname);
    if (!existsSync(file)) { response.writeHead(404).end(); return; }
    response.writeHead(200, { 'content-type': file.endsWith('.html') ? 'text/html' : 'text/javascript' }).end(readFileSync(file));
  });
  await new Promise<void>((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, close: () => server.close() };
}

describe.skipIf(PLAYWRIGHT === null)('the journey helper', () => {
  let walked: string;
  let url: string;
  let close: () => Promise<void>;
  let cases: JourneyCase[];
  let bundle: Awaited<ReturnType<typeof bundled>>;

  /** The project, served and run once. */
  beforeAll(async () => {
    walked = project(PROJECT);
    const { createServer } = await import('vite');
    const server = await createServer({
      root: walked, configFile: false, logLevel: 'silent', cacheDir: join(walked, '.vite'),
      server: { host: '127.0.0.1', port: await freePort(), strictPort: true, hmr: false }, optimizeDeps: { noDiscovery: true },
      plugins: [marks(walked)],
    });
    await server.listen();
    url = `http://127.0.0.1:${server.config.server.port}`;
    close = () => server.close();
    const done = await playwright(walked, url, 'checks');
    expect(done.said).toContain('6 passed');
    expect(done.status, done.said).toBe(0);
    cases = casesOf(walked);
  }, 120_000);

  afterAll(async () => {
    await close?.();
    bundle?.close();
    for (const root of roots) rmSync(root, { recursive: true, force: true });
  });

  it('writes a journey as its declaration with its viewport, and a case as a file named by its line', () => {
    const declared = JSON.parse(readFileSync(join(walked, FOLDER, 'journey.json'), 'utf8')) as JourneyCase['journey'];
    const lines = ['adds an article', 'looks only', 'sees what is left', 'asks for the stock with the clock paused', 'adds without asking', 'comes back to a seeded basket'].map((title) => lineOf(JOURNEY, `test('${title}'`));

    expect(declared).toEqual({
      name: 'Fill a basket', slug: 'fill-a-basket', who: 'A customer', wants: 'Their articles in the basket',
      now: '2026-01-15T10:00:00Z', viewport: VIEWPORT, file: 'checks/basket.journey.spec.ts',
      todos: [{ feature: 'gift-cards', screen: 'basket', title: 'a gift card shows its balance', line: lineOf(JOURNEY, 'todo(FEATURE') }],
      newScreens: [{ feature: 'gift-cards', screen: 'card-typed', from: 'basket', by: 'types a card number', what: 'The balance is shown.', mockup: 'docs/card-typed.html', line: lineOf(JOURNEY, 'plannedScreen(FEATURE') }],
    });
    expect(readdirSync(join(walked, FOLDER, 'cases')).sort()).toEqual([
      `${String(lines[0]).padStart(4, '0')}-adds-an-article.json`,
      `${String(lines[1]).padStart(4, '0')}-looks-only.json`,
      `${String(lines[2]).padStart(4, '0')}-sees-what-is-left.json`,
      `${String(lines[3]).padStart(4, '0')}-asks-for-the-stock-with-the-clock-paused.json`,
      `${String(lines[4]).padStart(4, '0')}-adds-without-asking.json`,
      `${String(lines[5]).padStart(4, '0')}-comes-back-to-a-seeded-basket.json`,
    ]);
    expect(cases.map((c) => [c.title, c.line, c.status, c.narrate])).toEqual([
      ['adds an article', lines[0], 'passed', 'installed'],
      ['looks only', lines[1], 'passed', 'installed'],
      ['sees what is left', lines[2], 'passed', 'installed'],
      ['asks for the stock with the clock paused', lines[3], 'passed', 'installed'],
      ['adds without asking', lines[4], 'passed', 'installed'],
      ['comes back to a seeded basket', lines[5], 'passed', 'installed'],
    ]);
    expect(cases[0].journey).toEqual(declared);
  });

  it('files what the page crossed under the action that led to it, at its line of the source', () => {
    const [opened, added] = cases[0].screens;

    expect(opened.before).toEqual([{
      kind: 'open', url: '/', events: [], navigations: [], server: [],
      steps: [{ sentence: 'The basket **opens empty**.', count: 1, site: { file: 'shop/basket.ts', line: lineOf(APP, 'opens empty'), fn: 'opened' } }],
    }]);
    const [click] = added.before;
    expect([added.before.length, click.kind, click.type, click.url]).toEqual([1, 'action', 'click', '/']);
    // The action names the control it landed on, as the screen before it listed it.
    const button = opened.controls[click.control!];
    expect([button.tag, button.role, button.name]).toEqual(['button', 'button', 'Add: one article']);
    expect(click.events).toEqual([{
      sentence: 'The customer adds an article.', watch: { before: 0 },
      site: { file: 'shop/basket.ts', line: lineOf(APP, 'The customer adds an article.'), fn: 'tapped' },
    }]);
    // A step crossed twice is one step, counted. The places of a plan crossed beside it are none, nor is the call
    // the event's watch made.
    expect(click.steps).toEqual([{
      sentence: 'The basket **counts one more**.', count: 2, site: { file: 'shop/basket.ts', line: lineOf(APP, 'counts one more'), fn: 'add' },
    }]);
  });

  it('hears a text typed at its first key, and not again when the field is left', () => {
    const moved = cases[0].screens[2];
    expect([...moved.before, ...cases[0].after].map((cause) => [cause.kind, cause.type]).filter(([, type]) => type === 'input' || type === 'change')).toEqual([['action', 'input']]);
  });

  it('files what the server answered under the tap that asked for it, the page\'s clock paused', () => {
    const [stock] = cases[3].screens;
    const click = stock.before.at(-1)!;
    expect([click.kind, click.events.map((e) => e.sentence), click.server.map((call) => [call.name, call.partOf]), click.steps.map((s) => s.sentence)])
      .toEqual(['action', ['The customer checks the stock.'], [['read-stock', 'the count of the shop']], ['The stock line **says what is left**.']]);
    expect(stock.before.filter((cause) => cause !== click).flatMap((cause) => cause.server)).toEqual([]);
  });

  it('writes the story of each case that tells a narrative, as a unit run does, and of no other', () => {
    const stories = JSON.parse(readFileSync(join(walked, '.cache/stories/checks__basket.journey.spec.ts.json'), 'utf8')) as Story[];

    expect(stories.map((s) => [s.test, s.narrative, s.canonical, s.state, s.file, s.order])).toEqual(
      ['asks for the stock with the clock paused', 'adds without asking', 'comes back to a seeded basket'].map((title) => [title, { title: 'The customer checks the stock' }, false, 'pass', 'checks/basket.journey.spec.ts', lineOf(JOURNEY, `test('${title}'`)]));
    // From the seed on: the cause the case says, what the page did, its headline and the values its watches saw.
    const [asks] = stories;
    expect(asks.hits.map((h) => [h.kind, h.sentence, h.watch, h.site.file, h.site.line])).toEqual([
      ['event', 'The customer comes back to the basket.', { articles: 0 }, 'checks/basket.journey.spec.ts', lineOf(JOURNEY, 'comes back to the basket')],
      ['step', 'The basket **opens empty**.', null, 'shop/basket.ts', lineOf(APP, 'opens empty')],
      ['event', 'The customer checks the stock.', null, 'shop/basket.ts', lineOf(APP, 'checks the stock')],
      ['section', 'The answer is shown', null, 'shop/basket.ts', lineOf(APP, 'The answer is shown')],
      ['step', 'The stock line **says what is left**.', { left: 3 }, 'shop/basket.ts', lineOf(APP, 'says what is left')],
    ]);
    // What came before the seed is not told, nor what the page still did of it before the tap; the calls above a site are, in the source's lines.
    expect(stories[1].hits.map((h) => h.kind)).toEqual(['event', 'step', 'step', 'planned', 'planned']);
    // Nor what it does of it between the cause a case says and the page that cause opens.
    expect(stories[2].hits.map((h) => h.sentence)).toEqual(['The customer opens the basket again.', 'The basket **opens empty**.']);
    const added = stories[1].hits.find((h) => h.site.fn === 'add')!;
    expect(added.stack.slice(0, 1)).toEqual([expect.objectContaining({ file: 'shop/basket.ts', fn: 'tapped', line: lineOf(APP, '  add();') })]);
  });

  it('says in a story which functions ran, those of the seed aside unless they run again after a tap', () => {
    const [asks, adds, returns] = JSON.parse(readFileSync(join(walked, '.cache/stories/checks__basket.journey.spec.ts.json'), 'utf8')) as Story[];
    const ran = (story: Story) => story.entered!.map((f) => [f.fn, f.complexity, f.tells ?? false]);

    // The page's start is of the flow this case tells: it has no seed. The watch of a cause runs `counted`, in neither.
    expect(ran(asks)).toEqual([['opened', 1, true], ['greeted', 1, false], ['isFull', 1, false], ['stock', 1, true]]);
    // The seed ran `opened`, `greeted` and `isFull`, and the tap the last one again. `thanked` ran after the last call.
    expect(ran(adds)).toEqual([['tapped', 1, true], ['isFull', 1, false], ['add', 1, true]]);
    expect(ran(returns)).toEqual([['opened', 1, true]]);
    expect(adds.entered![1]).toEqual({ file: 'shop/basket.ts', fn: 'isFull', line: lineOf(APP, 'function isFull'), complexity: 1 });
  });

  it('captures a screen one tag a line, with its stylesheet apart', () => {
    const [opened] = cases[0].screens;
    const capture = readFileSync(join(walked, FOLDER, opened.capture!), 'utf8');

    expect(opened.capture).toBe('captures/adds-an-article/01-basket.html');
    expect(capture).toContain('<html data-journey-screen="fill-a-basket#basket"\n>');
    expect(capture).toContain('<p id="count"\n>0</p\n>');
    expect(capture).not.toMatch(/<script|<style/);
    expect(capture).toContain(`<link rel="stylesheet" href="../../${opened.css}"\n>`);
    expect(readFileSync(join(walked, FOLDER, opened.css), 'utf8')).toContain('button { color: rgb(1, 2, 3); }');
    expect(opened.url).toBe('/');
  });

  it('puts a screen at the line of its own call, not its case\'s', () => {
    const whys = ['The basket opens empty.', 'The article is counted.', 'A note is typed, the terms scrolled.'];

    expect(cases[0].screens.map((s) => s.line)).toEqual(whys.map((why) => lineOf(JOURNEY, why)));
  });

  it('compares a return with the first visit, and keeps its capture only when it differs', () => {
    const [opened, added, moved] = cases[0].screens;
    const [first, same] = cases[1].screens;

    expect([opened.returnsTo, opened.identicalToFirstVisit, opened.movedSinceFirstVisit]).toEqual([null, null, null]);
    expect([added.returnsTo, added.identicalToFirstVisit, added.capture]).toEqual([0, false, 'captures/adds-an-article/02-basket.html']);
    // What a field holds is the DOM's; where the focus sits and how far a box is scrolled are told apart.
    const capture = readFileSync(join(walked, FOLDER, moved.capture!), 'utf8');
    expect(capture).toContain('value="for a friend" data-capture-focus');
    expect(capture).toContain('data-capture-scroll="30,0"');
    expect(moved.movedSinceFirstVisit).toEqual({ focus: true, scroll: true });
    expect([same.returnsTo, same.identicalToFirstVisit, same.capture, same.sha]).toEqual([0, true, null, first.sha]);
  });

  it('leaves out what came before `seeded`, and keeps the actions after the last screen', () => {
    const [only] = cases[1].screens;

    expect(only.before).toEqual([]);
    expect(cases[1].after.map((cause) => [cause.kind, cause.on?.text])).toEqual([['action', 'Add: one article']]);
  });

  it('files a call a server step answered under the cause that sent it, and the time a case lets pass as a cause', () => {
    const [stock, read] = cases[2].screens;

    const [opening] = stock.before;
    expect([stock.before.length, opening.kind, opening.url]).toEqual([1, 'open', '/?stock']);
    expect(opening.server).toEqual([{
      name: 'read-stock', does: 'The server says how many articles are left.', method: 'GET', path: '/stock',
      sent: null, status: 200, answered: { left: 3 }, truth: 'server-checks/stock.test.ts', partOf: 'the count of the shop',
    }]);
    expect(read.before).toEqual([{
      kind: 'time', url: '/?stock', elapsed: { ms: 2000, why: 'The customer reads the line for two seconds.' }, events: [], navigations: [], server: [],
      steps: [{ sentence: 'The stock line **leaves**.', count: 1, site: { file: 'shop/basket.ts', line: lineOf(APP, 'The stock line **leaves**'), fn: 'left' } }],
    }]);
  });

  it('writes the same from a bundle, its cases beside each other in three workers, and nothing of a case that is gone', async () => {
    const storyFile = join(walked, '.cache/stories/checks__basket.journey.spec.ts.json');
    // What a run measures of itself is its own: how long a case took, and when in it a step was crossed. A bundler's
    // map can place a call at its statement's column, which is only where a link puts the cursor on the line.
    const told = () => JSON.parse(readFileSync(storyFile, 'utf8'), (key, value: unknown) => (['durationMs', 'atMs', 'column'].includes(key) ? 0 : value)) as Story[];
    const before = told();
    writeFileSync(join(walked, FOLDER, 'cases', '9999-stale.json'), '{}');
    writeFileSync(storyFile, JSON.stringify([{ ...before[0], test: 'a case that is gone', order: 1 }]));

    // A dev server gives no print: its cases left no record.
    expect(existsSync(join(walked, FOLDER, 'ran'))).toBe(false);
    bundle = await bundled(walked);
    const done = await playwright(walked, bundle.url, 'checks', '--workers=3', '--fully-parallel');

    expect(done.status, done.said).toBe(0);
    expect(done.said).toContain('using 3 workers');
    expect(casesOf(walked)).toEqual(cases);
    expect(told()).toEqual(before);
  }, 120_000);

  it('leaves the print of what each case ran, and in a run of one case, the recordings of the others', async () => {
    const ran = () => Object.fromEntries(readdirSync(join(walked, FOLDER, 'ran')).map((file) => [file, readFileSync(join(walked, FOLDER, 'ran', file), 'utf8')]));
    const records = ran();
    const functions = Object.values(records).map((text) => Object.keys((JSON.parse(text) as RanRecord).functions).map((fn) => fn.replace('shop/basket.ts#', '')).join(' ')).sort();
    // What ran at all, the seed and a watch included: a change of either is one the case can fail on.
    expect(functions).toHaveLength(6);
    expect(functions.every((names) => ['greeted', 'isFull', 'opened'].every((fn) => names.split(' ').includes(fn)))).toBe(true);
    expect(functions.filter((names) => names.split(' ').includes('counted'))).toHaveLength(3);
    const [one] = Object.values(records).map((text) => JSON.parse(text) as RanRecord);
    expect(one).toMatchObject({ start: 'print of the start', test: 'print of the test', functions: { 'shop/basket.ts#opened': 'print of opened' } });

    const story = join(walked, '.cache/stories/checks__basket.journey.spec.ts.json');
    const stories = readFileSync(story, 'utf8');
    const only = `checks/basket.journey.spec.ts:${lineOf(JOURNEY, "test('adds an article'")}`;
    const done = await playwrightWith({ [IN_PART]: 'checks/basket.journey.spec.ts' }, walked, bundle.url, only);

    expect(done.said).toContain('1 passed');
    expect(casesOf(walked)).toEqual(cases);
    expect(ran()).toEqual(records);
    expect(readFileSync(story, 'utf8')).toBe(stories);
  }, 120_000);

  it('fails a case on a call no server step names, on a screen id that is no address and on a screen outside a journey', async () => {
    const done = await playwright(walked, url, 'refused');

    expect(done.status, done.said).toBe(1);
    expect(done.said).toContain('3 failed');
    expect(done.said).toContain('the page made 1 call(s) no server step answers, before screen "stock"');
    expect(done.said).toContain('  GET /stock');
    expect(done.said).toContain('journey: screen id "Basket" must be kebab-case');
    expect(done.said).toContain('journey: screen()/seeded() called outside a journey(…) case');
  }, 120_000);

  it.each([
    ['a `todo` beside no case of a journey', `${IMPORTS}\ntodo('gift-cards', 'basket', 'a title');\n`, {}, 'journey: todo() is declared inside journey(…), beside its cases'],
    ['a `todo` whose feature is no folder name',
      `${IMPORTS}\njourney('A', { who: 'a', wants: 'b', now: '2026-01-15T10:00:00Z' }, () => {\n  todo('Gift cards', 'basket', 'a title');\n});\n`,
      {}, 'a feature folder\'s name, then a screen id'],
    ['a narrative beside no journey', `${IMPORTS}\nnarrative('A flow', () => {});\n`, {}, 'journey: narrative("A flow") is declared inside journey(…)'],
    ['a new screen beside no case of a journey', `${IMPORTS}\nplannedScreen('gift-cards', 'typed', { from: 'basket', by: 'types', what: 'w', mockup: 'm' });\n`, {}, 'journey: plannedScreen() is declared inside journey(…), beside its cases'],
    ['a new screen reached from itself',
      `${IMPORTS}\njourney('A', { who: 'a', wants: 'b', now: '2026-01-15T10:00:00Z' }, () => {\n  plannedScreen('gift-cards', 'basket', { from: 'basket', by: 'types', what: 'w', mockup: 'm' });\n});\n`,
      {}, 'then the id of the screen it is reached from'],
    ['a server step whose truth is no server test',
      `${IMPORTS}\n${STOCK_STEP.replace('server-checks/stock.test.ts', 'checks/basket.journey.spec.ts')}`,
      {}, 'names checks/basket.journey.spec.ts as its truth, and a truth is a test of the real server'],
    ['a journey in a project that names no viewport',
      `${IMPORTS}\njourney('A', { who: 'a', wants: 'b', now: '2026-01-15T10:00:00Z' }, () => {});\n`,
      { 'comprehension.config.json': configuration({}) }, '"stack.viewport" is missing'],
  ])('refuses %s when the file is read', async (_what, declaration, files, said) => {
    const root = project({ ...PROJECT, 'refused/refused.journey.spec.ts': '', 'bad/bad.journey.spec.ts': declaration, ...files });

    const done = await playwright(root, 'http://127.0.0.1:9', '--list', 'bad');

    expect(done.status, done.said).not.toBe(0);
    expect(done.said).toContain(said);
  }, 60_000);
});
