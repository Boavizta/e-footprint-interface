/**
 * A server step, declared once — a step the server takes in a flow, named, and
 * answered from a fixture in every test tier that stops at the network:
 *
 *   - a journey (`journey.ts`, `serverStep(page, step, server)`) answers the
 *     browser's request with it and draws it as a boundary row;
 *   - a narrative test answers the app's own client's `fetch` with it
 *     (`server-fetch.ts`, `serverFetch`).
 *
 * Both tiers therefore name the same step, say the same sentence about it,
 * answer from the same fixture and point at the same `truth`: the test that
 * pins what the real server does there. That test is the tier under the
 * narrative; the declaration is only its stand-in, and it must exist —
 * `declareServerStep` throws on a `truth` that is no file of the project's
 * server tests (`tests.server.roots` of `comprehension.config.json`).
 *
 * A declaration is plain data and one pure function of a small mutable server
 * state, so a save and the read that follows agree. A project keeps its own in
 * a folder of its tests that `tests.server.namedIn` names, one file a resource.
 * Nothing here imports the app: a journey test does not.
 *
 * In both tiers a call that no declared step answers fails the test, naming
 * its method and URL: every call the code under test makes is a named step.
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, layout } from '../config';
import type { ServerCall } from '../stack';

export type ServerMethod = 'GET' | 'HEAD' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

/** A request as a step sees it, whichever tier carried it. */
export interface ServerRequest {
  method: string;
  url: URL;
  /** Header names in lower case. */
  headers: Record<string, string>;
  /** The JSON body; null when the request has none. */
  sent: unknown;
}

export interface ServerAnswer {
  status: number;
  /** Sent as JSON. Absent: an answer with no body. */
  body?: unknown;
  headers?: Record<string, string>;
}

/** `S` is the part of the server's state the step reads and writes. */
export interface ServerStep<S> {
  /** Kebab-case: the step's address, the same in every tier. */
  name: string;
  /** What the server does here, as a sentence whose subject is the server. */
  does: string;
  method: ServerMethod;
  /** The URL shape: the exact pathname, whatever the host… */
  path: string;
  /** …and the query parameters whose value decides which step a request is. A step that names more of them wins. */
  query?: Record<string, string>;
  /** Repo-relative path of the test that pins the real server's behaviour: the fixture stands in for it. */
  truth: string;
  /** What the step is part of whatever the test is about, as "the app's start". A journey's page counts these steps apart from what the action asked for. */
  partOf?: string;
  /** The answer to one request, read from `server` and written to it. */
  answer: (server: S, request: ServerRequest) => ServerAnswer;
}

/** One answer of a named server step, as both tiers record it: the shape the journey pages read (`comprehension_harness/stack.ts`). */
export type { ServerCall };

/** Declares a server step. Throws on a name that is no address and on a `truth` that is no server test on disk. */
export function declareServerStep<S>(step: ServerStep<S>): ServerStep<S> {
  if (!/^[a-z][a-z0-9-]*$/.test(step.name)) throw new Error(`server step "${step.name}" must be kebab-case — it is an address`);
  if (!step.path.startsWith('/')) throw new Error(`server step "${step.name}": path "${step.path}" must be a pathname`);
  if (!layout.isServerTest(step.truth)) {
    throw new Error(`server step "${step.name}" names ${step.truth} as its truth, and a truth is a test of the real server: a file under ${(layout.settings.tests.server?.roots ?? []).join(' or ') || 'a folder "tests.server.roots" names, and the configuration names none'}`);
  }
  if (!existsSync(join(ROOT, step.truth))) {
    throw new Error(`server step "${step.name}" names ${step.truth} as its truth, and that file does not exist under ${ROOT}`);
  }
  return step;
}

/** A step with the state it answers from. */
export interface BoundStep {
  step: ServerStep<never>;
  answer: (request: ServerRequest) => ServerAnswer;
}

export function bindStep<S>(step: ServerStep<S>, server: S): BoundStep {
  return { step, answer: (request) => step.answer(server, request) };
}

const specificity = (step: ServerStep<never>) => Object.keys(step.query ?? {}).length;

function matches(step: ServerStep<never>, method: string, url: URL): boolean {
  if (step.method !== method || step.path !== url.pathname) return false;
  return Object.entries(step.query ?? {}).every(([param, value]) => url.searchParams.get(param) === value);
}

/** Adds a step to the ones a test answers. Two steps that could not be told apart throw here, not at the first request. */
export function addStep(steps: BoundStep[], bound: BoundStep): void {
  const { step } = bound;
  const twin = steps.find((s) => s.step.name === step.name);
  if (twin) throw new Error(`server step "${step.name}" is declared twice for this test`);
  const same = steps.find((s) => s.step.method === step.method && s.step.path === step.path
    && JSON.stringify(Object.entries(s.step.query ?? {}).sort()) === JSON.stringify(Object.entries(step.query ?? {}).sort()));
  if (same) throw new Error(`server steps "${same.step.name}" and "${step.name}" answer the same request: ${step.method} ${step.path}`);
  steps.push(bound);
}

/** The step a request is: the one that matches and names the most query parameters. Null when none does. */
export function stepFor(steps: readonly BoundStep[], method: string, url: URL): BoundStep | null {
  const found = steps.filter((s) => matches(s.step, method, url)).sort((a, b) => specificity(b.step) - specificity(a.step));
  if (found.length > 1 && specificity(found[0].step) === specificity(found[1].step)) {
    throw new Error(`server steps "${found[0].step.name}" and "${found[1].step.name}" both answer ${method} ${url.pathname}${url.search}`);
  }
  return found[0] ?? null;
}

/** Answers a request with the step it is, and says what was answered. Null when no step answers it. */
export function answerRequest(steps: readonly BoundStep[], request: ServerRequest): { answer: ServerAnswer; call: ServerCall } | null {
  const bound = stepFor(steps, request.method, request.url);
  if (!bound) return null;
  const answer = bound.answer(request);
  const { name, does, method, truth, partOf } = bound.step;
  return {
    answer,
    call: { name, does, method, path: request.url.pathname + request.url.search, sent: request.sent, status: answer.status, answered: answer.body ?? null, truth, ...(partOf ? { partOf } : {}) },
  };
}

/** The calls no step answered, each once with its count: the lines of the failure both tiers raise. */
export function unansweredLines(unanswered: readonly string[]): string[] {
  const counts = new Map<string, number>();
  for (const call of unanswered) counts.set(call, (counts.get(call) ?? 0) + 1);
  return [...counts].map(([call, n]) => `  ${call}${n > 1 ? ` (×${n})` : ''}`);
}
