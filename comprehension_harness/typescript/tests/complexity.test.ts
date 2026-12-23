/**
 * The measure of a function (`complexity.ts`): the points SonarSource's definition gives, whose they are, and what
 * a function is called. The scores of a whole project were compared once with SonarSource's own rule.
 */
import { describe, expect, it } from 'vitest';
import { measure } from '../complexity';

const scores = (text: string) => measure('demo.tsx', text).functions.map((f) => [f.fn, f.complexity]);

describe('the complexity of a function', () => {
  it.each([
    ['an if, its else if and its else', 'if (a) b(); else if (c) d(); else e();', 3],
    ['a branch in a loop, one level in', 'for (const x of a) if (x) b();', 3],
    ['a switch once, whatever its cases', 'switch (a) { case 1: b(); break; case 2: c(); }', 1],
    ['a catch, and nothing for its try', 'try { a(); } catch { if (b) c(); }', 3],
    ['a run of one operator once, and another run', 'return a && b && c || d;', 2],
    ['a ternary in a ternary', 'return a ? b : c ? d : e;', 3],
    ['a jump to a label', 'out: while (a) { break out; }', 2],
    ['an inline callback, one level in', 'return a.map((x) => (x ? 1 : 2));', 2],
    ['nothing for what JSX shows on a condition', 'return <p>{a && <b/>}</p>;', 0],
    ['a run before what JSX shows', 'return <p>{a && b && <b/>}</p>;', 1],
  ])('counts %s', (_, body, points) => {
    expect(scores(`function f() { ${body} }`)).toEqual([['f', points]]);
  });

  it('is its own: a named function, a hook\'s callback and a handler inside it each hold their points, from no nesting', () => {
    expect(scores(`
      const Basket = memo(() => {
        if (a) { const pay = () => { if (b) c(); }; }
        useEffect(() => { if (d) e(); }, []);
        useEffect(() => { if (d) { if (e) f(); } }, []);
        return <button onClick={() => (g ? h() : i())}/>;
      });
      class Till { open() { return a ?? b; } }
      listen((event) => { if (event) j(); });
    `)).toEqual([
      ['Basket', 1], ['pay', 1], ['useEffect in Basket', 1], ['useEffect in Basket (2)', 3], ['onClick in Basket', 1],
      ['Till.open', 0], ['callback of listen', 1],
    ]);
  });
});
