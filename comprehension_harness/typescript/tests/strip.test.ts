/**
 * The TypeScript stack's strip (`comprehension_harness/typescript/strip.ts`): what the archive of a feature
 * takes off one file.
 *
 * What is worth fencing: that a `built` statement goes with its line and its import and nothing else does, that
 * a title loses its tag and its rule and keeps its own escapes, that a planned screen goes from the options it
 * stands in, that another feature's marks stay, and that a call which cannot go alone is refused.
 */
import { describe, expect, it } from 'vitest';
import { stripTypeScript } from '../strip';

const strip = (text: string, file = 'src/a.ts') => stripTypeScript(file, text, 'demo');
const lines = (...l: string[]) => l.join('\n');

describe('a built call', () => {
  it('goes with its line and its own comment, and takes the import its file no longer uses', () => {
    const done = strip(lines(
      "import { built } from './narrate';",
      "import { other } from './other';",
      '',
      'export function cut(rows: number[]) {',
      "  /* @__PURE__ */ built('demo#cut:the-cut');",
      '  return other(rows);',
      '}',
      '',
    ));
    expect(done.text).toBe(lines(
      "import { other } from './other';",
      '',
      'export function cut(rows: number[]) {',
      '  return other(rows);',
      '}',
      '',
    ));
    expect(done.taken).toEqual([{ line: 5, kind: 'built', was: "built('demo#cut:the-cut')" }]);
  });

  it('leaves the other names of its import, wherever `built` stood among them', () => {
    const body = ['', 'function f() {', "  built('demo#cut:the-cut');", '  narrate("a");', '  event("b");', '}', ''];
    const kept = ['', 'function f() {', '  narrate("a");', '  event("b");', '}', ''];
    expect(strip(lines("import { built, narrate, event } from './narrate';", ...body)).text).toBe(lines("import { narrate, event } from './narrate';", ...kept));
    expect(strip(lines("import { narrate, built, event } from './narrate';", ...body)).text).toBe(lines("import { narrate, event } from './narrate';", ...kept));
    expect(strip(lines("import { narrate, event, built } from './narrate';", ...body)).text).toBe(lines("import { narrate, event } from './narrate';", ...kept));
    expect(strip(lines('import {', '  narrate,', '  built,', '  event,', "} from './narrate';", ...body)).text).toBe(lines('import {', '  narrate,', '  event,', "} from './narrate';", ...kept));
  });

  it('keeps the import while another feature\'s call stands in the file, and that call', () => {
    const done = strip(lines(
      "import { built } from './narrate';",
      'function f() {',
      "  /* @__PURE__ */ built('demo#cut:the-cut');",
      "  /* @__PURE__ */ built('other-demo#cut:the-cut');",
      "  /* @__PURE__ */ built('demolition#cut:the-cut');",
      '}',
    ));
    expect(done.text).toBe(lines(
      "import { built } from './narrate';",
      'function f() {',
      "  /* @__PURE__ */ built('other-demo#cut:the-cut');",
      "  /* @__PURE__ */ built('demolition#cut:the-cut');",
      '}',
    ));
  });

  it('leaves one blank line where the call stood between two', () => {
    const done = strip(lines('function f() {', '  const a = 1;', '', "  built('demo#cut:the-cut');", '', '  return a;', '}'));
    expect(done.text).toBe(lines('function f() {', '  const a = 1;', '', '  return a;', '}'));
  });

  it('keeps the comment above the call: it speaks of the code under it', () => {
    const done = strip(lines('function f() {', '  // The second cut.', "  /* @__PURE__ */ built('demo#cut:second-cut');", '  return 1;', '}'));
    expect(done.text).toBe(lines('function f() {', '  // The second cut.', '  return 1;', '}'));
  });

  it('refuses a call that is no statement of a block, or shares its line, naming the line', () => {
    expect(() => strip(lines('function f(on: boolean) {', "  if (on) built('demo#cut:the-cut');", '}'))).toThrow("src/a.ts:2 — built('demo#cut:the-cut') is no statement of a block");
    expect(() => strip(lines("const f = () => built('demo#cut:the-cut');"))).toThrow('src/a.ts:1');
    expect(() => strip(lines('function f() {', "  built('demo#cut:the-cut'); return 1;", '}'))).toThrow("src/a.ts:2 — built('demo#cut:the-cut') shares its line with other code");
  });
});

describe('a test title', () => {
  it('loses its tag and its rule, under every way a test is declared, and keeps its own escapes', () => {
    const done = strip(lines(
      "it('demo#cut: keeps the reader\\'s order [reading-order]', () => {});",
      "it.each([1, 2])('demo#cut: holds at %i', () => {});",
      'test(`demo#cut: reads a "quoted" word`, () => {});',
      "reproduction('demo#cut: fails today [the-rule]', () => {});",
      "it('demo#cut: says [not a rule]', () => {});",
    ), 'tests/a.test.ts');
    expect(done.text).toBe(lines(
      "it('keeps the reader\\'s order', () => {});",
      "it.each([1, 2])('holds at %i', () => {});",
      'test(`reads a "quoted" word`, () => {});',
      "reproduction('fails today', () => {});",
      "it('says [not a rule]', () => {});",
    ));
    expect(done.taken.map((t) => [t.line, t.kind])).toEqual([[1, 'title'], [2, 'title'], [3, 'title'], [4, 'title'], [5, 'title']]);
    expect(done.taken[0].was).toBe("demo#cut: keeps the reader's order [reading-order]");
  });

  it('is left alone under another feature\'s tag, with no tag, and where the tag is no title', () => {
    const text = lines(
      "it('other-demo#cut: a title [rule]', () => {});",
      "it('a title that names demo#cut: in passing', () => {});",
      "describe('demo#cut: a group', () => {});",
      "const title = 'demo#cut: a string';",
    );
    expect(strip(text, 'tests/a.test.ts')).toEqual({ text, taken: [] });
  });
});

describe('a planned screen', () => {
  it('goes from the options of its screen, whether the feature is written there or held by a constant', () => {
    const screen = (feature: string) => lines(
      "const FEATURE = 'demo';",
      "await screen(page, 'card', {",
      "  why: 'The card.',",
      '  planned: {',
      `    feature: ${feature},`,
      "    mockup: 'specs/features/demo/mockups/card.html',",
      "    what: 'A fourth row.',",
      '  },',
      '});',
    );
    const kept = lines("const FEATURE = 'demo';", "await screen(page, 'card', {", "  why: 'The card.',", '});');
    expect(strip(screen("'demo'"), 'tests/e2e/a.spec.ts').text).toBe(kept);
    const done = strip(screen('FEATURE'), 'tests/e2e/a.spec.ts');
    expect(done.text).toBe(kept);
    expect(done.taken).toEqual([{ line: 4, kind: 'screen', was: "planned: { feature: 'demo', … }" }]);
  });

  it('goes from options written on one line, and another feature\'s stays', () => {
    expect(strip("screen(page, 'card', { why: 'w', planned: { feature: 'demo', mockup: 'm', what: 'x' } });", 'tests/e2e/a.spec.ts').text).toBe("screen(page, 'card', { why: 'w' });");
    const other = "screen(page, 'card', { why: 'w', planned: { feature: 'other-demo', mockup: 'specs/features/demo/m.html', what: 'x' } });";
    expect(strip(other, 'tests/e2e/a.spec.ts')).toEqual({ text: other, taken: [] });
  });
});

describe('a new screen', () => {
  const journey = (feature: string) => lines(
    "import { journey, plannedScreen } from './journey';",
    "journey('Pay', intent, () => {",
    "  todo('other-demo', 'card', 'a title');",
    `  plannedScreen('${feature}', 'typed', {`,
    "    from: 'card', by: 'types', what: 'The balance.', mockup: 'specs/features/demo/mockups/typed.html',",
    '  });',
    '});',
  );

  it('goes with its lines, and its import with the last one', () => {
    const done = strip(journey('demo'), 'tests/e2e/a.spec.ts');
    expect(done.text).toBe(lines("import { journey } from './journey';", "journey('Pay', intent, () => {", "  todo('other-demo', 'card', 'a title');", '});'));
    expect(done.taken).toEqual([{ line: 4, kind: 'screen', was: "plannedScreen('demo', 'typed', …)" }]);
  });

  it('stays when it is another feature\'s', () => {
    expect(strip(journey('other-demo'), 'tests/e2e/a.spec.ts')).toEqual({ text: journey('other-demo'), taken: [] });
  });
});

describe('a file the stack does not read', () => {
  it('comes back as it is', () => {
    const text = "-- demo#cut: built('demo#cut:the-cut')\n";
    expect(stripTypeScript('db/001.sql', text, 'demo')).toEqual({ text, taken: [] });
  });
});
