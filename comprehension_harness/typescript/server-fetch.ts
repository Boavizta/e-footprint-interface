/**
 * `serverFetch` — the declared server steps (`server-steps.ts`) as a `fetch`,
 * for a test that runs the app's real client with no browser: a narrative
 * test. Where the client resolves the global `fetch` at each call,
 *
 *   const server = serverFetch(state, [readPreferences, savePreferences]);
 *   vi.stubGlobal('fetch', server.fetch);
 *
 * puts the steps where the network was: the app builds its real request, the
 * step that request is answers it from `state`, and the test asserts by step
 * name — `server.sentTo('save-preferences')`. It is the vitest twin of
 * `serverStep` in `journey.ts`, over the same declarations.
 *
 * A request no step answers is answered 501 and kept; `assertAllAnswered()`,
 * called when the test ends, throws with each method and URL once. Answered,
 * not rejected: a client may fold a rejected fetch into an error the app logs
 * and survives, after retries of its own.
 */
import { addStep, answerRequest, bindStep, unansweredLines, type BoundStep, type ServerCall, type ServerStep } from './server-steps';

export interface ServerFetch {
  fetch: typeof fetch;
  /** Every call a step answered, in order. */
  calls: ServerCall[];
  /** The calls the named step answered, in order. Throws on a name the test does not answer. */
  callsTo: (name: string) => ServerCall[];
  /** What the named step was sent, one entry per call. */
  sentTo: (name: string) => unknown[];
  /** Throws when a request reached no step, or a step could not answer. */
  assertAllAnswered: () => void;
}

export function serverFetch<S>(server: S, steps: ReadonlyArray<ServerStep<S>>): ServerFetch {
  const bound: BoundStep[] = [];
  for (const step of steps) addStep(bound, bindStep(step, server));
  const calls: ServerCall[] = [];
  const unanswered: string[] = [];
  const broken: string[] = [];

  const answer: typeof fetch = async (input, init) => {
    const asRequest = typeof input === 'object' && 'url' in input ? input : null;
    const url = new URL(asRequest ? asRequest.url : String(input));
    const method = (init?.method ?? asRequest?.method ?? 'GET').toUpperCase();
    const headers: Record<string, string> = {};
    new Headers(init?.headers ?? asRequest?.headers).forEach((value, name) => { headers[name.toLowerCase()] = value; });
    const line = `${method} ${url.pathname}${url.search}`;
    const body = init?.body ?? null;
    if (body !== null && typeof body !== 'string') {
      broken.push(`${line} — a body that is no string (${Object.prototype.toString.call(body)})`);
      return new Response(null, { status: 501 });
    }
    let found: ReturnType<typeof answerRequest>;
    try {
      found = answerRequest(bound, { method, url, headers, sent: body ? JSON.parse(body) : null });
    } catch (err) {
      broken.push(`${line} — ${err instanceof Error ? err.message : String(err)}`);
      return new Response(null, { status: 501 });
    }
    if (!found) {
      unanswered.push(line);
      return new Response(JSON.stringify({ message: `no server step answers ${line}` }), { status: 501, headers: { 'content-type': 'application/json' } });
    }
    calls.push(found.call);
    const { status, body: answered, headers: answerHeaders } = found.answer;
    return new Response(answered === undefined ? null : JSON.stringify(answered), {
      status,
      headers: { ...(answered === undefined ? {} : { 'content-type': 'application/json' }), ...answerHeaders },
    });
  };

  const callsTo = (name: string) => {
    if (!bound.some((b) => b.step.name === name)) throw new Error(`serverFetch: the test answers no step named "${name}"`);
    return calls.filter((call) => call.name === name);
  };

  return {
    fetch: answer,
    calls,
    callsTo,
    sentTo: (name) => callsTo(name).map((call) => call.sent),
    assertAllAnswered: () => {
      const parts: string[] = [];
      if (unanswered.length > 0) {
        parts.push(`${unanswered.length} call(s) reached no server step — every call the code under test makes is a named step:`, ...unansweredLines(unanswered));
      }
      if (broken.length > 0) parts.push('a server step could not answer:', ...unansweredLines(broken));
      if (parts.length > 0) throw new Error(parts.join('\n'));
    },
  };
}
