/**
 * The TypeScript stack's title reader: `TitleReader` (`comprehension_harness/stack.ts`) for vitest and Playwright files, on
 * the TypeScript parser. It is the stack's, not the tools': it knows that a test is `it(…)` or `test(…)`,
 * that a test to write is `it.todo(…)`, that a written test failing today for a bug is `reproduction(…)` of
 * `declare.ts` in vitest and, in Playwright, a test whose body opens with
 * `test.fail(process.env.REPRO_UNMASK !== '1')`, that a case a feature will add to a journey is
 * `todo(feature, screen, title)` inside `journey(name, …)` (`journey.ts`), that a screen is
 * `screen(page, id, …)` or, for one to add, `plannedScreen(feature, id, …)`, that a written
 * case of a journey carries its journey's name, and what a line of TypeScript declares.
 *
 * A written test of a plan carries `body`, the hash of its own lines, and `helpers`, what it rests on in its own
 * file (`restsOn`): a fixture edited under a test changes what the test runs on.
 *
 * A file is parsed when one of its lists is first asked for, and once.
 */
import { createHash } from 'node:crypto';
import ts from 'typescript';
import { slug } from './project';
import type { JourneyCaseDeclaration, JourneyDeclaration, Stand, TestFile, TestTitle, TitleReader } from '../stack';

const SCRIPT = /\.[cm]?[jt]sx?$/;

const parse = (file: string, text: string) => ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);

/** `it`, `it.only`, `it.each(table)`, it.each`table`: the runner at the root, and no `todo` on the way. */
export function runs(e: ts.Expression): boolean {
  if (ts.isIdentifier(e)) return e.text === 'it' || e.text === 'test';
  if (ts.isPropertyAccessExpression(e)) return e.name.text !== 'todo' && runs(e.expression);
  if (ts.isCallExpression(e)) return ts.isPropertyAccessExpression(e.expression) && runs(e.expression);
  if (ts.isTaggedTemplateExpression(e)) return runs(e.tag);
  return false;
}

/** `it.todo`, `test.todo`. */
export const isTodo = (e: ts.Expression) => ts.isPropertyAccessExpression(e) && ts.isIdentifier(e.expression) && (e.expression.text === 'it' || e.expression.text === 'test') && e.name.text === 'todo';

/** `reproduction(…)` of `declare.ts`: a vitest test that fails today. */
export const isReproduction = (e: ts.Expression) => ts.isIdentifier(e) && e.text === 'reproduction';

/** Playwright's mask of a reproduction, the first statement of its body: `test.fail(process.env.REPRO_UNMASK !== '1')`. */
const BROWSER_MASK = /^test\.fail\(\s*process\.env\.REPRO_UNMASK\s*!==\s*(['"])1\1\s*\);?$/;

/** The title of a test of a plan (`parseTodoTitle` of `comprehension_harness/plan.ts`): what carries a body hash. */
const TAGGED = /^[a-z0-9]+(?:-[a-z0-9]+)*#[a-z0-9]+(?:-[a-z0-9]+)*:/;

/** A test's body, and whether it opens with the browser's mask. */
function bodyOf(call: ts.CallExpression, sf: ts.SourceFile): { statements: ts.Statement[]; masked: boolean } | null {
  const fn = call.arguments[1];
  if (!fn || !(ts.isArrowFunction(fn) || ts.isFunctionExpression(fn)) || !ts.isBlock(fn.body)) return null;
  const statements = [...fn.body.statements];
  const masked = statements.length > 0 && BROWSER_MASK.test(statements[0].getText(sf));
  return { statements: masked ? statements.slice(1) : statements, masked };
}

/** A written test as written, hashed: its body's statements, the browser's mask left out, each line trimmed. The
 *  declaration is no part of it, so a reproduction declared a test like another keeps its hash; nor is the
 *  indentation, so a test moved into a group keeps it too. */
function bodyHash(statements: ts.Statement[], sf: ts.SourceFile): string {
  return linesHash(statements.map((st) => st.getText(sf)).join('\n'));
}

/** A text hashed, each line trimmed. */
function linesHash(text: string): string {
  const written = text.split('\n').map((line) => line.trim()).join('\n');
  return createHash('sha1').update(written).digest('hex').slice(0, 12);
}

/** The names a statement of a block declares, each to the statement: a function, a class, the variables of a
 *  `const`, destructured ones included. A type declares nothing a test runs on. */
function declaredBy(statement: ts.Statement): string[] {
  if ((ts.isFunctionDeclaration(statement) || ts.isClassDeclaration(statement)) && statement.name) return [statement.name.text];
  if (!ts.isVariableStatement(statement)) return [];
  const names: string[] = [];
  const bind = (name: ts.BindingName): void => {
    if (ts.isIdentifier(name)) names.push(name.text);
    else for (const element of name.elements) if (!ts.isOmittedExpression(element)) bind(element.name);
  };
  for (const declaration of statement.declarationList.declarations) bind(declaration.name);
  return names;
}

/** A name the code reads, not one it declares, nor a member's or a key's name. */
function isRead(id: ts.Identifier): boolean {
  const p = id.parent;
  if ((ts.isPropertyAccessExpression(p) && p.name === id) || (ts.isQualifiedName(p) && p.right === id)) return false;
  if ((ts.isPropertyAssignment(p) || ts.isMethodDeclaration(p) || ts.isPropertyDeclaration(p) || ts.isGetAccessor(p) || ts.isSetAccessor(p) || ts.isPropertySignature(p) || ts.isMethodSignature(p)) && p.name === id) return false;
  if (ts.isBindingElement(p) && p.propertyName === id) return false;
  if ((ts.isVariableDeclaration(p) || ts.isParameter(p) || ts.isBindingElement(p) || ts.isFunctionDeclaration(p) || ts.isFunctionExpression(p) || ts.isClassDeclaration(p) || ts.isClassExpression(p)) && p.name === id) return false;
  if (ts.isJsxAttribute(p) || ts.isLabeledStatement(p) || ts.isBreakOrContinueStatement(p)) return false;
  return true;
}

/** The names a node reads and binds nowhere itself. */
function readBy(node: ts.Node): Set<string> {
  const read = new Set<string>();
  const bound = new Set<string>();
  const visit = (n: ts.Node): void => {
    if (ts.isIdentifier(n)) (isRead(n) ? read : bound).add(n.text);
    ts.forEachChild(n, visit);
  };
  ts.forEachChild(node, visit);
  return new Set([...read].filter((name) => !bound.has(name)));
}

/** What the statements of one block declare, by name. */
type Scope = Map<string, ts.Statement>;

/** The blocks a node stands in, the file first: the file's top level, then each function body around it, a
 *  `describe`'s included, each read once into a scope. */
function scopesAround(node: ts.Node, cache: Map<ts.Node, Scope>): Scope[] {
  const blocks: Array<ts.SourceFile | ts.Block> = [];
  for (let n: ts.Node | undefined = node.parent; n; n = n.parent) if (ts.isSourceFile(n) || (ts.isBlock(n) && ts.isFunctionLike(n.parent))) blocks.unshift(n);
  return blocks.map((block) => {
    let scope = cache.get(block);
    if (!scope) cache.set(block, (scope = new Map(block.statements.flatMap((st) => declaredBy(st).map((name) => [name, st] as const)))));
    return scope;
  });
}

/** What a test rests on in its own file, each by its name and the hash of its lines: the functions, classes and
 *  constants it names, of the file's top level or of a block around it (a `describe`'s), then what those name in
 *  turn. Neither an import, whose file is not this one, nor what the test does not name — a hook of its group —
 *  is followed. */
function restsOn(test: ts.Node, sf: ts.SourceFile, cache: Map<ts.Node, Scope>): Array<{ name: string; hash: string }> {
  const found = new Map<string, ts.Statement>();
  const toRead: ts.Node[] = [test];
  while (toRead.length > 0) {
    const node = toRead.pop()!;
    const scopes = scopesAround(node, cache).reverse();
    for (const name of readBy(node)) {
      if (found.has(name)) continue;
      const declared = scopes.find((scope) => scope.has(name))?.get(name);
      if (!declared || declared.pos <= test.pos && test.end <= declared.end) continue;
      found.set(name, declared);
      toRead.push(declared);
    }
  }
  return [...found].sort(([a], [b]) => (a < b ? -1 : 1)).map(([name, declared]) => ({ name, hash: linesHash(declared.getText(sf)) }));
}

/** The name of the journey a call declares, `journey('<name>', …)`; null for any other node. */
function journeyDeclared(node: ts.Node): string | null {
  if (!ts.isCallExpression(node) || !ts.isIdentifier(node.expression) || node.expression.text !== 'journey') return null;
  const [name] = node.arguments;
  return name && ts.isStringLiteralLike(name) ? name.text : null;
}

/** Every test of the file whose title is a plain string, in file order: `it(…)`, `test(…)` with any modifier
 *  (`it.each(table)(…)`, `it.skip(…)`), `reproduction(…)` and `it.todo(…)`, a test to write. A written test of
 *  a plan carries its body's hash and what it rests on, a written case of a journey its journey's name. */
function tests(file: string, text: string): TestTitle[] {
  const sf = parse(file, text);
  const out: TestTitle[] = [];
  const scopes = new Map<ts.Node, Scope>();
  const visit = (node: ts.Node, journey: string | null): void => {
    const inside = journeyDeclared(node) ?? journey;
    if (ts.isCallExpression(node) && node.arguments[0] && ts.isStringLiteralLike(node.arguments[0])) {
      const planned = isTodo(node.expression);
      const declaredFailing = isReproduction(node.expression);
      if (planned || declaredFailing || runs(node.expression)) {
        const { line, character } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
        const title = node.arguments[0].text;
        const body = planned ? null : bodyOf(node, sf);
        out.push({
          title, line: line + 1, column: character + 1, planned,
          ...(inside !== null && !planned ? { journey: inside } : {}),
          ...(declaredFailing || body?.masked ? { reproduction: true } : {}),
          ...(body && TAGGED.test(title) ? { body: bodyHash(body.statements, sf), helpers: restsOn(node.arguments[1], sf, scopes) } : {}),
        });
      }
    }
    ts.forEachChild(node, (child) => visit(child, inside));
  };
  visit(sf, null);
  return out;
}

/** The `todo(…)` cases of one journey test. The feature is a string, or a constant of the file holding one;
 *  anything else throws, since a case the plan cannot attribute would be left out in silence. */
function journeyCases(file: string, text: string): JourneyCaseDeclaration[] {
  if (!/\btodo\(/.test(text)) return [];
  const sf = parse(file, text);
  const constants = new Map<string, string>();
  const out: JourneyCaseDeclaration[] = [];
  const collect = (node: ts.Node): void => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer && ts.isStringLiteralLike(node.initializer)) constants.set(node.name.text, node.initializer.text);
    ts.forEachChild(node, collect);
  };
  collect(sf);
  const visit = (node: ts.Node, journey: string | null): void => {
    const inside = journeyDeclared(node) ?? journey;
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
      const [first, second, third] = node.arguments;
      if (node.expression.text === 'todo') {
        const { line, character } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
        const where = `${file}:${line + 1}`;
        const feature = first && ts.isStringLiteralLike(first) ? first.text : first && ts.isIdentifier(first) ? constants.get(first.text) : undefined;
        if (feature === undefined || !second || !ts.isStringLiteralLike(second) || !third || !ts.isStringLiteralLike(third)) throw new Error(`comprehension-plan: ${where} — todo(feature, screen, title) takes three strings, the feature a string or a constant of the file holding one`);
        if (inside === null) throw new Error(`comprehension-plan: ${where} — todo() stands inside journey('<name>', …)`);
        out.push({ feature, journey: inside, screen: second.text, title: third.text, file, line: line + 1, column: character + 1 });
      }
    }
    ts.forEachChild(node, (child) => visit(child, inside));
  };
  visit(sf, null);
  return out;
}

/** The journeys of one test file, each with its screens as its cases and its features name them. A call no journey
 *  holds, or whose names are not literals, throws: the screen would be missing from the list in silence. */
function journeys(file: string, text: string): JourneyDeclaration[] {
  if (!/\bjourney\(/.test(text)) return [];
  const sf = parse(file, text);
  const constants = new Map<string, string>();
  const out: JourneyDeclaration[] = [];
  const said = (e: ts.Expression | undefined) => (e && ts.isStringLiteralLike(e) ? e.text : e && ts.isIdentifier(e) ? constants.get(e.text) : undefined);
  const collect = (node: ts.Node): void => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer && ts.isStringLiteralLike(node.initializer)) constants.set(node.name.text, node.initializer.text);
    ts.forEachChild(node, collect);
  };
  collect(sf);
  const visit = (node: ts.Node, inside: JourneyDeclaration | null): void => {
    let journey = inside;
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
      const { line, character } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
      const name = journeyDeclared(node);
      if (name !== null) {
        const intent = node.arguments[1];
        const told = (key: string) => (intent && ts.isObjectLiteralExpression(intent)
          ? said(intent.properties.filter(ts.isPropertyAssignment).find((p) => ts.isIdentifier(p.name) && p.name.text === key)?.initializer) : undefined);
        out.push((journey = { name, slug: slug(name), who: told('who'), wants: told('wants'), screens: [], file, line: line + 1, column: character + 1 }));
      }
      const called = node.expression.text;
      if (called === 'screen' || called === 'plannedScreen') {
        const where = `${file}:${line + 1}`;
        const id = said(node.arguments[1]);
        const plannedBy = called === 'plannedScreen' ? said(node.arguments[0]) : undefined;
        if (id === undefined || (called === 'plannedScreen' && plannedBy === undefined)) throw new Error(`comprehension-plan: ${where} — ${called}() names its screen${called === 'plannedScreen' ? ' and its feature' : ''} by a string, or a constant of the file holding one`);
        if (journey === null) throw new Error(`comprehension-plan: ${where} — ${called}() stands inside journey('<name>', …)`);
        const known = journey.screens.find((s) => s.id === id);
        if (!known) journey.screens.push({ id, line: line + 1, visits: plannedBy === undefined ? 1 : 0, ...(plannedBy === undefined ? {} : { plannedBy }) });
        // A planned screen a case reaches is one the journey has.
        else if (plannedBy === undefined) { if (known.visits === 0) known.line = line + 1; known.visits += 1; delete known.plannedBy; }
      }
    }
    ts.forEachChild(node, (child) => visit(child, journey));
  };
  visit(sf, null);
  return out;
}

const DECLARED = /^\s*(?:export\s+)?(?:default\s+)?(?:declare\s+)?(?:abstract\s+)?(?:async\s+)?(?:function\*?|const|let|var|class|interface|type|enum)\s+([A-Za-z_$][\w$]*)/;
const TEST_CALL = /^\s*(it|test|describe|reproduction)(?:\.\w+)*\(\s*(['"`])((?:\\.|(?!\2).)*)\2/;

/** What each line opens, read off the line itself: a test or a group with its title, a table of cases, a declaration. */
function stands(text: string): Stand[] {
  const out: Stand[] = [];
  text.split('\n').forEach((line, i) => {
    const test = TEST_CALL.exec(line);
    if (test) {
      const title = test[3].replace(/\\(.)/g, '$1');
      out.push({ line: i + 1, label: `${test[1]} "${title}"`, test: test[1] === 'describe' ? null : title });
      return;
    }
    const table = /^\s*(it|test|describe)\.each\b/.exec(line);
    if (table) {
      out.push({ line: i + 1, label: `${table[1]}.each, a table of cases`, test: null });
      return;
    }
    const declared = DECLARED.exec(line)?.[1];
    if (declared) out.push({ line: i + 1, label: declared, test: null });
  });
  return out;
}

export const typescriptTitles: TitleReader = {
  read(file: string, text: string): TestFile {
    const script = SCRIPT.test(file);
    const once = <T>(read: () => T[]): (() => T[]) => {
      let value: T[] | null = null;
      return () => (value ??= script ? read() : []);
    };
    const readTests = once(() => tests(file, text));
    const readStands = once(() => stands(text));
    const readCases = once(() => journeyCases(file, text));
    const readJourneys = once(() => journeys(file, text));
    return {
      get tests() { return readTests(); },
      get stands() { return readStands(); },
      get journeyCases() { return readCases(); },
      get journeys() { return readJourneys(); },
    };
  },
};
