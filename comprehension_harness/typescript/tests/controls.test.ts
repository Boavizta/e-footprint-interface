/**
 * The TypeScript stack's controls (`comprehension_harness/typescript/controls.ts`).
 *
 * What is worth fencing: that a label is what the learner of the screen reads, that one depending on a value is
 * never settled by a guess, and that the texts it can show are there for the configuration to pick from.
 */
import { describe, expect, it } from 'vitest';
import { readReferences, type ReviewSettings } from '../../review-references';
import { jsxControls } from '../controls';

const only = (jsx: string) => {
  const found = jsxControls('a.tsx', `const a = ${jsx};`)!;
  expect(found).toHaveLength(1);
  return found[0];
};

describe('the controls of a JSX screen', () => {
  it('gives an id, a test id and an action, with where the opening tag starts', () => {
    expect(jsxControls('a.tsx', 'const a = (\n  <div>\n    <button id="x" data-testid="y" data-action="z">Go</button>\n    <p>None</p>\n  </div>\n);'))
      .toEqual([{ ids: ['x', 'y'], action: 'z', label: 'Go', texts: ['Go'], line: 3, column: 5 }]);
    expect(only('<b id="x" data-testid={`row-${n}`}>Go</b>').ids).toEqual(['x']);
  });

  it('reads nested text, entities and comments, and skips what is hidden', () => {
    expect(only('<b id="x">{/* why */}<i>Save &amp;</i> <span aria-hidden="true">▾</span><em hidden>no</em>{\'close\'}</b>').label).toBe('Save & close');
    expect(only('<b id="x"><span aria-hidden={false}>Kept</span></b>').label).toBe('Kept');
  });

  it('names an icon by its aria-label, and a control with words by its words', () => {
    expect(only('<b id="x" aria-label="Play all"><svg><path d="" /></svg></b>').label).toBe('Play all');
    expect(only('<b id="x" aria-label="Dismiss">✕</b>').label).toBe('Dismiss');
    expect(only('<b id="x" aria-label="Join with the one above">⊕ join</b>').label).toBe('⊕ join');
    expect(only('<input id="x" aria-label="Search" />').label).toBe('Search');
  });

  it.each([
    ['{busy ? "Sending…" : "Send"}', ['Sending…', 'Send']],
    ['＋ {busy ? "Creating…" : "New"}', ['＋', 'Creating…', 'New']],
    ['Go {fast && "fast"}', ['Go', 'fast']],
    ['Send {amount}', ['Send']],
    ['{label}', []],
  ])('settles no label that varies, and gives its texts: %s', (inside, texts) => {
    expect(only(`<b id="x">${inside}</b>`)).toMatchObject({ label: null, texts });
  });

  it('leaves a file that is no JSX to the tools', () => {
    expect(jsxControls('menu.html', '<b id="x">Go</b>')).toBeNull();
  });

  it('is read by the review references, a varying label by the name that picks one of its texts', () => {
    const source = '<><b data-testid="add">Add</b><b data-testid="send">{busy ? "Sending…" : "Send"}</b></>';
    const refs = (name?: string) => {
      const settings: ReviewSettings = { controls: { 'ui:add': { templates: { Phone: 'a.tsx' } }, 'ui:send': { name, templates: { Phone: 'a.tsx' } } } };
      return readReferences(settings, { read: () => source, controls: jsxControls });
    };
    expect(refs('Send').issues).toEqual([]);
    expect(refs('Send').controls.get('ui:send')?.targets).toEqual([{ file: 'a.tsx', surface: 'Phone', label: 'Send', line: 1, column: 31 }]);
    expect(refs().issues).toEqual(['a.tsx — [[ui:send]] (Phone) has no single static label; its texts: "Sending…", "Send"']);
    expect(refs('Post').issues[0]).toContain('never shows "Post"');
    expect(refs().controls.get('ui:add')?.name).toBe('Add');
  });
});
