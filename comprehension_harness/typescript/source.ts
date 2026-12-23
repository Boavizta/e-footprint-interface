/**
 * The TypeScript stack's source index: `SourceReader` (`comprehension_harness/stack.ts`) answered by the TypeScript compiler.
 *
 * It is the stack's, not the tools': the tools ask the interface, and this file is what answers for a project
 * in TypeScript. It reads the app's tsconfig program plus every test file that declares a narrative, and knows
 * what only this stack does: that the calls are those of the file the project names (`project.ts`), that a
 * narrative is declared with `narrative(…)` (`comprehension_harness/typescript/declare.ts`), that a function is
 * named as V8 names it, and that a component handed as a prop is a reference worth listing.
 *
 * The compiler gives identities, not names: a name of a sentence is followed to its declaration through the
 * checker, and "who refers to this function" is confirmed by symbol.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join, relative } from 'node:path';
import ts from 'typescript';
import { parseTag } from '../plan';
import { NARRATIVE_TAGS, type After, type Around, type Declaration, type Handing, type Location, type NarrativeTag, type Neighbour, type PlannedSite, type RawSite, type Resolution, type SiteKind, type SourceReader, type SymbolContext } from '../stack';
import { projectOfConfig, slug, type TypeScriptProject } from './project';
import { isReproduction, isTodo, runs } from './titles';

/** A test file imports `narrative` from this folder's `declare.ts`, from whatever depth it stands at. */
const DECLARE_IMPORT = /from '(?:\.\.\/)+comprehension_harness\/typescript\/declare'/;
/** A browser test that tells one imports it from `journey.ts`, among the rest of a journey. */
const JOURNEY_IMPORT = /import \{[^}]*\bnarrative\b[^}]*\} from '(?:\.\.\/)+comprehension_harness\/typescript\/journey'/;

/** The test files that declare a narrative, those beside the code they test included — found in the source,
 *  so a cold start (no story yet) still knows what to run and what to put in the program, and a narrative
 *  planned before its first run is read. */
export function narrativeTestFiles(project: TypeScriptProject): string[] {
  const out: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir)) {
      const p = join(dir, entry);
      if (statSync(p).isDirectory()) { if (entry !== 'node_modules') walk(p); }
      else if (/\.(?:test|spec)\.tsx?$/.test(entry)) {
        const text = readFileSync(p, 'utf8');
        if (DECLARE_IMPORT.test(text) || JOURNEY_IMPORT.test(text)) out.push(relative(project.root, p));
      }
    }
  };
  // The folders of the source and of the tests, each walked once: one that stands in another is walked with it.
  const folders = [...new Set([...project.source, ...project.tests])];
  for (const folder of folders) {
    if (folders.some((other) => other !== folder && folder.startsWith(other))) continue;
    if (existsSync(join(project.root, folder))) walk(join(project.root, folder));
  }
  return out.sort();
}

// ── The program: the code's own view of its sites and symbols ──────────────────

/** Every file a program read, as parsed, with when it was last changed then. */
const parsedFiles = new Map<string, { changed: number; file: ts.SourceFile }>();

/**
 * A compiler host that parses a file again only once it has changed. The compiler's own host parses every file
 * at each program, and a program takes from the previous one only the files its host hands back as they were:
 * without this, passing the previous program reuses nothing.
 */
export function hostKeepingFiles(options: ts.CompilerOptions): ts.CompilerHost {
  const host = ts.createCompilerHost(options);
  const parse = host.getSourceFile.bind(host);
  host.getSourceFile = (fileName, languageVersionOrOptions, onError, shouldCreateNewSourceFile) => {
    const changed = ts.sys.getModifiedTime?.(fileName)?.getTime();
    const kept = parsedFiles.get(fileName);
    if (kept && changed !== undefined && kept.changed === changed && !shouldCreateNewSourceFile) return kept.file;
    const file = parse(fileName, languageVersionOrOptions, onError, shouldCreateNewSourceFile);
    if (file && changed !== undefined) parsedFiles.set(fileName, { changed, file });
    else parsedFiles.delete(fileName);
    return file;
  };
  return host;
}

/** The app's tsconfig program, plus the files of the project's other programs (`stack.programs`) and every test
 *  file that declares a narrative (its `event` calls are sites too, and its declaration is read from the AST). Pass the previous one to reuse every
 *  unchanged file. */
export function createProgram(project: TypeScriptProject, oldProgram?: ts.Program): ts.Program {
  const read = (path: string): ts.ParsedCommandLine => {
    const configPath = join(project.root, path);
    const found = ts.getParsedCommandLineOfConfigFile(configPath, {}, {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic: (d) => {
        throw new Error(`tsconfig: ${ts.flattenDiagnosticMessageText(d.messageText, '\n')}`);
      },
    });
    if (!found) throw new Error(`tsconfig: could not parse ${configPath}`);
    return found;
  };
  const parsed = read('tsconfig.json');
  const others = (project.programs ?? []).flatMap((path) => read(path).fileNames);
  const tests = narrativeTestFiles(project).map((f) => join(project.root, f));
  return ts.createProgram({ rootNames: [...new Set([...parsed.fileNames, ...others, ...tests])], options: parsed.options, oldProgram, host: hostKeepingFiles(parsed.options) });
}

/** A reader over the app's program as it stands. `previous` hands over its project and every file that did
 *  not change; with none, the project is the working directory's (`projectOfConfig`). */
export function openTypeScriptSource(previous?: TypeScriptSource): TypeScriptSource {
  const project = previous?.project ?? projectOfConfig();
  return new TypeScriptSource(createProgram(project, previous?.program), project);
}

/** A narrative as its test file declares it. */
type DeclaredNarrative = Declaration & { file: string; title: string };

type Owner = { fn: ts.FunctionLikeDeclaration; name: ts.Identifier };

/** The shape of a name TypeScript declares here: PascalCase, camelCase or CONSTANT_CASE. Words joined by an
 *  underscore in lower case are a database table or column, which a sentence names and nothing declares. */
export const LOOKS_DECLARED = /^(?:[A-Z][A-Za-z0-9]{2,}|[a-z][a-z0-9]*[A-Z][A-Za-z0-9]*|[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+)$/;

export class TypeScriptSource implements SourceReader {
  readonly looksDeclared = LOOKS_DECLARED;
  private readonly checker: ts.TypeChecker;
  private readonly sitesByFile = new Map<ts.SourceFile, RawSite[]>();
  private readonly narrativesByFile = new Map<ts.SourceFile, DeclaredNarrative[]>();
  /** The call of each site, by `file:line`: what is resolved "from the step's point of view" starts there. */
  private readonly calls = new Map<string, ts.CallExpression>();
  private exportsByName: Map<string, Location[]> | null = null;
  private topLevelByName: Map<string, Location[]> | null = null;
  private neighbours: { callersOf(target: Owner): Neighbour[]; calleesOf(target: Owner): Neighbour[]; handedOf(fn: ts.FunctionLikeDeclaration): Handing[]; isCalled(fn: ts.FunctionLikeDeclaration): boolean } | null = null;

  constructor(readonly program: ts.Program, readonly project: TypeScriptProject) {
    this.checker = program.getTypeChecker();
  }

  /** The product's source, by a path from the root: the folders the project gives as the app's own. A call
   *  can stand in any of them, and a name is looked for in all of them. Which of their files a program holds
   *  is the compiler's: what the app's tsconfig includes, and what that and the narrative tests import. */
  private isSource(file: string): boolean {
    return this.project.source.some((folder) => file.startsWith(folder));
  }

  fresh(): TypeScriptSource {
    return openTypeScriptSource(this);
  }

  narrativeTestFiles(): string[] {
    return narrativeTestFiles(this.project);
  }

  /** The call a site is, read again from the source when the site came from another reader's answer. */
  private callOf(site: RawSite): ts.CallExpression {
    this.sites(site.file);
    const call = this.calls.get(`${site.file}:${site.line}`);
    if (!call) throw new Error(`comprehension-render: no narrate/event/section/arrival/planned call at ${site.file}:${site.line}`);
    return call;
  }

  /** The functions a place of the source stands in, nearest first, and the call it is when it is a site. A place
   *  that is no site (a test's declaration) is in every function whose lines hold its line, as a function
   *  opened on that line, the test's own, is the scope its title is read in. */
  private scopeOf(at: SymbolContext): { functions: ts.FunctionLikeDeclaration[]; call: ts.CallExpression | null } {
    this.sites(at.file);
    const call = this.calls.get(`${at.file}:${at.line}`) ?? null;
    const functions: ts.FunctionLikeDeclaration[] = [];
    if (call) {
      for (let fn = enclosingFunctionNode(call); fn; fn = enclosingFunctionNode(fn)) functions.push(fn);
      return { functions, call };
    }
    const sf = this.fileOf(at.file);
    const visit = (node: ts.Node): void => {
      if (isFunctionNode(node) && lineOf(node) <= at.line && at.line <= sf.getLineAndCharacterOfPosition(node.getEnd()).line + 1) functions.unshift(node);
      ts.forEachChild(node, visit);
    };
    visit(sf);
    return { functions, call };
  }

  private fileOf(file: string): ts.SourceFile {
    const sf = this.program.getSourceFile(join(this.project.root, file));
    if (!sf) throw new Error(`comprehension-render: ${file} is not in the tsconfig program — a story names a site outside it`);
    return sf;
  }

  private locate(sf: ts.SourceFile, node: ts.Node): Location {
    const { line, character } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
    return { file: relative(this.project.root, sf.fileName), line: line + 1, column: character + 1 };
  }

  /** Whether a call's callee is `narrate`, `narrate.planned`, `narrate.planned.remove`, `event`, `section`,
   *  `arrival`, `planned`, `planned.remove`, `planned.evidence` or `built` from the calls' file (`project.calls`), not any
   *  function of that name. Loud on one of those names that nothing declares: its import was left out, and read
   *  as no site the call would drop out of every page and every check. */
  private narrateKind(call: ts.CallExpression): SiteKind | null {
    const callee = call.expression;
    const ident = ts.isIdentifier(callee) ? callee
      : ts.isPropertyAccessExpression(callee) && ts.isIdentifier(callee.expression) && MEMBERS.get(callee.expression.text)?.has(callee.name.text) ? callee.expression
      : isStepRemoval(callee) ? callee.expression.expression
      : null;
    if (!ident) return null;
    const kind = KINDS.get(ident.text);
    if (!kind) return null;
    const symbol = this.checker.getSymbolAtLocation(ident);
    if (!symbol) {
      const sf = call.getSourceFile();
      throw new Error(`comprehension-render: ${relative(this.project.root, sf.fileName)}:${this.locate(sf, call).line} calls \`${ident.text}\`, and nothing there declares that name — import it from ${this.project.calls}`);
    }
    const target = symbol.flags & ts.SymbolFlags.Alias ? this.checker.getAliasedSymbol(symbol) : symbol;
    const file = target.declarations?.[0]?.getSourceFile().fileName;
    if (!file || relative(this.project.root, file) !== this.project.calls) return null;
    return kind;
  }

  /** What a `planned` call states, read from its literal arguments; loud when they are not literals, when the
   *  tag is not `<feature>#<slug>`, when what the place should see is not written as a literal, and when a shell
   *  throws under another name than its tag. */
  private plannedOf(sf: ts.SourceFile, call: ts.CallExpression): PlannedSite {
    const [tag, sentence, , said] = call.arguments;
    const where = `${relative(this.project.root, sf.fileName)}:${this.locate(sf, call).line}`;
    const placed = (text: string, what: string) => placedTag(text, what, where);
    if (ts.isIdentifier(call.expression) && call.expression.text === 'built') {
      const of = tag && ts.isStringLiteralLike(tag) && call.arguments.length === 1 ? placed(tag.text, 'built(…)') : null;
      if (!of || of.place === undefined) throw new Error(`comprehension-render: built(…) at ${where} takes one literal, '<feature>#<slug>:<place>'`);
      return { ...of, sentence: '', change: 'built', signature: null };
    }
    if (!tag || !ts.isStringLiteralLike(tag) || !sentence || !ts.isStringLiteralLike(sentence)) {
      throw new Error(`comprehension-render: planned(…) at ${where} needs a literal '<feature>#<slug>:<place>' and a literal sentence`);
    }
    const base = { ...placed(tag.text, 'planned(…)'), sentence: sentence.text };
    const member = ts.isPropertyAccessExpression(call.expression) ? call.expression.name.text : null;
    // A function that goes and a place a bug shows keep no call once the piece is built: they name no place.
    if (member !== null && base.place !== undefined) throw new Error(`comprehension-render: planned.${member}(…) at ${where} names a place, and only a place that becomes code has one: '${base.feature}#${base.slug}'`);
    if (member === 'remove') return { ...base, change: 'removed', signature: null };
    const detail = said ? detailOf(sf, said, where) : {};
    const noToday = (what: string) => { if (detail.today !== undefined) throw new Error(`comprehension-render: planned(…) at ${where} says what it does today, and ${what}`); };
    if (member === 'evidence') {
      noToday('evidence is what is seen there today: its sentence says it');
      return { ...base, change: 'evidence', signature: null, ...detail };
    }
    // A shell: the enclosing function's body is this call, the other places planned in it, then a throw, the
    // steps planned in it aside. Its first planned call declares it; the others are places it changes.
    const fn = enclosingFunctionNode(call);
    const body = fn && 'body' in fn && fn.body && ts.isBlock(fn.body as ts.Node) ? (fn.body as ts.Block) : null;
    const statements = body?.statements.filter((s) => !(ts.isExpressionStatement(s) && ts.isCallExpression(s.expression) && this.isIntendedStep(s.expression))) ?? [];
    const [first, last] = [statements[0], statements[statements.length - 1]];
    const isShell = statements.length >= 2 && ts.isExpressionStatement(first) && first.expression === call && ts.isThrowStatement(last)
      && statements.slice(1, -1).every((s) => ts.isExpressionStatement(s) && ts.isCallExpression(s.expression) && this.isPlannedPlace(s.expression));
    if (!isShell || !fn || !body) return { ...base, change: 'changed', signature: null, ...detail };
    noToday('a new function does nothing today');
    const thrown = (last as ts.ThrowStatement).expression;
    const message = ts.isNewExpression(thrown) && thrown.arguments?.[0] && ts.isStringLiteralLike(thrown.arguments[0]) ? thrown.arguments[0].text : null;
    const piece = `${base.feature}#${base.slug}`;
    if (message !== `planned: ${piece}` && message !== `planned: ${tag.text}`) throw new Error(`comprehension-render: the shell at ${where} must throw new Error('planned: ${piece}') after its planned(…) calls${message === null ? '' : `, not "${message}"`}`);
    const declaration: ts.Node = ts.isFunctionDeclaration(fn) || ts.isMethodDeclaration(fn) ? fn : ts.isVariableDeclaration(fn.parent) ? fn.parent.parent.parent : fn;
    const signature = sf.text.slice(declaration.getStart(sf), body.getStart(sf)).replace(/\s+/g, ' ').trim();
    return { ...base, change: 'added', signature };
  }

  /** Whether a call is a bare `planned(…)`: a place that becomes code, neither removed nor a bug's evidence. */
  private isPlannedPlace(call: ts.CallExpression): boolean {
    return ts.isIdentifier(call.expression) && call.expression.text === 'planned' && this.narrateKind(call) === 'planned';
  }

  /** Whether a call is `narrate.planned`. */
  private isIntendedStep(call: ts.CallExpression): boolean {
    return ts.isPropertyAccessExpression(call.expression) && this.narrateKind(call) === 'step';
  }

  /** What a step carries beside its sentence. Its id: an intended one's (`narrate.planned`), with the places of a
   *  plan it explains, or the one a step is built under. The arrivals it needs, and how they lead to it. Loud when
   *  anything of it is no literal. */
  private narrationOf(sf: ts.SourceFile, call: ts.CallExpression): Pick<RawSite, 'narration' | 'after'> {
    const where = `${relative(this.project.root, sf.fileName)}:${this.locate(sf, call).line}`;
    const refuse: Refuse = (what) => { throw new Error(`comprehension-render: the narrate call at ${where} — ${what}`); };
    const planned = this.isIntendedStep(call);
    if (planned && isStepRemoval(call.expression)) {
      const [id, links] = call.arguments;
      const form = "narrate.planned.remove('<flow>:<step>', { changes: ['<feature>#<slug>:<place>'] })";
      if (call.arguments.length > 2 || !id) refuse(`it is written ${form}, its strings literal`);
      const named = links ? optionsOf(links, ['changes'], () => refuse(`its last argument is an object literal holding changes alone: ${form}`)).get('changes') : undefined;
      if (links && !named) refuse(`its last argument holds changes: ${form}`);
      const changes = named ? literalStrings(named, 'changes', refuse) : [];
      for (const change of changes) placedTag(change, 'a change of narrate.planned.remove(…)', where);
      return { narration: { id: stepId(id, refuse), planned: true, changes, removes: true } };
    }
    if (!planned && call.arguments.length < 3) return {};
    const [first, second, third] = call.arguments;
    const names = planned ? ['changes'] : ['step', 'after', 'via'];
    const form = planned ? "narrate.planned('<flow>:<step>', '<sentence>', { changes: ['<feature>#<slug>:<place>'] })" : "narrate('<sentence>', watch, { step: '<flow>:<step>', after: ['<arrival>'], via: '<how they lead here>' })";
    if (call.arguments.length > 3 || !first || !ts.isStringLiteralLike(first) || (planned && (!second || !ts.isStringLiteralLike(second)))) refuse(`it is written ${form}, its strings literal`);
    const options = third ? optionsOf(third, names, () => refuse(`its last argument is an object literal holding ${names.join(', ')} alone: ${form}`)) : new Map<string, ts.Expression>();
    if (third && options.size === 0) refuse(`its last argument holds ${names.join(' or ')}: ${form}`);
    if (planned) {
      const named = options.get('changes');
      const changes = named ? literalStrings(named, 'changes', refuse) : [];
      for (const change of changes) placedTag(change, 'a change of narrate.planned(…)', where);
      return { narration: { id: stepId(first!, refuse), planned: true, changes } };
    }
    const id = options.get('step');
    const after = options.get('after');
    const via = options.get('via');
    if (!after !== !via) refuse('after and via go together: the arrivals the step needs, and how they lead to it');
    return {
      ...(id ? { narration: { id: stepId(id, refuse), planned: false, changes: [] } } : {}),
      ...(after && via ? { after: afterOf(after, via, refuse) } : {}),
    };
  }

  /** The name of an arrival; loud when it, or its sentence, is no literal. */
  private arrivalOf(sf: ts.SourceFile, call: ts.CallExpression): string {
    const [name, sentence] = call.arguments;
    if (name && ts.isStringLiteralLike(name) && ARRIVAL.test(name.text) && sentence && ts.isStringLiteralLike(sentence) && call.arguments.length <= 3) return name.text;
    throw new Error(`comprehension-render: the arrival call at ${relative(this.project.root, sf.fileName)}:${this.locate(sf, call).line} is written arrival('<name>', '<sentence>', watch), its name one kebab-case literal and its sentence a literal`);
  }

  /** The sites of a file, in source order. */
  sites(file: string): RawSite[] {
    const sf = this.fileOf(file);
    let sites = this.sitesByFile.get(sf);
    if (sites) return sites;
    sites = [];
    const visit = (node: ts.Node): void => {
      const kind = ts.isCallExpression(node) ? this.narrateKind(node) : null;
      if (kind && ts.isCallExpression(node)) {
        const at = this.locate(sf, node);
        const planned = kind === 'planned' ? this.plannedOf(sf, node) : undefined;
        const { narration, after } = kind === 'step' ? this.narrationOf(sf, node) : {};
        const arrival = kind === 'arrival' ? this.arrivalOf(sf, node) : undefined;
        if (kind === 'section' && !(node.arguments.length === 1 && ts.isStringLiteralLike(node.arguments[0]))) throw new Error(`comprehension-render: the section call at ${file}:${at.line} is written section('<headline>'), a literal`);
        // The literal sentence of the call (its second argument after a tag, a step's id or an arrival's name);
        // null when it is not a literal. The watch follows it, but in an intended step, which has none.
        const told = kind === 'planned' || kind === 'arrival' || narration?.planned ? 1 : 0;
        const arg = node.arguments[told];
        const watch = narration?.planned ? undefined : node.arguments[told + 1];
        const hasWatch = watch !== undefined && !(ts.isIdentifier(watch) && watch.text === 'undefined');
        sites!.push({
          ...at, kind, fn: enclosingFunctionName(node), sentence: planned?.change === 'built' || narration?.removes ? '' : arg && ts.isStringLiteralLike(arg) ? arg.text : null,
          ...(narration ? { narration } : {}), ...(after ? { after } : {}), ...(arrival ? { arrival } : {}), ...(hasWatch ? { hasWatch } : {}), ...(planned ? { planned } : {}),
        });
        this.calls.set(`${at.file}:${at.line}`, node);
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
    this.sitesByFile.set(sf, sites);
    return sites;
  }

  sourceFiles(): string[] {
    return this.srcFiles().map((sf) => relative(this.project.root, sf.fileName));
  }

  narrativeDeclarations(): DeclaredNarrative[] {
    return this.narrativeTestFiles().flatMap((file) => this.narrativesOf(file));
  }

  /** What `file` declares with `narrative('<title>', …)`, options or none before the body: the docblock
   *  immediately above each call (first paragraph), the title of its first `it` or `test`, what it rides on, its tags and
   *  its intended order. */
  private narrativesOf(file: string): DeclaredNarrative[] {
    const sf = this.fileOf(file);
    const known = this.narrativesByFile.get(sf);
    if (known) return known;
    const out: DeclaredNarrative[] = [];
    const visit = (node: ts.Node): void => {
      if (ts.isCallExpression(node) && isNarrativeCallee(node.expression)) {
        const { line } = this.locate(sf, node);
        const [title] = node.arguments;
        if (!title || !ts.isStringLiteralLike(title)) throw new Error(`comprehension-render: the narrative at ${file}:${line} is declared under one literal title`);
        const ranges = ts.getLeadingCommentRanges(sf.text, node.parent.getFullStart()) ?? [];
        const last = ranges[ranges.length - 1];
        const inJourney = JOURNEY_IMPORT.test(sf.text);
        if (inJourney && node.arguments.length !== 2) throw new Error(`comprehension-render: the narrative at ${file}:${line} is told by the cases of a journey, narrative('<title>', () => { … }): what it rides on is read off their run, and it takes no option`);
        out.push({
          file, title: title.text, line,
          summary: last ? firstParagraph(sf.text.slice(last.pos, last.end)) : '',
          firstTest: firstItTitle(node),
          ...(inJourney ? { journey: journeyAround(node, `${file}:${line}`) } : narrativeOptionsOf(node, `${file}:${line}`)),
        });
        return;
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
    this.narrativesByFile.set(sf, out);
    return out;
  }

  /** The narrative `file` declares under `title`. Loud when absent. */
  declaration(file: string, title: string): Declaration {
    const found = this.narrativesOf(file).find((n) => n.title === title);
    if (!found) throw new Error(`comprehension-render: ${file} declares no narrative titled "${title}" — a story is older than the source; re-run its test`);
    return found;
  }

  /** A backticked token of a sentence, resolved from the site's point of view: rules 1, 1b, 2 and 3
   *  below. A site is a call, so "the step's own function" is the function the call sits in; a test's
   *  title is read from the test's declaration (`scopeOf`). */
  resolve(site: SymbolContext, name: string): Resolution {
    if (!IDENTIFIER.test(name)) return { linked: false, reason: 'not an identifier' };
    const sf = this.fileOf(site.file);
    // 1. an import of the step's file → the declaration in the imported module
    for (const stmt of sf.statements) {
      if (!ts.isImportDeclaration(stmt) || !stmt.importClause) continue;
      const names: ts.Identifier[] = [];
      if (stmt.importClause.name) names.push(stmt.importClause.name);
      const bindings = stmt.importClause.namedBindings;
      if (bindings && ts.isNamedImports(bindings)) for (const e of bindings.elements) names.push(e.name);
      const ident = names.find((n) => n.text === name);
      if (!ident) continue;
      const symbol = this.checker.getSymbolAtLocation(ident);
      const target = symbol && symbol.flags & ts.SymbolFlags.Alias ? this.checker.getAliasedSymbol(symbol) : symbol;
      const decl = target?.declarations?.[0];
      if (decl) return { linked: true, rule: 1, at: this.locate(decl.getSourceFile(), ts.getNameOfDeclaration(decl) ?? decl) };
    }
    // 1b. a local of the step's own function (a parameter, a const, a nested function) → its declaration line;
    //     the enclosing functions are in scope too, nearest first, as the language has it
    for (const fnNode of this.scopeOf(site).functions) {
      const local = findLocal(fnNode, name);
      if (local) return { linked: true, rule: '1b', at: this.locate(sf, ts.getNameOfDeclaration(local) ?? local) };
    }
    // 2. a top-level declaration of the step's file
    const own = topLevelDeclarations(sf).get(name);
    if (own) return { linked: true, rule: 2, at: this.locate(sf, ts.getNameOfDeclaration(own) ?? own) };
    // 3. a top-level declaration of that name, exported or not, unique across the source
    const declared = this.declarations().get(name) ?? [];
    if (declared.length === 1) return { linked: true, rule: 3, at: declared[0] };
    // 4. otherwise, plain code — with the reason, for `--check`
    if (declared.length > 1) return { linked: false, reason: `declared at top level in ${declared.length} places: ${declared.map((l) => `${l.file}:${l.line}`).join(', ')}` };
    const elsewhere = findLocal(sf, name);
    if (elsewhere) return { linked: false, reason: `a local of ${enclosingFunctionName(elsewhere)}, not of ${site.fn} (${site.file}:${this.locate(sf, elsewhere).line})` };
    return { linked: false, reason: `no declaration of that name under ${this.project.source.join(', ')}` };
  }

  /** Rules 2 and 3 with no step scope (the backlink index): a top-level declaration in one of `files` — the
   *  source files the same page entry names — else one unique across the source. */
  resolveUnscoped(name: string, files: readonly string[]): Location | null {
    if (!IDENTIFIER.test(name)) return null;
    for (const file of files) {
      const sf = this.program.getSourceFile(join(this.project.root, file));
      const own = sf && topLevelDeclarations(sf).get(name);
      if (sf && own) return this.locate(sf, ts.getNameOfDeclaration(own) ?? own);
    }
    const declared = this.declarations().get(name) ?? [];
    return declared.length === 1 ? declared[0] : null;
  }

  /** A name that is no top-level declaration, looked for in the files a piece has places in: a function a
   *  property holds (`mutationFn`), a method, a local (`figures`), a field of a type. Of several, the one nearest
   *  to one of the piece's places: the reader is sent to the code the plan speaks of. */
  resolveNear(name: string, places: ReadonlyArray<{ file: string; line: number }>): Location | null {
    if (!IDENTIFIER.test(name)) return null;
    let best: { at: Location; distance: number } | null = null;
    for (const file of new Set(places.map((p) => p.file))) {
      const sf = this.program.getSourceFile(join(this.project.root, file));
      if (!sf) continue;
      const lines = places.filter((p) => p.file === file).map((p) => p.line);
      const visit = (node: ts.Node): void => {
        const declares = ts.isVariableDeclaration(node) || ts.isParameter(node) || ts.isBindingElement(node) || ts.isFunctionDeclaration(node) || ts.isPropertyAssignment(node)
          || ts.isMethodDeclaration(node) || ts.isPropertySignature(node) || ts.isPropertyDeclaration(node);
        if (declares && node.name && ts.isIdentifier(node.name) && node.name.text === name) {
          const at = this.locate(sf, node.name);
          const distance = Math.min(...lines.map((l) => Math.abs(l - at.line)));
          if (!best || distance < best.distance) best = { at, distance };
        }
        ts.forEachChild(node, visit);
      };
      visit(sf);
    }
    return (best as { at: Location } | null)?.at ?? null;
  }

  /** Where the step's own function uses the symbol a sentence token resolved to: the first identifier in the
   *  function's body (the narrate call itself excluded — its watch is documentation, not use) whose declaration
   *  is `at`. Null when the function never uses it, which is a correct absence. */
  useSite(site: SymbolContext, name: string, at: Location): Location | null {
    const { functions: [fnNode], call } = this.scopeOf(site);
    return fnNode ? this.firstUse(fnNode, name, at, call) : null;
  }

  /** Where the function named `fn` (the name a stack frame prints) of `file` uses the symbol declared at `at`;
   *  null when the file declares no single function of that name, or it never uses the symbol. */
  useIn(file: string, fn: string, name: string, at: Location): Location | null {
    const sf = this.program.getSourceFile(join(this.project.root, file));
    if (!sf) return null;
    const named: ts.Node[] = [];
    const visit = (node: ts.Node): void => {
      const body = isFunctionNode(node) ? node.body : undefined;
      if (body && enclosingFunctionName(body) === fn) named.push(node);
      ts.forEachChild(node, visit);
    };
    visit(sf);
    return named.length === 1 ? this.firstUse(named[0], name, at, null) : null;
  }

  /** The first identifier in `fnNode` (`skip`, a narrate call, excluded) whose declaration is `at`. */
  private firstUse(fnNode: ts.Node, name: string, at: Location, skip: ts.Node | null): Location | null {
    const sf = fnNode.getSourceFile();
    let found: Location | null = null;
    const same = (a: Location, b: Location) => a.file === b.file && a.line === b.line && a.column === b.column;
    const visit = (node: ts.Node): void => {
      if (found || node === skip) return;
      if (ts.isIdentifier(node) && node.text === name) {
        const here = this.locate(sf, node);
        if (!same(here, at)) {
          const decl = this.declarationOf(node);
          if (decl && same(decl, at)) {
            found = here;
            return;
          }
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(fnNode);
    return found;
  }

  /** The declaration an identifier use refers to, through an import alias or a shorthand property. */
  private declarationOf(ident: ts.Identifier): Location | null {
    const parent = ident.parent;
    let symbol = ts.isShorthandPropertyAssignment(parent) && parent.name === ident
      ? this.checker.getShorthandAssignmentValueSymbol(parent)
      : this.checker.getSymbolAtLocation(ident);
    if (symbol && symbol.flags & ts.SymbolFlags.Alias) symbol = this.checker.getAliasedSymbol(symbol);
    const decl = symbol?.declarations?.[0];
    if (!decl) return null;
    return this.locate(decl.getSourceFile(), ts.getNameOfDeclaration(decl) ?? decl);
  }

  /** The named functions of `file`, by the name a site in each is given (`enclosingFunctionName`), with the
   *  line their name is on and their last line: what a place of a plan is read by once it is code. An inline
   *  callback is no function of its own here, as it is none of a site's. None for a file outside the program.
   *  With `text`, those of that text, parsed apart from the program: the file as the commit of an approval held
   *  it, where the lines a lot took off are read. */
  functions(file: string, text?: string): Array<{ fn: string; line: number; endLine: number }> {
    const sf = text === undefined ? this.program.getSourceFile(join(this.project.root, file))
      : /\.[cm]?[jt]sx?$/.test(file) ? ts.createSourceFile(join(this.project.root, file), text, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS) : undefined;
    if (!sf) return [];
    const out: Array<{ fn: string; line: number; endLine: number }> = [];
    const visit = (node: ts.Node): void => {
      if (isFunctionNode(node) && node.body) {
        const fn = enclosingFunctionName(node.body);
        const named = nameNode(node) ?? (ts.isMethodDeclaration(node) || ts.isGetAccessor(node) || ts.isSetAccessor(node) ? node.name : null);
        if (fn !== '(anonymous)' && named) out.push({ fn, line: lineOf(named), endLine: sf.getLineAndCharacterOfPosition(node.getEnd()).line + 1 });
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
    return out;
  }

  /** The source file a path names, or a basename when exactly one source file has it; null otherwise. */
  sourceFile(token: string): string | null {
    if (this.isSource(token)) return this.program.getSourceFile(join(this.project.root, token)) ? token : null;
    const matches = this.srcFiles().filter((sf) => basename(sf.fileName) === token);
    return matches.length === 1 ? relative(this.project.root, matches[0].fileName) : null;
  }

  /** The files a reference can lead to: where the map looks for the code next to a step. */
  private mapFiles(): ts.SourceFile[] {
    return this.program.getSourceFiles().filter((sf) => this.isSource(relative(this.project.root, sf.fileName)) && !sf.isDeclarationFile);
  }

  siteFiles(): string[] {
    return this.mapFiles().map((sf) => relative(this.project.root, sf.fileName)).filter((file) => this.sites(file).length > 0);
  }

  /** What the compiler can say about the code around a site and no run says: who refers to its function, and
   *  which functions it calls, each marked as holding a `narrate` or not. */
  around(site: RawSite): Around | null {
    const target = namedOwner(this.callOf(site));
    if (!target) return null;
    this.neighbours ??= this.readNeighbours();
    return {
      range: [lineOf(target.fn), target.fn.getSourceFile().getLineAndCharacterOfPosition(target.fn.getEnd()).line + 1],
      callers: this.neighbours.callersOf(target),
      callees: this.neighbours.calleesOf(target),
    };
  }

  /** Where the source hands on the function that runs at a place: the innermost function holding it, named or
   *  not. An inline callback, named or not, is handed on where it is written. Any other named function is looked up
   *  by its references, unless an `await` or a `yield` of its own stands before the place: it was then resumed
   *  there, and the frames of a resumed function say nothing of who called it first. An inline callback has the
   *  one place, resumed or not. */
  handed(at: Location): Handing[] {
    const held = this.functionAt(at);
    if (!held || resumedAt(held.fn, held.pos)) return [];
    this.neighbours ??= this.readNeighbours();
    return this.neighbours.handedOf(held.fn);
  }

  /** Whether the function that runs at a place waited before it, an `await` or a `yield` of its own standing
   *  there, when `handed` says nothing of it for that reason. */
  resumed(at: Location): boolean {
    const held = this.functionAt(at);
    return held !== null && resumedAt(held.fn, held.pos);
  }

  /** Whether the source calls the function that runs at a place, by its name or by rendering it, its own calls of
   *  itself left out. An inline callback is never called by name. */
  called(at: Location): boolean {
    const held = this.functionAt(at);
    if (!held) return true;
    this.neighbours ??= this.readNeighbours();
    return this.neighbours.isCalled(held.fn);
  }

  /** The innermost function that holds a place, and where in its file the place is; null outside the source. */
  private functionAt(at: Location): { fn: ts.FunctionLikeDeclaration; pos: number } | null {
    const sf = this.isSource(at.file) ? this.program.getSourceFile(join(this.project.root, at.file)) : undefined;
    const starts = sf?.getLineStarts() ?? [];
    if (!sf || at.line < 1 || at.line > starts.length) return null;
    const lineEnd = at.line < starts.length ? starts[at.line] : sf.getEnd();
    const pos = Math.min(starts[at.line - 1] + Math.max(0, at.column - 1), Math.max(starts[at.line - 1], lineEnd - 1));
    let fn: ts.FunctionLikeDeclaration | null = null;
    const visit = (node: ts.Node): void => {
      if (pos < node.pos || pos >= node.end) return;
      if (isFunctionNode(node) && node.body) fn = node;
      ts.forEachChild(node, visit);
    };
    visit(sf);
    const found = fn as ts.FunctionLikeDeclaration | null;
    return found && { fn: found, pos };
  }

  private readNeighbours(): { callersOf(target: Owner): Neighbour[]; calleesOf(target: Owner): Neighbour[]; handedOf(fn: ts.FunctionLikeDeclaration): Handing[]; isCalled(fn: ts.FunctionLikeDeclaration): boolean } {
    const checker = this.checker;
    const rel = (file: string) => relative(this.project.root, file);
    const resolved = (id: ts.Node): ts.Symbol | null => {
      let s = checker.getSymbolAtLocation(id) ?? null;
      if (s && s.flags & ts.SymbolFlags.Alias) s = checker.getAliasedSymbol(s);
      return s;
    };

    // Every identifier of the source, by text: the references of a name are looked up here, then confirmed by symbol.
    const byText = new Map<string, ts.Identifier[]>();
    const narratedFns = new Set<ts.Node>();
    for (const sf of this.mapFiles()) {
      const visit = (node: ts.Node): void => {
        if (ts.isIdentifier(node)) byText.set(node.text, [...(byText.get(node.text) ?? []), node]);
        ts.forEachChild(node, visit);
      };
      visit(sf);
      for (const site of this.sites(rel(sf.fileName))) {
        // A step that is only intended tells nothing yet.
        if (site.kind !== 'step' || site.narration?.planned) continue;
        const owner = namedOwner(this.callOf(site));
        if (owner) narratedFns.add(owner.fn);
      }
    }
    const neighbour = (owner: Owner): Neighbour =>
      ({ file: rel(owner.fn.getSourceFile().fileName), line: lineOf(owner.name), fn: owner.name.text, narrated: narratedFns.has(owner.fn) });
    const unique = (list: Neighbour[]) => [...new Map(list.map((n) => [`${n.file}#${n.fn}`, n])).values()].sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);

    /** The function a name is declared as, when it is one of the source. */
    const declaredFunction = (id: ts.Identifier): Owner | null => {
      for (const d of resolved(id)?.declarations ?? []) {
        if (!this.isSource(rel(d.getSourceFile().fileName))) continue;
        const fn = ts.isFunctionDeclaration(d) ? d
          : ts.isVariableDeclaration(d) && d.initializer && (ts.isArrowFunction(d.initializer) || ts.isFunctionExpression(d.initializer)) ? d.initializer
            : null;
        const name = fn ? nameNode(fn) : null;
        if (fn && name) return { fn, name };
      }
      return null;
    };

    /** The named functions that refer to `target` — a call, the function handed on as a callback, a component
     *  rendered — and, where a component is rendered, the functions it is handed as props. */
    const referrers = (target: Owner): Array<{ owner: Owner; line: number; how?: string }> => {
      const symbol = resolved(target.name);
      if (!symbol) return [];
      const out: Array<{ owner: Owner; line: number; how?: string }> = [];
      for (const id of byText.get(target.name.text) ?? []) {
        if (id === target.name || resolved(id) !== symbol) continue;
        if (ts.isImportSpecifier(id.parent) || ts.isExportSpecifier(id.parent)) continue;
        const owner = namedOwner(id);
        if (!owner || owner.fn === target.fn) continue;
        out.push({ owner, line: lineOf(id) });
        if ((ts.isJsxOpeningElement(id.parent) || ts.isJsxSelfClosingElement(id.parent)) && id.parent.tagName === id) {
          for (const attr of id.parent.attributes.properties) {
            if (!ts.isJsxAttribute(attr) || !attr.initializer || !ts.isJsxExpression(attr.initializer) || !attr.initializer.expression || !ts.isIdentifier(attr.initializer.expression)) continue;
            const handed = declaredFunction(attr.initializer.expression);
            if (handed) out.push({ owner: handed, line: lineOf(attr), how: `handed as ${attr.name.getText()} by ${owner.name.text}` });
          }
        }
      }
      return out;
    };

    /** Who refers to `target`, and who refers to those of them that hold no `narrate`: the walk stops at narrated code. */
    const callersOf = (target: Owner): Neighbour[] => {
      const first = referrers(target);
      const out: Neighbour[] = first.map(({ owner, how }) => ({ ...neighbour(owner), ...(how ? { how } : {}) }));
      for (const { owner, how } of first) {
        if (how || narratedFns.has(owner.fn)) continue;
        for (const second of referrers(owner)) {
          if (second.owner.fn === target.fn) continue;
          out.push({ ...neighbour(second.owner), how: second.how ? `${second.how}, which refers to it` : `via ${owner.name.text}` });
        }
      }
      return unique(out);
    };

    /** A name is ambient when half the codebase uses it (the logger, a class-name helper): not a neighbour worth listing. */
    const AMBIENT_FILES = 12;
    const filesUsing = (name: string) => new Set((byText.get(name) ?? []).map((id) => id.getSourceFile().fileName)).size;

    /** The source functions `target` calls or hands on, by declaration. */
    const calleesOf = (target: Owner): Neighbour[] => {
      const out: Neighbour[] = [];
      const visit = (node: ts.Node): void => {
        if (ts.isIdentifier(node) && !ts.isPropertyAccessExpression(node.parent) && filesUsing(node.text) <= AMBIENT_FILES) {
          const callee = declaredFunction(node);
          if (callee && callee.fn !== target.fn && !['narrate', 'event', 'section', 'arrival', 'planned', 'canonical'].includes(callee.name.text)) out.push(neighbour(callee));
        }
        ts.forEachChild(node, visit);
      };
      visit(target.fn);
      return unique(out);
    };

    /** The symbol a reference names: for a shorthand property, the value it takes and not the property. */
    const referred = (id: ts.Identifier): ts.Symbol | null => {
      if (!ts.isShorthandPropertyAssignment(id.parent)) return resolved(id);
      const value = checker.getShorthandAssignmentValueSymbol(id.parent) ?? null;
      return value && value.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(value) : value;
    };

    /** One place a function is handed on: by whom, and who refers to that one, at which lines. */
    const handing = (at: ts.Node, fn: string | null, how: string, handed: ts.Node): Handing => {
      const owner = namedOwner(at);
      const refer = owner ? referrers(owner).filter((r) => !r.how && r.owner.fn !== handed) : [];
      return {
        fn,
        how,
        file: rel(at.getSourceFile().fileName),
        line: lineOf(at),
        ...(owner ? { by: neighbour(owner) } : {}),
        from: unique(refer.map((r) => neighbour(r.owner))).map((n) => ({ ...n, uses: [...new Set(refer.filter((r) => r.owner.name.text === n.fn && rel(r.owner.fn.getSourceFile().fileName) === n.file).map((r) => r.line))].sort((a, b) => a - b) })),
      };
    };

    /** The references of a name that hand it on, its own declaration's left out. */
    const handedByName = (name: ts.Identifier, declared: ts.Node): Handing[] => {
      const symbol = resolved(name);
      if (!symbol) return [];
      const out: Handing[] = [];
      for (const id of byText.get(name.text) ?? []) {
        if (id === name || referred(id) !== symbol || ts.isImportSpecifier(id.parent) || ts.isExportSpecifier(id.parent)) continue;
        if (id.getSourceFile() === declared.getSourceFile() && id.pos >= declared.pos && id.end <= declared.end) continue;
        const how = handedHow(id);
        if (how) out.push(handing(id, name.text, how, declared));
      }
      return out.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
    };

    /** Where a function is handed on. A named one, at each reference that hands it on. An inline callback, where
     *  it is written, one with a name of its own too (`useEffect(function onRows() {…})`: no reference outside it
     *  can name it), unless that call only wraps it into a variable (`const onSend = useCallback(() => …, [])`):
     *  it is then handed on where that variable is. A variable that holds no function holds
     *  something else the call returned: a timer's id. */
    const handedOf = (fn: ts.FunctionLikeDeclaration): Handing[] => {
      const name = nameNode(fn);
      if (name && !namedInline(fn)) return handedByName(name, fn);
      const how = handedHow(fn);
      if (!how) return [];
      const wrapper = unwrapped(fn).parent;
      const variable = ts.isCallExpression(wrapper) && ts.isVariableDeclaration(wrapper.parent) && wrapper.parent.initializer === wrapper && ts.isIdentifier(wrapper.parent.name) ? wrapper.parent : null;
      const wrapped = variable && checker.getTypeAtLocation(variable.name).getCallSignatures().length > 0 ? handedByName(variable.name as ts.Identifier, variable) : [];
      return wrapped.length ? wrapped : [handing(fn, name?.text ?? null, how, fn)];
    };

    /** Whether a reference outside the function calls it: `f()`, `new F()`, `f.call()`, `<F />`. */
    const isCalled = (fn: ts.FunctionLikeDeclaration): boolean => {
      const name = nameNode(fn);
      const symbol = name && !namedInline(fn) ? resolved(name) : null;
      if (!name || !symbol) return false;
      return (byText.get(name.text) ?? []).some((id) => {
        if (id === name || referred(id) !== symbol) return false;
        if (id.getSourceFile() === fn.getSourceFile() && id.pos >= fn.pos && id.end <= fn.end) return false;
        return callsIt(id);
      });
    };

    return { callersOf, calleesOf, handedOf, isCalled };
  }

  private srcFiles(): ts.SourceFile[] {
    // A co-located test (`src/**/*.test.ts`) is in the app program; its top-level consts are no symbol a
    // sentence or a page means (`blob` resolved to one), so rule 3's index leaves test files out.
    return this.program.getSourceFiles().filter((sf) => !sf.isDeclarationFile && this.isSource(relative(this.project.root, sf.fileName)) && !/\.test\.[jt]sx?$/.test(sf.fileName));
  }

  private exports(): Map<string, Location[]> {
    if (this.exportsByName) return this.exportsByName;
    const index = new Map<string, Map<string, Location>>();
    for (const sf of this.srcFiles()) {
      const moduleSymbol = this.checker.getSymbolAtLocation(sf);
      if (!moduleSymbol) continue;
      for (const symbol of this.checker.getExportsOfModule(moduleSymbol)) {
        const target = symbol.flags & ts.SymbolFlags.Alias ? this.checker.getAliasedSymbol(symbol) : symbol;
        const decl = target.declarations?.[0];
        if (!decl) continue;
        const nameNode = ts.getNameOfDeclaration(decl);
        const name = nameNode && ts.isIdentifier(nameNode) ? nameNode.text : symbol.name;
        const at = this.locate(decl.getSourceFile(), nameNode ?? decl);
        const seen = index.get(name) ?? new Map<string, Location>();
        seen.set(`${at.file}:${at.line}:${at.column}`, at);
        index.set(name, seen);
      }
    }
    this.exportsByName = new Map([...index].map(([name, seen]) => [name, [...seen.values()]]));
    return this.exportsByName;
  }

  /** Every top-level declaration of the source, exported or not, by name — rule 3's index. The export index is
   *  folded in so a name reachable only through a re-export (a barrel) still counts once, by its location. */
  private declarations(): Map<string, Location[]> {
    if (this.topLevelByName) return this.topLevelByName;
    const index = new Map<string, Map<string, Location>>();
    const add = (name: string, at: Location) => {
      const seen = index.get(name) ?? new Map<string, Location>();
      seen.set(`${at.file}:${at.line}:${at.column}`, at);
      index.set(name, seen);
    };
    for (const sf of this.srcFiles()) {
      for (const [name, decl] of topLevelDeclarations(sf)) add(name, this.locate(sf, ts.getNameOfDeclaration(decl) ?? decl));
    }
    for (const [name, locations] of this.exports()) for (const at of locations) add(name, at);
    this.topLevelByName = new Map([...index].map(([name, seen]) => [name, [...seen.values()]]));
    return this.topLevelByName;
  }
}

const IDENTIFIER = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

/** The calls that are sites. A `built` one is the plan's too: the place it stands for is code. */
const KINDS = new Map<string, SiteKind>([['narrate', 'step'], ['event', 'event'], ['section', 'section'], ['arrival', 'arrival'], ['planned', 'planned'], ['built', 'planned']]);

/** The members that are sites: of `planned`, a function the piece removes and a place a bug shows; of
 *  `narrate`, a step that is only intended. */
const MEMBERS = new Map([['planned', new Set(['remove', 'evidence'])], ['narrate', new Set(['planned'])]]);

type Refuse = (what: string) => never;

/** `narrate.planned.remove` as a callee: the mark of a step a plan takes off its narrative. */
const isStepRemoval = (callee: ts.Expression): callee is ts.PropertyAccessExpression & { expression: ts.PropertyAccessExpression & { expression: ts.Identifier } } =>
  ts.isPropertyAccessExpression(callee) && callee.name.text === 'remove' && ts.isPropertyAccessExpression(callee.expression)
  && callee.expression.name.text === 'planned' && ts.isIdentifier(callee.expression.expression) && callee.expression.expression.text === 'narrate';

/** A tag of a place: its piece, then the place of the piece it is, `<feature>#<slug>:<place>`. */
function placedTag(text: string, what: string, where: string) {
  const m = /^([^:]*)(?::(.*))?$/.exec(text)!;
  if (m[2] !== undefined && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(m[2])) throw new Error(`comprehension-render: ${what} at ${where} — "${text}" names its place after the colon, one kebab-case name`);
  return { ...parseTag(m[1], `${what} at ${where}`), ...(m[2] !== undefined ? { place: m[2] } : {}) };
}

/** The entries of an object literal, by name; refused when it is anything else, or holds another name. */
function optionsOf(node: ts.Expression, names: readonly string[], refuse: () => never): Map<string, ts.Expression> {
  if (!ts.isObjectLiteralExpression(node)) return refuse();
  return new Map(node.properties.map((p) => (ts.isPropertyAssignment(p) && ts.isIdentifier(p.name) && names.includes(p.name.text) ? [p.name.text, p.initializer] as const : refuse())));
}

const STEP_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*:[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** The id of a named step, a literal. */
function stepId(node: ts.Expression, refuse: Refuse): string {
  return ts.isStringLiteralLike(node) && STEP_ID.test(node.text) ? node.text : refuse("a step's id is a literal, two kebab-case names: '<flow>:<step>'");
}

/** An array literal of string literals, none said twice. */
function literalStrings(node: ts.Expression, what: string, refuse: Refuse): string[] {
  const elements = ts.isArrayLiteralExpression(node) ? [...node.elements] : refuse(`${what} is an array of literals`);
  const out = elements.map((e) => (ts.isStringLiteralLike(e) ? e.text : refuse(`${what} is an array of literals`)));
  return new Set(out).size === out.length ? out : refuse(`${what} names one twice`);
}

/** The name of an arrival. */
const ARRIVAL = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** The arrivals a step needs, and how they lead to it. */
function afterOf(named: ts.Expression, via: ts.Expression, refuse: Refuse): After {
  const arrivals = literalStrings(named, 'after', refuse);
  if (arrivals.length === 0 || !arrivals.every((name) => ARRIVAL.test(name))) refuse("after names at least one arrival, each by its kebab-case name: ['<arrival>']");
  return ts.isStringLiteralLike(via) && via.text.trim() ? { arrivals, via: via.text } : refuse('via is one literal sentence: how the arrivals lead to the step');
}

/** A watch's key, as `distinct` names one. */
const KEY = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

/**
 * What the fourth argument of `planned` or `planned.evidence` says of the place, as the source writes it. What
 * it should see: `expect`, an object literal, or a thunk returning one (its body is what is said); `distinct`, a
 * string literal or an array of them, keys of the watch. What it does now: `today`, a string literal. Anything
 * else would be computed in production, where nobody reads it, and throws.
 */
function detailOf(sf: ts.SourceFile, said: ts.Expression, where: string): Pick<PlannedSite, 'expect' | 'distinct' | 'today'> {
  const refuse = (what: string): never => { throw new Error(`comprehension-render: planned(…) at ${where} — ${what}: anything else is computed in production, where nobody reads it`); };
  if (!ts.isObjectLiteralExpression(said)) refuse("what is said of a place is an object literal, { expect: { … }, distinct: '…', today: '…' }");
  const out: Pick<PlannedSite, 'expect' | 'distinct' | 'today'> = {};
  const literal = (node: ts.Expression) => ts.isParenthesizedExpression(node) ? node.expression : node;
  for (const property of (said as ts.ObjectLiteralExpression).properties) {
    const name = property.name && ts.isIdentifier(property.name) ? property.name.text : null;
    if (!ts.isPropertyAssignment(property) || (name !== 'expect' && name !== 'distinct' && name !== 'today')) refuse('it says expect, distinct and today, each as a property');
    const value = (property as ts.PropertyAssignment).initializer;
    if (name === 'expect') {
      const thunk = ts.isArrowFunction(value) && value.parameters.length === 0 && !ts.isBlock(value.body) ? literal(value.body) : null;
      const object = thunk ?? value;
      if (!ts.isObjectLiteralExpression(object) || object.properties.length === 0) refuse('expect is an object literal, a key of the watch each (expect: { status: 200 }), or a thunk returning one (expect: () => ({ … }))');
      out.expect = object.getText(sf).replace(/\s+/g, ' ');
    } else if (name === 'today') {
      if (!ts.isStringLiteralLike(value) || !value.text.trim()) return refuse("today is a string literal, what the place does now (today: '…')");
      out.today = value.text;
    } else {
      const keys = ts.isStringLiteralLike(value) ? [value] : ts.isArrayLiteralExpression(value) ? [...value.elements] : [];
      if (keys.length === 0 || !keys.every((k) => ts.isStringLiteralLike(k) && KEY.test(k.text))) refuse("distinct names keys of the watch, as a string literal or an array of them (distinct: 'id')");
      out.distinct = keys.map((k) => (k as ts.StringLiteralLike).text);
    }
  }
  return out;
}

/** `narrative` as a callee. */
const isNarrativeCallee = (callee: ts.Expression): boolean => ts.isIdentifier(callee) && callee.text === 'narrative';

/** The options of a narrative call, the argument between its title and its body: what it rides on, its tags, and
 *  its intended order with the reference case that is to cross it, its first test. Anything that is not a literal
 *  throws. */
function narrativeOptionsOf(call: ts.CallExpression, where: string): Pick<Declaration, 'ridesOn' | 'tags' | 'intended'> {
  const refuse: Refuse = (what) => { throw new Error(`comprehension-render: the narrative at ${where} — ${what}`); };
  if (call.arguments.length < 3) return {};
  const options = optionsOf(call.arguments[1], ['ridesOn', 'tags', 'steps', 'planned'], () => refuse("its options are an object literal: { ridesOn: ['<title>', …], tags: ['doc'], steps: ['<flow>:<step>', …], planned: ['<flow>:<step>', …] }"));
  const out: Pick<Declaration, 'ridesOn' | 'tags' | 'intended'> = {};
  const ridden = options.get('ridesOn');
  if (ridden) {
    out.ridesOn = literalStrings(ridden, 'ridesOn', refuse);
    if (out.ridesOn.length === 0 || !out.ridesOn.every((title) => title.trim())) refuse('ridesOn names at least one narrative, each by its title');
  }
  const tags = options.get('tags');
  if (tags) {
    const said = literalStrings(tags, 'tags', refuse);
    out.tags = said.length && said.every((tag): tag is NarrativeTag => (NARRATIVE_TAGS as readonly string[]).includes(tag)) ? said : refuse(`its tags are among ${NARRATIVE_TAGS.join(', ')}`);
  }
  const declared = options.get('steps');
  const after = options.get('planned');
  if (after && !declared) refuse('planned is the order a plan leaves, beside steps, the order that runs');
  if (!declared) return out;
  const sequence = (node: ts.Expression, what: string) => {
    const ids = literalStrings(node, what, refuse);
    if (ids.length === 0) refuse(`${what} names at least one`);
    for (const element of (node as ts.ArrayLiteralExpression).elements) stepId(element, refuse);
    return ids;
  };
  const steps = sequence(declared, 'steps');
  const plannedSteps = after ? sequence(after, 'planned') : undefined;

  const tests: ts.CallExpression[] = [];
  const marks: ts.CallExpression[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node)) {
      const titled = node.arguments[0] && ts.isStringLiteralLike(node.arguments[0]);
      if (titled && (runs(node.expression) || isTodo(node.expression) || isReproduction(node.expression))) tests.push(node);
      if (ts.isIdentifier(node.expression) && node.expression.text === 'canonical') marks.push(node);
    }
    ts.forEachChild(node, visit);
  };
  visit(call.arguments[2]);
  const reference = tests[0];
  // A table's callee is the call, or the tagged template, that gives it its rows: its titles are known at the run.
  const plain = reference && !isReproduction(reference.expression) && (ts.isIdentifier(reference.expression) || ts.isPropertyAccessExpression(reference.expression));
  if (!plain) refuse('it declares steps, so its first test is its reference case: an it(…) or an it.todo(…) with a literal title, no table and no reproduction');
  if (marks.some((mark) => mark.pos < reference.pos || mark.end > reference.end)) refuse('it declares steps, so its first test is its reference case: canonical() marks no other');
  if (plannedSteps && isTodo(reference.expression)) refuse('planned is the order a plan leaves a written reference case: a case to write declares its one order in steps');
  return { ...out, intended: { steps, planned: isTodo(reference.expression), test: (reference.arguments[0] as ts.StringLiteralLike).text, ...(plannedSteps ? { plannedSteps } : {}) } };
}

/** The title of the first `it(…)` or `test(…)` under a narrative call, in source order; null when the body has none. */
function firstItTitle(call: ts.CallExpression): string | null {
  let title: string | null = null;
  const visit = (node: ts.Node): void => {
    if (title !== null) return;
    if (ts.isCallExpression(node)) {
      const c = node.expression;
      const called = ts.isPropertyAccessExpression(c) && c.name.text !== 'describe' ? c.expression : c;
      const isIt = ts.isIdentifier(called) && (called.text === 'it' || called.text === 'test');
      if (isIt && node.arguments[0] && ts.isStringLiteralLike(node.arguments[0])) {
        title = node.arguments[0].text;
        return;
      }
    }
    ts.forEachChild(node, visit);
  };
  for (const arg of call.arguments.slice(1)) visit(arg);
  return title;
}

/** The journey a narrative stands in: the `journey('<name>', …)` around its call. */
function journeyAround(call: ts.CallExpression, where: string): { name: string; slug: string } {
  for (let node: ts.Node = call.parent; node; node = node.parent) {
    if (!ts.isCallExpression(node) || !ts.isIdentifier(node.expression) || node.expression.text !== 'journey') continue;
    const [name] = node.arguments;
    if (name && ts.isStringLiteralLike(name)) return { name: name.text, slug: slug(name.text) };
  }
  throw new Error(`comprehension-render: the narrative at ${where} stands inside journey('<name>', …), named by a literal`);
}

/** A docblock's first paragraph, the comment markers stripped. */
function firstParagraph(comment: string): string {
  const text = comment
    .replace(/^\/\*\*?|\*\/$/g, '')
    .split('\n')
    .map((l) => l.replace(/^\s*\*\s?/, '').trimEnd())
    .join('\n')
    .trim();
  return text.split(/\n\s*\n/)[0].replace(/\s+/g, ' ');
}

/** A declaration, an expression, an arrow, a method or an accessor: what a site sits in. */
function isFunctionNode(node: ts.Node): node is ts.FunctionLikeDeclaration {
  return ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) || ts.isArrowFunction(node) || ts.isMethodDeclaration(node) || ts.isGetAccessor(node) || ts.isSetAccessor(node);
}

/** The function a node sits in. */
function enclosingFunctionNode(node: ts.Node): ts.FunctionLikeDeclaration | null {
  for (let n: ts.Node | undefined = node.parent; n; n = n.parent) if (isFunctionNode(n)) return n;
  return null;
}

/** The name V8 would give the function a node sits in: a declaration's name, a method's `Class.method`, the
 *  variable or property an arrow is assigned to; `(anonymous)` for an inline callback. */
function enclosingFunctionName(node: ts.Node): string {
  for (let n: ts.Node | undefined = node.parent; n; n = n.parent) {
    if (ts.isFunctionDeclaration(n)) return n.name?.text ?? '(anonymous)';
    if (ts.isMethodDeclaration(n) || ts.isGetAccessor(n) || ts.isSetAccessor(n)) {
      const owner = n.parent;
      const ownerName = (ts.isClassDeclaration(owner) || ts.isClassExpression(owner)) && owner.name ? `${owner.name.text}.` : '';
      return `${ownerName}${n.name.getText()}`;
    }
    if (ts.isFunctionExpression(n) || ts.isArrowFunction(n)) {
      if (ts.isFunctionExpression(n) && n.name) return n.name.text;
      const p = n.parent;
      if (ts.isVariableDeclaration(p) && ts.isIdentifier(p.name)) return p.name.text;
      if (ts.isPropertyAssignment(p)) return p.name.getText();
      return '(anonymous)';
    }
  }
  return '(module)';
}

function topLevelDeclarations(sf: ts.SourceFile): Map<string, ts.Declaration> {
  const out = new Map<string, ts.Declaration>();
  for (const stmt of sf.statements) {
    if ((ts.isFunctionDeclaration(stmt) || ts.isClassDeclaration(stmt) || ts.isInterfaceDeclaration(stmt) || ts.isTypeAliasDeclaration(stmt) || ts.isEnumDeclaration(stmt)) && stmt.name) {
      out.set(stmt.name.text, stmt);
    } else if (ts.isVariableStatement(stmt)) {
      for (const d of stmt.declarationList.declarations) if (ts.isIdentifier(d.name)) out.set(d.name.text, d);
    }
  }
  return out;
}

/** The first declaration of `name` inside `scope` that is not a top-level one of the file: a `const`, a
 *  parameter, a destructured binding, an inner function. With a function as scope, rule 1b; with the file,
 *  the reason a token stayed plain. */
function findLocal(scope: ts.Node, name: string): ts.Declaration | null {
  const sf = scope.getSourceFile();
  const topLevel = topLevelDeclarations(sf).get(name);
  let found: ts.Declaration | null = null;
  const visit = (node: ts.Node): void => {
    if (found) return;
    if ((ts.isVariableDeclaration(node) || ts.isParameter(node) || ts.isBindingElement(node) || ts.isFunctionDeclaration(node)) && node.name && ts.isIdentifier(node.name) && node.name.text === name && node !== topLevel) {
      found = node;
      return;
    }
    ts.forEachChild(node, visit);
  };
  visit(scope);
  return found;
}


/** An expression with the parentheses and the type assertions around it: what its use is read from. */
function unwrapped(node: ts.Node): ts.Node {
  let expr = node;
  while (ts.isParenthesizedExpression(expr.parent) || ts.isAsExpression(expr.parent) || ts.isNonNullExpression(expr.parent) || ts.isSatisfiesExpression(expr.parent)) expr = expr.parent;
  return expr;
}

/** A call as the source writes it, in short: its callee, then the string literals among its arguments. A call
 *  inside the callee keeps its own literals and nothing else: `emitter.on('change')`, `Promise.resolve(…).then`. */
function written(call: ts.CallExpression | ts.NewExpression): string {
  const literals = (of: ts.CallExpression | ts.NewExpression) => (of.arguments ?? []).flatMap((a) => (ts.isStringLiteralLike(a) ? [`'${a.text}'`] : []));
  const callee = (expr: ts.Expression): string => {
    if (ts.isPropertyAccessExpression(expr)) return `${callee(expr.expression)}.${expr.name.text}`;
    if (ts.isCallExpression(expr)) return `${callee(expr.expression)}(${literals(expr).join(', ') || (expr.arguments.length ? '…' : '')})`;
    const text = expr.getText().replace(/\s+/g, ' ');
    return text.length > 40 ? `${text.slice(0, 39)}…` : text;
  };
  const own = literals(call);
  return `${callee(call.expression)}${own.length ? `(${own.join(', ')})` : ''}`;
}

/** A call that takes a function to stop calling it, by the last name of its callee: handing it there sets up no call. */
const TAKES_BACK = /(?:^|\.)(?:remove[A-Z]\w*|off|unsubscribe|unobserve)$/;

/** How the source hands an expression on, when it does: an argument of a call, an attribute of an element, the
 *  value of a property, the right side of an assignment. Null for any other use, a call of it above all. */
function handedHow(node: ts.Node): string | null {
  const expr = unwrapped(node);
  const p = expr.parent;
  if ((ts.isCallExpression(p) || ts.isNewExpression(p)) && p.arguments?.some((a) => a === expr)) return TAKES_BACK.test(p.expression.getText()) ? null : `handed to ${written(p)}`;
  if (ts.isJsxExpression(p) && ts.isJsxAttribute(p.parent)) return `handed as ${p.parent.name.getText()} to <${p.parent.parent.parent.tagName.getText()}>`;
  if ((ts.isPropertyAssignment(p) && p.initializer === expr) || ts.isShorthandPropertyAssignment(p)) {
    const literal = unwrapped(p.parent);
    const holder = literal.parent;
    const where = (ts.isCallExpression(holder) || ts.isNewExpression(holder)) && holder.arguments?.some((a) => a === literal) ? ` in ${written(holder)}`
      : ts.isVariableDeclaration(holder) && ts.isIdentifier(holder.name) ? ` of ${holder.name.text}` : '';
    return `set as ${p.name.getText()}${where}`;
  }
  if (ts.isBinaryExpression(p) && p.operatorToken.kind === ts.SyntaxKind.EqualsToken && p.right === expr) return `set as ${p.left.getText().replace(/\s+/g, ' ')}`;
  return null;
}

/** Whether a reference is a call of what it names: the callee of a call, through a member of it (`f.call(…)`,
 *  `gateway.read(…)`) or not, or the tag of an element. */
function callsIt(id: ts.Identifier): boolean {
  if ((ts.isJsxOpeningElement(id.parent) || ts.isJsxSelfClosingElement(id.parent)) && id.parent.tagName === id) return true;
  let expr = unwrapped(id);
  while (ts.isPropertyAccessExpression(expr.parent)) expr = unwrapped(expr.parent);
  return (ts.isCallExpression(expr.parent) || ts.isNewExpression(expr.parent)) && expr.parent.expression === expr;
}

/** Whether an `await` or a `yield` of the function itself, a nested function's left out, is over before a place. */
function suspendsBefore(fn: ts.FunctionLikeDeclaration, pos: number): boolean {
  let found = false;
  const visit = (node: ts.Node): void => {
    if (found || node.pos >= pos || (node !== fn && isFunctionNode(node))) return;
    if ((ts.isAwaitExpression(node) || ts.isYieldExpression(node)) && node.end <= pos) found = true;
    else if (ts.isForOfStatement(node) && node.awaitModifier && node.expression.end <= pos) found = true;
    else ts.forEachChild(node, visit);
  };
  visit(fn);
  return found;
}

/** Whether a place of a function is past a wait of its own, for a function a reference can name: who called it
 *  first is then on no stack, and where it is handed on may be none of its callers. */
const resumedAt = (fn: ts.FunctionLikeDeclaration, pos: number): boolean => nameNode(fn) !== null && !namedInline(fn) && suspendsBefore(fn, pos);

const lineOf = (node: ts.Node) => node.getSourceFile().getLineAndCharacterOfPosition(node.getStart()).line + 1;

/** The identifier a function is known by: its own name, else the variable or property it is assigned to. */
function nameNode(fn: ts.FunctionLikeDeclaration): ts.Identifier | null {
  if (fn.name && ts.isIdentifier(fn.name)) return fn.name;
  const p = fn.parent;
  if (ts.isVariableDeclaration(p) && ts.isIdentifier(p.name)) return p.name;
  if (ts.isPropertyAssignment(p) && ts.isIdentifier(p.name)) return p.name;
  return null;
}

/** Whether a function is written where it is used, under a name of its own no code outside it can refer to. */
const namedInline = (fn: ts.FunctionLikeDeclaration): boolean => ts.isFunctionExpression(fn) && fn.name !== undefined;

/** The nearest NAMED function a node sits in (an inline callback belongs to the function that holds it). */
function namedOwner(node: ts.Node): Owner | null {
  for (let fn = enclosingFunctionNode(node); fn; fn = enclosingFunctionNode(fn)) {
    const name = nameNode(fn);
    if (name) return { fn, name };
  }
  return null;
}
