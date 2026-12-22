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
  | { kind: 'hit'; hitKind: string; sentence: string; stack: string; watch: unknown };

/**
 * The init script: runs before the app in every document of the page.
 *
 * Actions — capture-phase listeners on the document record each trusted click,
 * change, submit and Enter / Escape / Space key with the control it landed on.
 *
 * Stories — `narrate`'s record channel is read by installing a collector on the
 * app's own module instance: under the Vite dev server a module is its URL, so
 * an `import()` of the calls' file by its path from the root (`calls`, which the
 * caller reads from the project, `project.ts`) resolves here to the instance the
 * app's own imports get. No hook in the app is needed. The import races the app's
 * module graph; the calls' file has no import of its own and an app has many
 * before its first render, so it wins. Whether it did is recorded: `window.__jt.narrate`
 * reads `'installed'` when the collector went in before `#root`, where the app
 * mounts, had a child, `'late'` otherwise, and `screen()` refuses a late one.
 *
 * Entries are batched per task and pushed through the exposed binding
 * `__jtEmit`, so they survive a navigation.
 */
export function installRecorder({ selector, calls }: { selector: string; calls: string }): void {
  const w = window as unknown as {
    __jt?: { controls: WeakMap<Element, number>; screen: number; flush: () => void; narrate: 'pending' | 'installed' | string };
    __jtEmit?: (entries: unknown[]) => void;
  };
  if (w.__jt) return;
  let queue: unknown[] = [];
  let scheduled = false;
  const flush = () => {
    scheduled = false;
    if (queue.length === 0) return;
    const batch = queue;
    queue = [];
    w.__jtEmit?.(batch);
  };
  const push = (entry: unknown) => {
    queue.push(entry);
    if (!scheduled) { scheduled = true; setTimeout(flush, 0); }
  };
  const jt = { controls: new WeakMap<Element, number>(), screen: 0, flush, narrate: 'pending' as string };
  w.__jt = jt;

  for (const type of ['click', 'change', 'submit', 'keydown']) {
    document.addEventListener(type, (ev) => {
      if (!ev.isTrusted) return;
      const key = ev instanceof KeyboardEvent ? ev.key : null;
      if (type === 'keydown' && key !== 'Enter' && key !== 'Escape' && key !== ' ') return;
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

  // Built at run time: Playwright compiles this file to CommonJS, where a literal `import()` is a `require`.
  const load = new Function('url', 'return import(url)') as (url: string) => Promise<unknown>;
  (load(`${location.origin}${calls}`) as Promise<never>).then((m: { installNarrateCollector: (c: (hit: { kind: string; sentence: string; watch?: () => unknown; error: Error }) => void) => void }) => {
    // Whether a watch is being computed: a call it crosses is this recorder's, and no step of the app.
    let reading = false;
    m.installNarrateCollector((hit) => {
      if (reading) return;
      // A journey tells causes and steps. An arrival is drawn by a narrative page alone, for the step that needs it,
      // and a place of a plan by the plan's.
      if (hit.kind !== 'event' && hit.kind !== 'step') return;
      // The watch is read for causes only: a step's watch is the narrative page's subject, and a page
      // render crosses hundreds of them.
      let watch: unknown = null;
      if (hit.kind === 'event' && hit.watch) {
        reading = true;
        try { watch = plain(hit.watch()); } catch (err) { watch = { error: String(err) }; } finally { reading = false; }
      }
      push({ kind: 'hit', hitKind: hit.kind, sentence: hit.sentence, stack: hit.error.stack ?? '', watch });
    });
    jt.narrate = document.getElementById('root')?.childElementCount ? 'late' : 'installed';
  }, (err: unknown) => { jt.narrate = `failed: ${String(err)}`; });
}
