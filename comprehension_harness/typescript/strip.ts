/**
 * The TypeScript stack's strip: `Stack.strip` (`comprehension_harness/stack.ts`), what the archive of a feature
 * takes off one file, on the TypeScript parser. It is the stack's, not the tools': it knows that a built
 * place is a `built('<feature>#<slug>:<place>')` statement of the calls' file (`narrate.ts`), that a test's title is the
 * first argument of `it(…)`, `test(…)` or `reproduction(…)`, and that a journey's planned screen is the
 * `planned: { feature, mockup, what }` entry of the options `screen(…)` takes, or a `plannedScreen('<feature>', …)`
 * statement for a screen it adds (`journey.ts`).
 *
 * Three things go, by their node and never by a pattern over the text:
 *  - each `built` statement of the feature, with the line it stands on; its import goes with the last call of
 *    the file, and so does `plannedScreen`'s;
 *  - the tag and the `[rule]` of each test titled `<feature>#<slug>: <title> [<rule-slug>]`, which leaves `<title>`
 *    (`RULE_SUFFIX` of the contract: a bracket holding anything but a slug is the title's own words, and stays);
 *  - each planned screen that names the feature, the entry of a changed one and the statement of a new one.
 *
 * A `built` call that is no statement of a block (an expression's operand, the only body of an `if`) is refused
 * with its line: taking it off would change what the code does.
 */
import ts from 'typescript';
import { KEBAB, RULE_SUFFIX, type Stripped } from '../stack';
import { isReproduction, runs } from './titles';

const SCRIPT = /\.[cm]?[jt]sx?$/;
const escaped = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

interface Edit { start: number; end: number; put: string }

/** The whole lines a stretch stands on, when nothing else is on them: from the start of its first line to
 *  the start of the line after its last. Null when other text shares a line with it. */
function wholeLines(text: string, start: number, end: number): { start: number; end: number } | null {
  let from = start;
  while (from > 0 && text[from - 1] !== '\n') from -= 1;
  let to = end;
  while (to < text.length && text[to] !== '\n') to += 1;
  if (text.slice(from, start).trim() !== '' || text.slice(end, to).trim() !== '') return null;
  return { start: from, end: Math.min(to + 1, text.length) };
}

/** A stretch of whole lines, and the blank line under it when one stands over it too: taking the lines off
 *  leaves one blank line where there were two around them. */
function withItsBlank(text: string, lines: { start: number; end: number }): { start: number; end: number } {
  const before = text.slice(0, lines.start);
  const blankAbove = lines.start === 0 || /\n[ \t]*\n$/.test(before);
  const under = /^[ \t]*\n/.exec(text.slice(lines.end));
  return blankAbove && under ? { start: lines.start, end: lines.end + under[0].length } : lines;
}

/** One element of a list written between separators (an import's names, an object's entries): its lines when it
 *  has them to itself, else the element with the separator that parts it from its neighbour. */
function listElement(text: string, sf: ts.SourceFile, elements: ts.NodeArray<ts.Node>, element: ts.Node): { start: number; end: number } {
  const start = element.getStart(sf);
  let end = element.getEnd();
  const comma = /^[ \t]*,/.exec(text.slice(end));
  if (comma) end += comma[0].length;
  const lines = wholeLines(text, start, end);
  if (lines) return lines;
  const i = elements.indexOf(element);
  const next = elements[i + 1];
  if (next) return { start, end: next.getStart(sf) };
  const previous = elements[i - 1];
  return previous ? { start: previous.getEnd(), end: element.getEnd() } : { start, end };
}

export function stripTypeScript(file: string, text: string, feature: string): Stripped {
  if (!SCRIPT.test(file) || !text.includes(feature)) return { text, taken: [] };
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const lineOf = (pos: number) => sf.getLineAndCharacterOfPosition(pos).line + 1;
  const builtTag = new RegExp(`^${escaped(feature)}#${KEBAB}:${KEBAB}$`);
  const titleTag = new RegExp(`^${escaped(feature)}#${KEBAB}:\\s*`);
  const constants = new Map<string, string>();
  const edits: Edit[] = [];
  const taken: Stripped['taken'] = [];
  // The two calls that go whole, each with its import once no use of it is left.
  const calls = new Map(['built', 'plannedScreen'].map((name) => [name, { gone: new Set<ts.Node>(), elsewhere: false, import: null as ts.ImportSpecifier | null }]));
  const nameOf = (node: ts.Expression | undefined) => (node && ts.isStringLiteralLike(node) ? node.text : node && ts.isIdentifier(node) ? constants.get(node.text) : undefined);

  const visit = (node: ts.Node): void => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer && ts.isStringLiteralLike(node.initializer)) constants.set(node.name.text, node.initializer.text);
    if (ts.isImportSpecifier(node) && node.propertyName === undefined && calls.has(node.name.text)) calls.get(node.name.text)!.import = node;
    if (ts.isCallExpression(node)) {
      const first = node.arguments[0];
      // A built place of the feature: the statement goes, with its line.
      const built = ts.isIdentifier(node.expression) && node.expression.text === 'built' && first && ts.isStringLiteralLike(first) && builtTag.test(first.text);
      // A screen the feature adds: the same.
      const added = ts.isIdentifier(node.expression) && node.expression.text === 'plannedScreen' && nameOf(first) === feature;
      if (built || added) {
        const said = built ? `built('${first.text}')` : `plannedScreen('${feature}', '${nameOf(node.arguments[1]) ?? '…'}', …)`;
        const statement = node.parent;
        const where = `${file}:${lineOf(node.getStart(sf))}`;
        if (!ts.isExpressionStatement(statement) || !(ts.isBlock(statement.parent) || ts.isSourceFile(statement.parent) || ts.isCaseClause(statement.parent) || ts.isDefaultClause(statement.parent))) {
          throw new Error(`comprehension-strip: ${where} — ${said} is no statement of a block: taking it off would change the code around it. Take it off by hand`);
        }
        // The statement's own comment, `/* @__PURE__ */`, opens the stretch.
        const comments = ts.getLeadingCommentRanges(text, statement.getFullStart()) ?? [];
        const own = comments.filter((c) => lineOf(c.pos) === lineOf(statement.getStart(sf)));
        const start = own.length ? own[0].pos : statement.getStart(sf);
        const lines = wholeLines(text, start, statement.getEnd());
        if (!lines) throw new Error(`comprehension-strip: ${where} — ${said} shares its line with other code. Take it off by hand`);
        edits.push({ ...withItsBlank(text, lines), put: '' });
        taken.push({ line: lineOf(node.getStart(sf)), kind: built ? 'built' : 'screen', was: said });
        calls.get(built ? 'built' : 'plannedScreen')!.gone.add(node.expression);
      }
      // A test of the feature: its title loses the tag and the rule.
      if (first && ts.isStringLiteralLike(first) && titleTag.test(first.text) && (runs(node.expression) || isReproduction(node.expression))) {
        const from = first.getStart(sf) + 1;
        const to = first.getEnd() - 1;
        const written = text.slice(from, to);
        const bare = written.replace(titleTag, '').replace(RULE_SUFFIX, '');
        edits.push({ start: from, end: to, put: bare });
        taken.push({ line: lineOf(first.getStart(sf)), kind: 'title', was: first.text });
      }
    }
    // A planned screen of the feature: the entry goes from the options it stands in.
    if (ts.isPropertyAssignment(node) && ts.isIdentifier(node.name) && node.name.text === 'planned' && ts.isObjectLiteralExpression(node.initializer) && ts.isObjectLiteralExpression(node.parent)) {
      const named = node.initializer.properties.find((p): p is ts.PropertyAssignment => ts.isPropertyAssignment(p) && ts.isIdentifier(p.name) && p.name.text === 'feature');
      if (nameOf(named?.initializer) === feature) {
        edits.push({ ...listElement(text, sf, node.parent.properties, node), put: '' });
        taken.push({ line: lineOf(node.getStart(sf)), kind: 'screen', was: `planned: { feature: '${feature}', … }` });
        return;
      }
    }
    // Another use of a call keeps its import: a call of another feature, the function handed on.
    const call = ts.isIdentifier(node) ? calls.get(node.text) : undefined;
    if (call && !call.gone.has(node) && !ts.isImportSpecifier(node.parent)
      && !(ts.isPropertyAccessExpression(node.parent) && node.parent.name === node) && !(ts.isPropertyAssignment(node.parent) && node.parent.name === node)) call.elsewhere = true;
    ts.forEachChild(node, visit);
  };
  visit(sf);

  for (const { gone, elsewhere, import: specifier } of calls.values()) {
    if (gone.size === 0 || elsewhere || !specifier) continue;
    const names = specifier.parent;
    const declaration = names.parent.parent;
    const alone = names.elements.length === 1 && declaration.importClause?.name === undefined;
    const whole = alone ? wholeLines(text, declaration.getStart(sf), declaration.getEnd()) : null;
    edits.push({ ...(whole ?? listElement(text, sf, names.elements, specifier)), put: '' });
  }

  edits.sort((a, b) => b.start - a.start);
  let out = text;
  let floor = Infinity;
  for (const edit of edits) {
    if (edit.end > floor) throw new Error(`comprehension-strip: ${file} — two of the stretches to take off overlap at line ${lineOf(edit.start)}`);
    out = out.slice(0, edit.start) + edit.put + out.slice(edit.end);
    floor = edit.start;
  }
  return { text: out, taken: taken.sort((a, b) => a.line - b.line) };
}
