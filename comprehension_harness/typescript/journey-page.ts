/**
 * The functions a journey run evaluates IN THE PAGE. Each is handed to
 * `page.evaluate` / `page.addInitScript`, which ship its source text: it may
 * reference nothing outside its own body.
 *
 * `capturePage` — a screen as text. The DOM is serialised by a walker of its
 * own rather than `outerHTML`, because what makes two runs of an unchanged app
 * differ is decided node by node:
 *
 *  - `script`, `style`, `link`, `noscript`, `template`, `base` and comments are
 *    dropped; every stylesheet's rules are returned ONCE, apart, as one text the
 *    captures of a run share;
 *  - a `blob:` URL (minted per page load) is written as the bare `blob:`;
 *    `audio` / `video` lose their `src`, kept as `data-capture-src` so the
 *    element is still there to read;
 *  - an `img` is inlined as a data URI, a `canvas` becomes an `img` of its pixels;
 *  - what lives on the element and not in its attributes is written down as
 *    attributes: a field's value / checked, the focused element
 *    (`data-capture-focus`), a scrolled box's offset (`data-capture-scroll`);
 *  - the collector's own `data-jt-*` stamps are left out.
 *
 * One tag per line, and the line break sits INSIDE the tag (`<p class="x"⏎>`),
 * never between two nodes: whitespace between inline elements is layout, so a
 * pretty-printer that indents would move pixels. A text diff of two captures is
 * then a diff of tags.
 */

import type { EnteredFunction, StoryHit } from '../stack';

/** Controls as the DOM declares them — the accessibility tree decides their role and name afterwards. */
export const CONTROL_SELECTOR = [
  'a[href]', 'button', 'input:not([type="hidden"])', 'select', 'textarea', 'summary',
  '[role="button"]', '[role="link"]', '[role="tab"]', '[role="checkbox"]', '[role="switch"]',
  '[role="slider"]', '[role="menuitem"]', '[role="radio"]', '[role="option"]', '[contenteditable="true"]',
].join(',');

export interface CaptureResult {
  /** The document, its stylesheet link written as the placeholder `__JOURNEY_CSS__`. */
  html: string;
  css: string;
  counts: { elements: number; images: number; canvases: number; media: number; blobUrls: number; runningAnimations: number };
  url: string;
}

/**
 * Before a capture: fonts in, every finite animation and transition at its end state. Returns how many
 * animations are endless and still run. The caller lets two frames pass after it, then calls `capturePage`.
 */
export async function settlePage(): Promise<number> {
  await document.fonts.ready;
  let running = 0;
  for (const a of document.getAnimations()) {
    const timing = a.effect?.getComputedTiming();
    if (timing && timing.endTime !== Infinity && Number.isFinite(Number(timing.endTime))) {
      try { a.finish(); } catch { running += 1; }
    } else {
      running += 1;
    }
  }
  return running;
}

/** Two frames of the page, on its own clock — which a case may have paused (`journey.ts`'s `pauseClock`). */
export function twoFrames(): Promise<void> {
  return new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
}

export async function capturePage(args: { address: string; title: string; runningAnimations: number }): Promise<CaptureResult> {
  const SKIP = new Set(['script', 'style', 'link', 'noscript', 'template', 'base']);
  const VOID = new Set(['area', 'br', 'col', 'embed', 'hr', 'img', 'input', 'meta', 'param', 'source', 'track', 'wbr']);
  const text = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const attr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  const counts = { elements: 0, images: 0, canvases: 0, media: 0, blobUrls: 0, runningAnimations: args.runningAnimations };

  const dataUri = async (url: string): Promise<string> => {
    try {
      const blob = await (await fetch(url)).blob();
      return await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
      });
    } catch {
      return url;
    }
  };

  // The stylesheets, in cascade order. `url(…)` targets are inlined.
  let css = '';
  for (const sheet of Array.from(document.styleSheets)) {
    let rules: CSSRuleList;
    try { rules = sheet.cssRules; } catch { continue; }
    for (const rule of Array.from(rules)) css += `${rule.cssText}\n`;
  }
  const cssUrls = new Set<string>();
  css.replace(/url\((["']?)(?!data:)([^)"']+)\1\)/g, (_m, _q, u: string) => { cssUrls.add(u); return ''; });
  for (const u of cssUrls) {
    const inlined = await dataUri(new URL(u, location.href).href);
    css = css.split(u).join(inlined);
  }

  const images = new Map<Element, string>();
  for (const img of Array.from(document.images)) {
    const src = img.currentSrc || img.src;
    if (src && !src.startsWith('data:')) images.set(img, await dataUri(src));
  }

  const focused = document.activeElement && document.activeElement !== document.body ? document.activeElement : null;

  const out: string[] = [];
  const walk = (node: Node): void => {
    if (node.nodeType === Node.TEXT_NODE) {
      out.push(text((node as Text).data));
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as Element;
    let tag = el.localName;
    if (SKIP.has(tag)) return;
    counts.elements += 1;

    const attrs = new Map<string, string>();
    for (const a of Array.from(el.attributes)) {
      if (a.name.startsWith('data-jt-')) continue;
      let value = a.value;
      if (value.startsWith('blob:')) { value = 'blob:'; counts.blobUrls += 1; }
      attrs.set(a.name, value);
    }
    if (tag === 'img') {
      counts.images += 1;
      const inlined = images.get(el);
      if (inlined) attrs.set('src', inlined);
      attrs.delete('srcset');
    }
    if (tag === 'audio' || tag === 'video') {
      counts.media += 1;
      const src = attrs.get('src');
      if (src !== undefined) { attrs.delete('src'); attrs.set('data-capture-src', src); }
    }
    if (tag === 'canvas') {
      counts.canvases += 1;
      try { attrs.set('src', (el as HTMLCanvasElement).toDataURL()); } catch { /* tainted: left empty */ }
      attrs.set('data-capture-was', 'canvas');
      tag = 'img';
    }
    if (el instanceof HTMLInputElement) {
      if (el.type === 'checkbox' || el.type === 'radio') { if (el.checked) attrs.set('checked', ''); else attrs.delete('checked'); }
      else if (el.type !== 'file' && el.type !== 'password') attrs.set('value', el.value);
    }
    if (el instanceof HTMLOptionElement) { if (el.selected) attrs.set('selected', ''); else attrs.delete('selected'); }
    if (el === focused) attrs.set('data-capture-focus', '');
    if (el.scrollTop !== 0 || el.scrollLeft !== 0) attrs.set('data-capture-scroll', `${Math.round(el.scrollTop)},${Math.round(el.scrollLeft)}`);
    if (el === document.documentElement) attrs.set('data-journey-screen', args.address);

    out.push(`<${tag}`);
    for (const [name, value] of attrs) out.push(value === '' ? ` ${name}` : ` ${name}="${attr(value)}"`);
    out.push('\n>');
    if (VOID.has(tag)) return;

    if (tag === 'head') {
      const viewport = document.querySelector('meta[name="viewport"]')?.getAttribute('content') ?? 'width=device-width, initial-scale=1';
      out.push(`<meta charset="utf-8"\n><meta name="viewport" content="${attr(viewport)}"\n><title\n>${text(args.title)}</title\n><link rel="stylesheet" href="__JOURNEY_CSS__"\n>`);
    } else if (el instanceof HTMLTextAreaElement) {
      out.push(text(el.value));
    } else {
      for (const child of Array.from(el.childNodes)) walk(child);
    }
    out.push(`</${tag}\n>`);
  };
  walk(document.documentElement);

  return { html: `<!doctype html>\n${out.join('')}\n`, css, counts, url: location.pathname + location.search + location.hash };
}

export interface ControlDescriptor {
  /** The stamp (`data-jt-c`) the collector reads the accessible role and name through. */
  i: number;
  tag: string;
  /** The element's own text, trimmed — what a sighted reader sees on it. */
  text: string;
  title: string | null;
  ariaLabel: string | null;
  placeholder: string | null;
  testId: string | null;
  disabled: boolean;
  /** Inside an open dialog. */
  inDialog: boolean;
  /** Not a control for the accessibility tree: an element that only LOOKS clickable (`cursor: pointer`). */
  pointerOnly: boolean;
}

/**
 * The visible controls of the page, stamped `data-jt-c="<i>"` so the collector
 * can ask Playwright for each one's accessible role and name, and remembered in
 * `window.__jt.controls` so an action that lands on one can name it by index.
 */
export function listControls(selector: string): ControlDescriptor[] {
  for (const stale of Array.from(document.querySelectorAll('[data-jt-c]'))) stale.removeAttribute('data-jt-c');
  const visible = (el: Element) => {
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && el.checkVisibility({ visibilityProperty: true });
  };
  const controls = Array.from(document.querySelectorAll(selector)).filter(visible);
  const known = new Set<Element>(controls);
  // Clickable-looking elements that are no control: the innermost `cursor: pointer` boxes outside any control.
  const pointers = Array.from(document.body.querySelectorAll('*')).filter((el) => {
    if (el.closest(selector) || !visible(el)) return false;
    if (getComputedStyle(el).cursor !== 'pointer') return false;
    const parent = el.parentElement;
    return !parent || getComputedStyle(parent).cursor !== 'pointer';
  });
  const all = [...controls, ...pointers].sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
  const jt = (window as unknown as { __jt: { controls: WeakMap<Element, number>; screen: number } }).__jt;
  jt.controls = new WeakMap();
  jt.screen += 1;
  return all.map((el, i) => {
    el.setAttribute('data-jt-c', String(i));
    jt.controls.set(el, i);
    return {
      i,
      tag: el.localName,
      text: (el as HTMLElement).innerText?.replace(/\s+/g, ' ').trim().slice(0, 120) ?? '',
      title: el.getAttribute('title'),
      ariaLabel: el.getAttribute('aria-label'),
      placeholder: el.getAttribute('placeholder'),
      testId: el.getAttribute('data-testid'),
      disabled: (el as HTMLButtonElement).disabled === true || el.getAttribute('aria-disabled') === 'true',
      inDialog: el.closest('[role="dialog"]') !== null,
      pointerOnly: !known.has(el),
    };
  });
}

export function clearControlStamps(): void {
  for (const el of Array.from(document.querySelectorAll('[data-jt-c]'))) el.removeAttribute('data-jt-c');
}

/** One entry of the page's record channel, as it crosses to the collector. */
export type PageEntry =
  | { kind: 'action'; type: string; key: string | null; control: number | null; screen: number; text: string; title: string | null; ariaLabel: string | null; tag: string; url: string }
  | { kind: 'hit'; hitKind: string; sentence: string; frames: PageFrame[]; watch: unknown; step?: string; planned?: StoryHit['planned'] }
  | { kind: 'ran' };

/** The functions the document entered for the first time since the last batch, as `<file>#<name>`: for the record of the
 *  case (`RanRecord`, `story.ts`). It goes with a batch and is no entry of the case's log. */
export interface Met { kind: 'met'; functions: string[] }

/** A function of a marked file (`entered.ts`) the page ran. */
export type RanFunction = Omit<EnteredFunction, 'tells'> & { endLine: number };

/** An entry with the instant the page recorded it at, in milliseconds since the epoch. The machine's clock, not the
 *  page's, which a journey sets and a case may pause: it is what places an entry beside what this process recorded.
 *  `ran` is the functions the page entered since the entry before it that has some, each once. */
export type StampedEntry = PageEntry & { at: number; ran?: RanFunction[] };

/** A frame of a hit's stack as the browser has it, before any source map: the module's URL, and where in it. */
export interface PageFrame { url: string; line: number; column: number; fn: string | null }

/**
 * The init script: runs before the app in every document of the page.
 *
 * Actions — capture-phase listeners on the document record each trusted click,
 * change, submit and Enter / Escape / Space key with the control it landed on.
 *
 * Stories — `narrate`'s record channel is read by installing a collector on the
 * app's own module instance: a dev server serves a module at its URL, and a bundle
 * made for the run keeps this one at its own, so an `import()` of the calls' file by its path from the root (`calls`, which the
 * caller reads from the project, `project.ts`) resolves here to the instance the
 * app's own imports get. No hook in the app is needed. The import races the app's
 * module graph; the calls' file has no import of its own and an app has many
 * before its first render, so it wins. Whether it did is recorded: `window.__jt.narrate`
 * reads `'installed'` when the collector went in before `#root`, where the app
 * mounts, had a child, `'late'` otherwise, and `screen()` refuses a late one.
 *
 * A step of a case that tells a narrative (`told`) is recorded with its watch and its whole stack, and so are the
 * arrivals, the sections and the places of a plan it crosses: that is what a narrative's page draws. Any other case
 * records the causes and the steps alone, a step without its watch: a page render crosses hundreds of them.
 *
 * Where the server marks the app's files (`entered.ts`), every case records which functions the page entered at all,
 * each once a document (`Met`). A case that tells a narrative also records them again after each entry (`ran`), what a
 * watch enters left out, as its calls are. Both leave with the next action or hit, or alone when this process asks for
 * what is recorded and when the document goes.
 *
 * Entries are batched per task and pushed through the exposed binding
 * `__jtEmit`, so they survive a navigation. The batch leaves in a microtask: a timer of the page is on the clock a
 * case may have paused, and would keep a tap from this process until the next screen. Each entry carries the instant
 * it was made at (`StampedEntry`): the clock is read before the case's own is installed, so this script is added first.
 */
export function installRecorder({ selector, calls, told, entered }: { selector: string; calls: string; told: boolean; entered: string }): void {
  const w = window as unknown as {
    __jt?: { controls: WeakMap<Element, number>; screen: number; flush: () => void; narrate: 'pending' | 'installed' | string };
    __jtEmit?: (entries: string) => void;
  };
  if (w.__jt) return;
  const [origin, sinceOrigin] = [performance.timeOrigin, performance.now.bind(performance)];
  // The frames V8 keeps of a stack: ten unless told otherwise, the libraries' among them.
  if (told) (Error as unknown as { stackTraceLimit: number }).stackTraceLimit = 50;
  // Whether a watch is being computed: a call it crosses is this recorder's, and no step of the app.
  let reading = false;
  let ran: RanFunction[] = [];
  let met: string[] = [];
  let stretch = 1;
  const files = new Map<string, Array<{ of: RanFunction; met: boolean; stretch: number }>>();
  (window as unknown as Record<string, unknown>)[entered] = (file: string, table: Array<[fn: string, line: number, endLine: number, complexity: number]>) => {
    const functions = files.get(file) ?? table.map(([fn, line, endLine, complexity]) => ({ of: { file, fn, line, endLine, complexity }, met: false, stretch: 0 }));
    files.set(file, functions);
    return (index: number) => {
      const fn = functions[index];
      if (!fn.met) { fn.met = true; met.push(`${file}#${fn.of.fn}`); }
      if (!told || reading || fn.stretch === stretch) return;
      fn.stretch = stretch;
      ran.push(fn.of);
    };
  };
  let queue: unknown[] = [];
  let scheduled = false;
  const send = () => {
    scheduled = false;
    if (queue.length === 0 && met.length === 0) return;
    const batch = met.length > 0 ? [...queue, { kind: 'met', functions: met }] : queue;
    queue = [];
    met = [];
    // As one text: Playwright walks a value it is given field by field, four times on its way.
    w.__jtEmit?.(JSON.stringify(batch));
  };
  const push = (entry: Record<string, unknown>) => {
    queue.push({ ...entry, at: origin + sinceOrigin(), ...(ran.length > 0 ? { ran } : {}) });
    ran = [];
    stretch += 1;
    if (!scheduled) { scheduled = true; queueMicrotask(send); }
  };
  const flush = () => {
    if (ran.length > 0) push({ kind: 'ran' });
    send();
  };
  window.addEventListener('pagehide', flush);
  const jt = { controls: new WeakMap<Element, number>(), screen: 0, flush, narrate: 'pending' as string };
  w.__jt = jt;

  // Typing is one action, said at its first key: a field says `change` when it is left, after what the page did of the text.
  let typing: { field: EventTarget | null; screen: number } = { field: null, screen: 0 };
  const typed = new WeakSet<EventTarget>();
  for (const type of ['click', 'input', 'change', 'submit', 'keydown']) {
    document.addEventListener(type, (ev) => {
      if (!ev.isTrusted) return;
      if (type === 'input') {
        const field = ev.target;
        const holdsText = field instanceof HTMLTextAreaElement || (field instanceof HTMLInputElement && !['checkbox', 'radio', 'file'].includes(field.type));
        if (!holdsText || (typing.field === field && typing.screen === jt.screen)) return;
        typing = { field, screen: jt.screen };
        typed.add(field);
      } else if (type === 'change' && ev.target && typed.delete(ev.target)) return;
      const key = ev instanceof KeyboardEvent ? ev.key : null;
      if (type === 'keydown' && key !== 'Enter' && key !== 'Escape' && key !== ' ') return;
      if (type === 'click' || type === 'submit') typing = { field: null, screen: 0 };
      const target = ev.target instanceof Element ? ev.target : null;
      if (!target) return;
      // The stamped control the event landed in (a control, or a clickable-looking box), else the nearest control.
      let el: Element | null = target;
      while (el && !jt.controls.has(el)) el = el.parentElement;
      const control = el ?? target.closest(selector) ?? target;
      push({
        kind: 'action', type, key,
        control: jt.controls.get(control) ?? null,
        screen: jt.screen,
        text: (control as HTMLElement).innerText?.replace(/\s+/g, ' ').trim().slice(0, 120) ?? '',
        title: control.getAttribute('title'),
        ariaLabel: control.getAttribute('aria-label'),
        tag: control.localName,
        url: location.pathname + location.search + location.hash,
      });
    }, true);
  }

  const plain = (value: unknown, depth = 0): unknown => {
    if (value === null || value === undefined) return null;
    if (depth > 4) return '…';
    if (value instanceof Date) return value.toISOString();
    if (value instanceof Map) return Object.fromEntries(Array.from(value, ([k, v]) => [String(k), plain(v, depth + 1)]));
    if (value instanceof Set) return Array.from(value, (v) => plain(v, depth + 1));
    if (Array.isArray(value)) return value.slice(0, 50).map((v) => plain(v, depth + 1));
    if (typeof value === 'function') return '[function]';
    if (typeof value === 'object') return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, plain(v, depth + 1)]));
    return value;
  };

  interface CallSite { getFileName(): string | null; getLineNumber(): number | null; getColumnNumber(): number | null; getFunctionName(): string | null }
  /** The frames of a hit, as V8 has them: a formatted stack writes a method under its object's name. */
  const framesOf = (error: Error): Array<{ url: string; line: number; column: number; fn: string | null }> => {
    const v8 = Error as unknown as { prepareStackTrace?: (e: Error, sites: CallSite[]) => unknown };
    const installed = v8.prepareStackTrace;
    v8.prepareStackTrace = (_error, sites) => sites;
    try {
      return (error.stack as unknown as CallSite[]).map((s) => ({ url: s.getFileName() ?? '', line: s.getLineNumber() ?? 0, column: s.getColumnNumber() ?? 0, fn: s.getFunctionName() }));
    } finally {
      v8.prepareStackTrace = installed;
    }
  };

  // Built at run time: Playwright compiles this file to CommonJS, where a literal `import()` is a `require`.
  const load = new Function('url', 'return import(url)') as (url: string) => Promise<unknown>;
  type Hit = { kind: string; sentence: string; watch?: () => unknown; error: Error; step?: string; planned?: unknown };
  (load(`${location.origin}${calls}`) as Promise<never>).then((m: { installNarrateCollector: (c: (hit: Hit) => void) => void }) => {
    m.installNarrateCollector((hit) => {
      if (reading || (!told && hit.kind !== 'event' && hit.kind !== 'step')) return;
      let watch: unknown = null;
      if ((told || hit.kind === 'event') && hit.watch) {
        reading = true;
        try { watch = plain(hit.watch()); } catch (err) { watch = { error: err instanceof Error ? err.message : String(err) }; } finally { reading = false; }
      }
      push({
        kind: 'hit', hitKind: hit.kind, sentence: hit.sentence, frames: framesOf(hit.error), watch,
        ...(hit.step !== undefined ? { step: hit.step } : {}), ...(hit.planned ? { planned: hit.planned } : {}),
      });
    });
    jt.narrate = document.getElementById('root')?.childElementCount ? 'late' : 'installed';
  }, (err: unknown) => { jt.narrate = `failed: ${String(err)}`; });
}
