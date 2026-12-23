/**
 * The TypeScript stack's controls: `Stack.controls` (`comprehension_harness/stack.ts`), the elements of a JSX
 * file a plan can name, on the TypeScript parser. Nothing is evaluated: a label is what the source writes, and
 * one that depends on a value is not settled.
 */
import { parseFragment } from 'parse5';
import ts from 'typescript';
import type { ScreenControl } from '../stack';

/** What the source writes in a stretch of JSX. `whole` is its text when nothing in it varies, null otherwise. */
interface Written { whole: string | null; texts: string[] }

const NOTHING: Written = { whole: '', texts: [] };
const tidy = (text: string) => text.replace(/\s+/g, ' ').trim();
/** JSX leaves the entities of a text and of a quoted attribute to be decoded, by HTML's names. */
const decoded = (text: string) => parseFragment(text.replaceAll('<', '&lt;')).childNodes.map((n) => ('value' in n ? n.value : '')).join('');

function literal(text: string): Written {
  const whole = tidy(text);
  return { whole, texts: whole ? [whole] : [] };
}

function together(parts: Written[]): Written {
  const whole = parts.some((p) => p.whole === null) ? null : tidy(parts.map((p) => p.whole).join(' '));
  return { whole, texts: [...new Set([...(whole ? [whole] : []), ...parts.flatMap((p) => p.texts)])] };
}

const varying = (parts: Written[]): Written => ({ whole: null, texts: [...new Set(parts.flatMap((p) => p.texts))] });

function attribute(tag: ts.JsxOpeningLikeElement, name: string): ts.JsxAttribute | undefined {
  return tag.attributes.properties.find((p): p is ts.JsxAttribute => ts.isJsxAttribute(p) && p.name.getText() === name);
}

function attributeText(tag: ts.JsxOpeningLikeElement, name: string): Written {
  const value = attribute(tag, name)?.initializer;
  if (!value) return NOTHING;
  return ts.isStringLiteral(value) ? literal(decoded(value.text)) : written(value);
}

/** Whether an attribute is there and not switched off: `hidden`, `aria-hidden="true"`, `aria-hidden={true}`. */
function isOn(tag: ts.JsxOpeningLikeElement, name: string): boolean {
  const found = attribute(tag, name);
  if (!found) return false;
  const value = found.initializer;
  if (!value) return true;
  return ts.isStringLiteral(value) ? value.text !== 'false' : ts.isJsxExpression(value) && value.expression?.kind === ts.SyntaxKind.TrueKeyword;
}

function written(node: ts.Node): Written {
  if (ts.isJsxText(node)) return literal(decoded(node.text));
  if (ts.isStringLiteralLike(node) || ts.isNumericLiteral(node)) return literal(node.text);
  if (ts.isJsxExpression(node)) return node.expression ? written(node.expression) : NOTHING;
  if (ts.isParenthesizedExpression(node)) return written(node.expression);
  if (ts.isConditionalExpression(node)) return varying([written(node.whenTrue), written(node.whenFalse)]);
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) return varying([written(node.right)]);
  if (ts.isJsxFragment(node)) return together(node.children.map(written));
  if (ts.isJsxElement(node)) return isOn(node.openingElement, 'aria-hidden') || isOn(node.openingElement, 'hidden') ? NOTHING : together(node.children.map(written));
  if (ts.isJsxSelfClosingElement(node) || [ts.SyntaxKind.NullKeyword, ts.SyntaxKind.TrueKeyword, ts.SyntaxKind.FalseKeyword].includes(node.kind)) return NOTHING;
  return { whole: null, texts: [] };
}

/** What names the control on screen: its text, or its `aria-label` when what it shows has no word (an icon). */
function labelOf(tag: ts.JsxOpeningLikeElement): Pick<ScreenControl, 'label' | 'texts'> {
  const inside = ts.isJsxOpeningElement(tag) ? together(tag.parent.children.map(written)) : NOTHING;
  const spoken = attributeText(tag, 'aria-label');
  const shown = inside.whole === null || /\p{L}/u.test(inside.whole) ? inside : spoken;
  return { label: isOn(tag, 'aria-hidden') ? null : shown.whole || null, texts: [...new Set([...inside.texts, ...spoken.texts])] };
}

export function jsxControls(file: string, text: string): ScreenControl[] | null {
  if (!/\.[jt]sx$/.test(file)) return null;
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const found: ScreenControl[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isJsxOpeningLikeElement(node)) {
      const ids = ['id', 'data-testid'].flatMap((name) => attributeText(node, name).whole || []);
      const action = attributeText(node, 'data-action').whole || undefined;
      if (ids.length || action) {
        const at = sf.getLineAndCharacterOfPosition(node.getStart(sf));
        found.push({ ids, action, ...labelOf(node), line: at.line + 1, column: at.character + 1 });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return found;
}
