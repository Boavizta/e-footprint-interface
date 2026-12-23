/**
 * `narrate` — a narrative step written at the line it describes — `event`,
 * the cause the steps answer, and `arrival`, data a later step waits for.
 *
 * A project's own copy of `comprehension_harness/typescript/narrate.ts`, word
 * for word: the reference is edited, then copied, and a test of the stack holds
 * the two the same. It stands in the project's code, which imports nothing of
 * the harness, at the path `stack.calls` of `comprehension.config.json` names
 * for the tools. One copy a project: a second would be a second module
 * instance, and a collector installed into one would hear nothing of the
 * other, so every import of the calls leads to this file. It imports nothing
 * and touches no DOM: any runtime the project has can load it.
 *
 * A no-op unless a collector is installed, which only a test setup does
 * (`comprehension_harness/typescript/collector.ts`). Where no bundler strips
 * the call, it runs, finds no collector and returns, its watch never read.
 *
 * The call records nothing itself: it hands
 * the collector its sentence, its watch thunk and a fresh `Error`, whose V8
 * stack names the call site, so no link is ever written by hand. A step needs
 * no id: its identity is derived from the call site — `<file>#<function>#<ordinal>`,
 * the ordinal counting the `narrate` sites of one function in source order. A
 * step of a narrative that was planned keeps the id it was planned under, below.
 *
 * The sentence is markdown-lite: `**bold**` for the rule the step enacts,
 * backticks for a code symbol (linked to its declaration when the renderer can
 * resolve it), nothing else; how to write one, and the sixty words and one
 * bold `comprehension-render --check` holds it to, is `comprehension_harness/workflow-formats.md`
 * § "A `narrate` sentence". The watch is a thunk the collector calls, so that
 * `/* @__PURE__ *\/ narrate(...)` drops the call, its sentence AND its watch
 * expressions from the production build — a plain object argument left its
 * property reads behind as dead statements.
 *
 * A narrative is declared where its story is produced: the test file's
 * `narrative(title, …)` (`comprehension_harness/typescript/declare.ts`)
 * wraps `describe`; the docblock above it is the summary; `canonical()` marks
 * the reference case when it is not the first.
 *
 * `event` is the same call for a cause: a user action, written at its handler in
 * the product's code so it fires in any test that performs the action; an
 * external cause, written in the test at the write that simulates it. The
 * renderer opens a segment at each event and groups the steps that follow under
 * it. Sentence convention: the subject is the actor — "The user taps …", "A
 * late answer lands …".
 *
 * `section('<headline>')` opens a chapter of a long chain: "The answer is
 * settled". It is written by hand beside the first step it heads, and the pages
 * group under it the steps that follow, until the next section or the next cause.
 * It is no step and no cause, and a chain that reads well without one has none.
 *
 * `arrival('<name>', '<sentence>', watch)` marks data that has come: the answer
 * of a read, on the line after its `await`. It says the answer is there, not that
 * anything was rendered or started from it. It opens no segment: where reads
 * overlap, what came last is no cause of what runs next. The steps that need it
 * say so: `narrate('<sentence>', watch, { after: ['<name>', …], via: '<how>' })`
 * names every arrival the step needs, and in one sentence how they lead to it (a
 * render, a commit, an effect), which no run records. Both are literals read from
 * the source; the collector is handed neither.
 *
 * `planned` is a site of a feature's plan, written in the code before the code:
 * `planned('<feature>#<slug>:<place>', '<what changes here, in one clause>')` on
 * existing code where a change lands (the place is the site's own id within its
 * piece, which the `built` call that replaces it carries), `planned.remove(…)` in a function that
 * goes, or as the only body of an empty shell (a new export with its real
 * signature, which throws `planned: <feature>#<slug>` right after the call so a
 * caller that reaches it by mistake fails loudly). The slug names a piece of the
 * plan and several sites share one: a piece is every site tagged with it, a
 * `planned` call, an `it.todo('<feature>#<slug>: …')`, or, where there is no
 * runtime line, a comment that opens with the word `@planned` and the same tag.
 * The call fires like any site, so the stories say which tests and which
 * canonical steps cross each planned change, and in what order; the renderer
 * draws the feature's plan page from the sites and the archive gate requires
 * none left.
 *
 * `planned.evidence('<feature>#<slug>', '<what is seen here today>', watch, { expect })`
 * is a place a bug shows, written while it is diagnosed: it marks no change and
 * goes with the fix. Both it and `planned` take a fourth argument, what the place
 * should see: `expect`, a key of the watch each, as an object literal, or a thunk
 * where the right value depends on the crossing (a line crossed for many rows,
 * each with its own), called by the collector as a watch is; `distinct`, the keys
 * of the watch each crossing should see a value of its own for (a key, or a list),
 * for a bug no crossing shows alone. The plan's page sets what the reproduction
 * saw against it. On a `planned` call alone, `today` says what the place does now,
 * where the change replaces, removes or moves something its clause does not say.
 * The source index reads all three from the source, as written, and refuses
 * anything but those literals, so the call stays inert.
 *
 * `narrate.planned('<flow>:<step>', '<sentence>', { changes: ['<feature>#<slug>:<place>'] })`
 * is a step of a narrative planned before its first run, at the code that will
 * tell it: read from the source alone, it records nothing, under a collector
 * too. `changes` names the places of a plan the step explains, and is left out
 * for what the code does already. The narrative declares the order of its steps
 * (`narrative('…', { steps: ['<flow>:<step>', …] }, …)` of `declare.ts`). Built,
 * the step becomes `narrate('<sentence>', watch, { step: '<flow>:<step>' })`, at
 * the operation it tells, and keeps its id; `undefined` stands for no watch.
 *
 * `built('<feature>#<slug>:<place>')` stands where a `planned` call stood once
 * its place is code, until the feature is archived: it names the place of the
 * plan by its id and says nothing else, since the clause is the approval's.
 * It fires like any site, so the stories go on saying which step each built
 * place lands in, and the commit that wrote the line is the one that built it.
 *
 * Behaviourally inert, so a pure function may call it. Not a level of the
 * project's logger: documentation must never cost production a write.
 */

export type NarrateWatch = () => Record<string, unknown>;

export type NarrateKind = 'step' | 'event' | 'section' | 'arrival' | 'canonical' | 'planned';

/** The piece of a plan a site belongs to: `<feature>#<slug>`, both kebab-case, and the place of the piece the
 *  site is, when the tag names one: `<feature>#<slug>:<place>`. */
export interface PlannedTag {
  /** The feature's folder, by its name. */
  feature: string;
  /** The piece's name, unique per feature; every site tagged with it is one piece. */
  slug: string;
  /** The place's id, unique per piece: what the `built` call that replaces a `planned` one carries. */
  place?: string;
}

/** A `planned` site on existing code: the change it announces, or `evidence`, a place a bug shows, which marks
 *  none. An added site is a shell, read from the source alone. */
export interface PlannedSite extends PlannedTag {
  change: 'changed' | 'removed' | 'evidence' | 'built';
}

/** What a place should see (`planned`, `planned.evidence`): the expected values, a key of the watch each, or a
 *  thunk giving them at each crossing; the keys of the watch each crossing should see its own value for. */
export interface PlannedExpectation {
  expect?: Record<string, unknown> | (() => Record<string, unknown>);
  distinct?: string | readonly string[];
}

/** What a `planned` call says beside its clause: what the place should see, and what it does `today`, read from
 *  the source alone. */
export interface PlannedDetail extends PlannedExpectation {
  today?: string;
}

// A literal, so the bundler sees no side effect and drops it with the calls.
const PLANNED_TAG = /^([a-z0-9]+(?:-[a-z0-9]+)*)#([a-z0-9]+(?:-[a-z0-9]+)*)(?::([a-z0-9]+(?:-[a-z0-9]+)*))?$/;

/** `<feature>#<slug>` or `<feature>#<slug>:<place>` taken apart; null when it is not kebab-case names around
 *  one `#`, and one `:` when it names a place. */
export function parsePlannedTag(tag: string): PlannedTag | null {
  const m = PLANNED_TAG.exec(tag);
  return m ? { feature: m[1], slug: m[2], ...(m[3] ? { place: m[3] } : {}) } : null;
}

export interface NarrateHit {
  kind: NarrateKind;
  sentence: string;
  /** Called by the collector, never by `narrate`; a throw is recorded, not raised. */
  watch: NarrateWatch | undefined;
  /** Created inside `record`: the first frame outside this file is the call site. */
  error: Error;
  /** Only on a `planned` hit. */
  planned?: PlannedSite;
  /** Only on a `planned` hit whose site says what it should see; a thunk is called by the collector. */
  expect?: PlannedExpectation['expect'];
  /** Only on a step that keeps the id it was planned under: `<flow>:<step>`. */
  step?: string;
}

export type NarrateCollector = (hit: NarrateHit) => void;

let collector: NarrateCollector | null = null;

/** Test-only. `null` uninstalls. */
export function installNarrateCollector(next: NarrateCollector | null): void {
  collector = next;
}

function record(kind: NarrateKind, sentence: string, watch: NarrateWatch | undefined, also?: Pick<NarrateHit, 'planned' | 'expect' | 'step'>): void {
  if (collector === null) return;
  collector({ kind, sentence, watch, error: new Error(kind), ...also });
}

/**
 * What a step says beside its sentence: `step`, the id it was planned under;
 * `after`, the arrivals it needs, and `via`, how they lead to it, which go together.
 */
export type NarrateOptions = { step?: string } & (
  | { after: readonly [string, ...string[]]; via: string }
  | { after?: undefined; via?: undefined }
);

function narrateStep(sentence: string, watch?: NarrateWatch, said?: NarrateOptions): void {
  record('step', sentence, watch, said?.step !== undefined ? { step: said.step } : undefined);
}

/**
 * A narrative step: what happens here, at the line it happens. `said` keeps the id of a step that was
 * planned, and names the arrivals the step needs; `narrate.planned(…)` is a planned step before it is built.
 * Annotated pure as `planned` is, below.
 */
export const narrate = /* @__PURE__ */ Object.assign(narrateStep, {
  /** An intended step, read from the source alone: even a test run records no crossing of it. In a narrative
   *  that runs, it is a step a plan adds, or under the id of a step that runs what that step will say and where;
   *  `narrate.planned.remove(…)` marks a step the plan takes off. */
  planned: /* @__PURE__ */ Object.assign(
    (_step: string, _sentence: string, _links?: { changes: readonly string[] }): void => {},
    { remove(_step: string, _links?: { changes: readonly string[] }): void {} },
  ),
});

/** A cause: the action or the world event the steps that follow answer. */
export function event(sentence: string, watch?: NarrateWatch): void {
  record('event', sentence, watch);
}

/** A chapter of a chain: the steps that follow stand under this headline, until the next one or the next cause. */
export function section(headline: string): void {
  record('section', headline, undefined);
}

/**
 * Data that has come, under the name the steps that need it give in `after`: one kebab-case name, one call of
 * that name in the source. The name is read from there, and the collector is handed the sentence and the watch.
 */
export function arrival(_name: string, sentence: string, watch?: NarrateWatch): void {
  record('arrival', sentence, watch);
}

/**
 * Marks the test it is called from as its narrative's canonical case — the one
 * whose story is the page's reference. Without a mark, the first case of the
 * narrative's `describe` is canonical. One call at the top of the `it` body;
 * inert, recorded by the collector as a flag on the story.
 */
export function canonical(): void {
  record('canonical', '', undefined);
}

/** A planned hit; a malformed tag is thrown at the site, where the stack names it. */
function recordPlanned(tag: string, change: PlannedSite['change'], sentence: string, watch: NarrateWatch | undefined, said?: PlannedExpectation): void {
  if (collector === null) return;
  const parsed = parsePlannedTag(tag);
  if (parsed === null) throw new Error(`planned: "${tag}" is not <feature>#<slug> or <feature>#<slug>:<place>, kebab-case names`);
  record('planned', sentence, watch, { planned: { ...parsed, change }, ...(said?.expect !== undefined ? { expect: said.expect } : {}) });
}

/**
 * A site of the plan piece `tag` (`<feature>#<slug>`) on existing code: what
 * this site will do instead once the piece is implemented, in the sentence it
 * will then narrate. In a shell (a new export whose body is this call and a
 * `throw`), the added seam. `planned.remove(…)` marks the function it sits in
 * as one the piece removes. Implementing the piece replaces the call with code
 * plus a `narrate`. `said` is what the place should see once it is built, and
 * what it does today.
 */
function plannedChange(tag: string, sentence: string, watch?: NarrateWatch, said?: PlannedDetail): void {
  recordPlanned(tag, 'changed', sentence, watch, said);
}

/**
 * A place of the plan piece `tag` that is code now: `<feature>#<slug>:<place>`, the place by the id the plan
 * gives it. Written where the `planned` call stood, and taken off when the feature is archived.
 */
export function built(tag: string): void {
  if (collector === null) return;
  const parsed = parsePlannedTag(tag);
  if (parsed === null || parsed.place === undefined) throw new Error(`built: "${tag}" is not <feature>#<slug>:<place>, three kebab-case names`);
  record('planned', '', undefined, { planned: { ...parsed, change: 'built' } });
}

// Annotated pure, or the `Object.assign` survives as a module-level call in the
// bundle (60 bytes of empty shells, measured) once every `planned` is dropped.
export const planned = /* @__PURE__ */ Object.assign(plannedChange, {
  remove(tag: string, sentence: string): void {
    recordPlanned(tag, 'removed', sentence, undefined);
  },
  /** What the bug the piece `tag` fixes shows at this place today, and what it should see. Goes with the fix. */
  evidence(tag: string, sentence: string, watch?: NarrateWatch, said?: PlannedExpectation): void {
    recordPlanned(tag, 'evidence', sentence, watch, said);
  },
});
