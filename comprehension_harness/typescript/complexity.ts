/**
 * How hard each function of a file is to read: its cognitive complexity, as SonarSource defines it ("Cognitive
 * Complexity", G. A. Campbell). One point for each break in the flow (`if`, `else`, a ternary, a `switch`, a loop,
 * a `catch`, a labelled jump, a run of one logical operator), and one more for each level an `if`, a ternary, a
 * `switch`, a loop or a `catch` is nested in.
 *
 * A function here is one a reader meets on its own: one with a name, a hook's callback, a handler given to an
 * element. An inline callback (`rows.map((row) => …)`) is read where it stands, so its points are its owner's, one
 * level deeper. Each point is one function's alone: the complexity of several functions is their sum.
 *
 * `bodies` is where each function starts to run, an inline callback's under its owner's index: what `entered.ts`
 * marks.
 */
import ts from 'typescript';

export interface MeasuredFunction {
  /** Its name, unique in the file: a second one of the same name is "<name> (2)". A hook's callback or a handler
   *  is told with the function it is in: "useEffect in Basket". */
  fn: string;
  line: number;
  endLine: number;
  complexity: number;
}

export interface Measured {
  functions: MeasuredFunction[];
  /** The start of each body, and for the body of `() => value`, its end. */
  bodies: Array<{ of: number; start: number; end?: number }>;
}

/** A call whose callback a reader meets on its own, and one that only wraps the function a variable names. */
const HOOK = /^use[A-Z]/;
const WRAPPER = /^(?:use[A-Z]\w*|memo|forwardRef)$/;

const isAnd = (kind: ts.SyntaxKind) => kind === ts.SyntaxKind.AmpersandAmpersandToken;
const isLogic = (n: ts.Node): n is ts.BinaryExpression =>
  ts.isBinaryExpression(n) && (isAnd(n.operatorToken.kind) || n.operatorToken.kind === ts.SyntaxKind.BarBarToken);

/** The node a function or an expression is used by, past what only wraps it. */
function user(node: ts.Node): ts.Node {
  let up = node.parent;
  while (ts.isParenthesizedExpression(up) || ts.isAsExpression(up) || ts.isSatisfiesExpression(up)) up = up.parent;
  return up;
}

const callee = (call: ts.CallExpression): string =>
  ts.isIdentifier(call.expression) ? call.expression.text : ts.isPropertyAccessExpression(call.expression) ? call.expression.name.text : 'a call';

/** What a reader calls a function; `within` for a name that says little without the function around it. Null for an
 *  inline callback. */
function named(fn: ts.FunctionLikeDeclaration): { name: string; within?: true } | null {
  const ofClass = ts.isClassLike(fn.parent) && fn.parent.name ? `${fn.parent.name.text}.` : '';
  if (ts.isConstructorDeclaration(fn)) return { name: `${ofClass}constructor` };
  if (fn.name) return { name: `${ofClass}${fn.name.getText()}` };
  let by = user(fn);
  let hook: string | null = null;
  while (ts.isCallExpression(by) && WRAPPER.test(callee(by))) {
    if (HOOK.test(callee(by))) hook ??= callee(by);
    by = user(by);
  }
  if (ts.isVariableDeclaration(by) || ts.isPropertyDeclaration(by) || ts.isPropertyAssignment(by)) return { name: by.name.getText() };
  if (ts.isBinaryExpression(by) && by.operatorToken.kind === ts.SyntaxKind.EqualsToken) return { name: by.left.getText() };
  if (ts.isJsxExpression(by) && ts.isJsxAttribute(by.parent)) return { name: by.parent.name.getText(), within: true };
  return hook === null ? null : { name: hook, within: true };
}

export function measure(file: string, text: string): Measured {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, /x$/.test(file) ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const lineAt = (pos: number) => source.getLineAndCharacterOfPosition(pos).line + 1;
  const functions: MeasuredFunction[] = [];
  const bodies: Measured['bodies'] = [];
  const met = new Map<string, number>();
  const add = (owner: number | null, points: number) => { if (owner !== null) functions[owner].complexity += points; };

  function enter(fn: ts.FunctionLikeDeclaration, owner: number | null, nesting: number): void {
    const name = named(fn);
    let of = owner;
    let inner = nesting + 1;
    if (name !== null || of === null) {
      const by = user(fn);
      const said = name === null ? (ts.isCallExpression(by) ? `callback of ${callee(by)}` : '(anonymous)')
        : name.within && owner !== null ? `${name.name} in ${functions[owner].fn}` : name.name;
      const times = (met.get(said) ?? 0) + 1;
      met.set(said, times);
      of = functions.push({ fn: times === 1 ? said : `${said} (${times})`, line: lineAt(fn.getStart()), endLine: lineAt(fn.getEnd()), complexity: 0 }) - 1;
      inner = 0;
    }
    const body = fn.body!;
    bodies.push(ts.isBlock(body) ? { of, start: body.getStart() + 1 } : { of, start: body.getStart(), end: body.getEnd() });
    for (const parameter of fn.parameters) visit(parameter, of, inner);
    visit(body, of, inner);
  }

  function visit(n: ts.Node, owner: number | null, nesting: number): void {
    const go = (child: ts.Node | undefined, deeper = 0) => { if (child) visit(child, owner, nesting + deeper); };
    if (ts.isFunctionLike(n)) {
      if ((n as ts.FunctionLikeDeclaration).body) enter(n as ts.FunctionLikeDeclaration, owner, nesting);
      return;
    }
    if (ts.isIfStatement(n)) {
      add(owner, ts.isIfStatement(n.parent) && n.parent.elseStatement === n ? 1 : 1 + nesting);
      go(n.expression);
      go(n.thenStatement, 1);
      if (!n.elseStatement) return;
      if (ts.isIfStatement(n.elseStatement)) return go(n.elseStatement);
      add(owner, 1);
      return go(n.elseStatement, 1);
    }
    if (ts.isConditionalExpression(n)) {
      add(owner, 1 + nesting);
      go(n.condition);
      go(n.whenTrue, 1);
      return go(n.whenFalse, 1);
    }
    if (ts.isIterationStatement(n, false)) {
      add(owner, 1 + nesting);
      return ts.forEachChild(n, (child) => go(child, child === n.statement ? 1 : 0));
    }
    if (ts.isSwitchStatement(n)) {
      add(owner, 1 + nesting);
      go(n.expression);
      return go(n.caseBlock, 1);
    }
    if (ts.isCatchClause(n)) {
      add(owner, 1 + nesting);
      return go(n.block, 1);
    }
    if ((ts.isBreakStatement(n) || ts.isContinueStatement(n)) && n.label) add(owner, 1);
    if (isLogic(n)) {
      const by = user(n);
      const goesOn = isLogic(by) && by.operatorToken.kind === n.operatorToken.kind;
      // `{shown && <Row/>}` is how JSX writes what it shows: no point, as SonarSource has it, but for a run before it.
      const shows = ts.isJsxExpression(by) && isAnd(n.operatorToken.kind) && !(isLogic(n.left) && isAnd(n.left.operatorToken.kind));
      if (!goesOn && !shows) add(owner, 1);
    }
    ts.forEachChild(n, (child) => go(child));
  }

  visit(source, null, 0);
  return { functions, bodies };
}
