import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';

const TOOLS = dirname(dirname(fileURLToPath(import.meta.url)));
const dirs: string[] = [];
afterEach(() => { for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true }); });

function repository(journeys: string[] = []) {
  const root = mkdtempSync(join(tmpdir(), 'comprehension-map-'));
  dirs.push(root);
  const put = (file: string, text: string) => {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), text);
  };
  for (const file of ['map.mjs', 'project.mjs', 'map-log.mjs']) copyFileSync(join(TOOLS, file), join(root, file));
  put('comprehension.config.json', JSON.stringify({
    cache: 'cache', docs: 'docs',
    commands: { journeys, tool: [process.execPath, '-e', 'require("node:fs").writeFileSync("unexpected-run", "tool")'], tests: [] },
    tests: { roots: ['tests/'], journeys: '^tests/journeys/', narrative: [] },
  }));
  const intent = '# Example\n\n## The change\n\nBuild a model.\n';
  put('docs/features/example/spec.md', intent);
  const run = (feature = 'example') => spawnSync(process.execPath, ['map.mjs', 'spec', feature], { cwd: root, encoding: 'utf8' });
  return { root, put, intent, run };
}

describe('map narrative, step and where', () => {
  it('print an arrival where it came, and under a step what it comes after', () => {
    const { root, put } = repository();
    const site = { file: 'src/list.ts', stops: 1, range: null, reachedBy: { tests: 0, files: [] }, named: [], callers: [], callees: [], cause: 'The buyer opens the list.' };
    mkdirSync(join(root, 'cache/stories'), { recursive: true });
    put('cache/map/narratives.json', JSON.stringify({ builtAt: '2026-01-01T00:00:00.000Z', inputs: {}, narratives: [{
      slug: 'the-list-opens', kind: 'product', title: 'The list opens', summary: '', file: 'tests/list.test.ts', line: 1, canonical: 'opens', variants: [],
      steps: [{ ...site, n: 1, line: 3, fn: 'List', sentence: 'It is empty.' }, { ...site, n: 2, line: 9, fn: 'List', sentence: 'It is shown.', after: { arrivals: ['the-rows'], via: 'The answer renders the list.' } }],
      arrivals: [{ name: 'the-rows', file: 'src/read.ts', line: 5, fn: 'readRows', sentence: 'The read answers.', before: 2 }],
      branches: [], ridesOn: [], exercisedBy: [], editedSince: [],
    }] }));
    const ask = (...args: string[]) => {
      const asked = spawnSync(process.execPath, ['map.mjs', ...args], { cwd: root, encoding: 'utf8' });
      expect(asked.status, asked.stderr).toBe(0);
      return asked.stdout;
    };
    expect(ask('narrative', 'the-list-opens')).toContain(['  1. It is empty.', '     src/list.ts:3  in List', '  ◆ the-rows: The read answers.', '     src/read.ts:5  in readRows',
      '  2. It is shown.', '     src/list.ts:9  in List', '     ↳ after the-rows — The answer renders the list.'].join('\n'));
    expect(ask('step', 'the-list-opens#2')).toContain('↳ after the-rows — The answer renders the list.');
    expect(ask('where', 'readRows')).toContain('arrival the-rows of the-list-opens, needed by step 2  src/read.ts:5  in readRows');
  });
});

describe('map spec and optional screen journeys', () => {
  it('reads the current spec without snapshots or tool runs when journeys are disabled', () => {
    const { root, put, intent, run } = repository();
    // Even a leftover journey snapshot must not substitute its older text for the spec.
    put('cache/map/spec-example.json', JSON.stringify({ intent: 'Old text' }));
    const result = run();
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain(intent.trim());
    expect(result.stdout).not.toContain('Old text');
    expect(existsSync(join(root, 'unexpected-run'))).toBe(false);
    expect(existsSync(join(root, 'cache/map/narratives.json'))).toBe(false);
    const missing = run('missing');
    expect(missing.status).toBe(1);
    expect(missing.stderr).toContain('no spec docs/features/missing/spec.md');
  });

  it('retains planned screens and cases from snapshots when journeys are configured', () => {
    const { root, put, intent, run } = repository(['run-journeys']);
    const builtAt = '2026-01-01T00:00:00.000Z';
    put('cache/map/narratives.json', JSON.stringify({ builtAt, inputs: {}, narratives: [] }));
    mkdirSync(join(root, 'cache/stories'), { recursive: true });
    const spec = {
      builtAt, inputs: {}, intent,
      journeys: [{ slug: 'checkout', name: 'Pay', file: 'tests/journeys/pay.ts', who: 'buyer', wants: 'pay', now: 'a basket',
        path: ['basket'], unreached: [], changed: [{ id: 'basket', why: 'Review',
          planned: { what: 'Show the total', mockup: 'total.html' }, todos: [{ title: 'Total includes tax', line: 12 }] }] }],
      rides: { narratives: [], orphans: [], silent: [], server: [] },
    };
    put('cache/map/spec-example.json', JSON.stringify(spec));
    const result = run();
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain('planned: Show the total');
    expect(result.stdout).toContain('Total includes tax');
    expect(result.stdout).toContain('mockup:  total.html');
    // Configured journeys must still demand fresh captures after their test changes.
    put('cache/map/spec-example.json', JSON.stringify({ ...spec, inputs: { 'tests/journeys/pay.ts': 0 } }));
    const stale = run();
    expect(stale.status).toBe(1);
    expect(stale.stderr).toContain('changed since its captures were taken — run-journeys');
  });
});

describe('map brief of a built piece', () => {
  it('prints a place that is code as its clause, without what its planned call expected', () => {
    const { root, put } = repository();
    mkdirSync(join(root, 'cache/stories'), { recursive: true });
    put('cache/map/narratives.json', JSON.stringify({ builtAt: '2026-01-01T00:00:00.000Z', inputs: {}, narratives: [], plans: [{
      feature: 'example', approved: { approvedOn: '2026-01-01', base: 'abc12345', file: 'docs/features/example/plan.approved.json' },
      doc: { file: 'docs/features/example/plan.md', title: 'Example', lead: [], lots: [], sections: [] }, groups: [], rules: [], moves: [], failures: [], delta: [],
      pieces: [{
        slug: 'cut', doc: { what: 'Cuts.', why: [], notes: [] }, bug: null, decidedIn: [], sites: [], statics: [], todos: [], sql: [], commits: [],
        built: {
          sites: ["changed src/due.ts in due — The amount due loses the card. ⇒ {'due': 6} ⇒ distinct id", "evidence src/due.ts in due — The card is not deducted. ⇒ {'due': total - card}"],
          comments: ['changes docs/due.md — The page says a card ⇒ a deduction.'],
        },
      }],
    }] }));
    const asked = spawnSync(process.execPath, ['map.mjs', 'brief', 'example#cut'], { cwd: root, encoding: 'utf8' });
    expect(asked.status, asked.stderr).toBe(0);
    expect(asked.stdout).toContain(['    built       src/due.ts in due — The amount due loses the card.', '    built       docs/due.md — The page says a card ⇒ a deduction.',
      "    evidence    src/due.ts in due — The card is not deducted. ⇒ {'due': total - card}  · gone with the fix"].join('\n'));
  });
});


describe('map brief', () => {
  it('tells the place a comment named by its id while it is planned, and by the function of its built call once it is code', () => {
    const { root, put } = repository();
    mkdirSync(join(root, 'cache/stories'), { recursive: true });
    put('src/hooks.py', 'class Member:\n    # the comment that announces the hook\n\n    def pre_delete(self):\n        pass\n');
    const piece = (slug: string, over: object) => ({ slug, sites: [], statics: [], todos: [], sql: [], doc: null, bug: null, decidedIn: [], built: { sites: [], comments: [] }, takenBack: { sites: [], comments: [] }, reproduced: [], marks: [], ids: {}, commits: [], ...over });
    const HOOK = 'changes src/hooks.py — A can_delete hook names the holders that block.';
    const DOC = 'changes docs/deletion.md — The page says which holders block.';
    put('cache/map/narratives.json', JSON.stringify({ builtAt: '2026-01-01T00:00:00.000Z', inputs: {}, narratives: [], plans: [{
      feature: 'example', approved: null, doc: null, groups: [], rules: [], moves: [], failures: [], delta: null,
      pieces: [
        piece('hook-planned', { statics: [{ feature: 'example', slug: 'hook-planned', place: 'the-hook', file: 'src/hooks.py', line: 2, column: 7, text: 'A can_delete hook names the holders that block.', removes: false, on: null }] }),
        piece('hook-built', { built: { sites: [], comments: [HOOK, DOC] }, ids: { 'the-hook': HOOK }, marks: [{ place: 'the-hook', file: 'src/member.py', line: 4, column: 9, fn: 'Member.can_delete' }] }),
      ],
    }] }));
    const brief = (slug: string) => { const asked = spawnSync(process.execPath, ['map.mjs', 'brief', `example#${slug}`], { cwd: root, encoding: 'utf8' }); expect(asked.status, asked.stderr).toBe(0); return asked.stdout; };
    const planned = brief('hook-planned');
    expect(planned).toContain('  static   src/hooks.py:2  :the-hook — A can_delete hook names the holders that block.');
    expect(planned).toContain("    once it is code: built('example#hook-planned:the-hook') stands where the change is");
    const built = brief('hook-built');
    // The call says where the code is, the file included: the hook may stand elsewhere than its comment did.
    expect(built).toContain('    built       src/member.py in Member.can_delete — A can_delete hook names the holders that block.');
    // A comment that named no place is its file, as before.
    expect(built).toContain('    built       docs/deletion.md — The page says which holders block.');
  });
});

/** A repository whose snapshot holds one plan, `example`, and what a verb of the map answers of it. */
function planned(plan: Record<string, unknown>) {
  const made = repository();
  mkdirSync(join(made.root, 'cache/stories'), { recursive: true });
  made.put('cache/map/narratives.json', JSON.stringify({ builtAt: '2026-01-01T00:00:00.000Z', inputs: {}, narratives: [], plans: [{
    feature: 'example', approved: { approvedOn: '2026-01-01', base: 'abc12345', file: 'docs/features/example/plan.approved.json' },
    doc: { file: 'docs/features/example/plan.md', title: 'Example', lead: [], lots: [], sections: [] }, pieces: [], groups: [], rules: [], moves: [], failures: [], delta: [], ...plan,
  }] }));
  const ask = (...args: string[]) => {
    const asked = spawnSync(process.execPath, ['map.mjs', ...args], { cwd: made.root, encoding: 'utf8' });
    expect(asked.status, asked.stderr).toBe(0);
    return asked.stdout;
  };
  return { ...made, ask };
}

describe('map reach', () => {
  it('lists the tests that cross a built place through its `built` call, and names the built places that hold none', () => {
    const site = (line: number, titles: string[]) => ({ file: 'src/read.ts', line, fn: 'read', reachedBy: [{ file: 'tests/test_read.py', tests: titles.length, titles }] });
    const built = 'changed src/read.ts in read — Skip plots.';
    const { ask } = planned({ pieces: [{
      slug: 'skip-plots', sites: [site(9, ['reads a row'])], marks: [{ ...site(4, ['reads a row', 'skips a plot']), place: 'select' }], ids: { select: built }, statics: [], todos: [],
      built: { sites: [built, 'removed src/draw.ts in draw — The plot goes.', 'evidence src/read.ts in read — A plot is read.'], comments: ['changes src/types.ts — The row loses its plot.', 'removes tests/test_draw.py — Its test goes.'] },
    }] });
    expect(ask('reach', 'example#skip-plots')).toBe([
      '#skip-plots — 2 tests in 1 file reach its 2 sites today   (the number after a title: how many of the 2 it reaches)', '',
      'tests/test_read.py — 2', '    reads a row  · 2', '    skips a plot  · 1', '',
      'NOT LISTED ABOVE — the tests of 2 built places that hold no `built` call: crossed by no run, so find them by the symbol', '    removed src/draw.ts in draw', '    changes src/types.ts', '', '',
    ].join('\n'));
  });
});

describe('map affected work', () => {
  it('marks as named by no edit the lines that owe one, below the note and the lines beside, which owe none', () => {
    const edit = (what: string) => ({ change: { what, why: 'Why.', commits: [] }, lines: [] });
    const unit = (name: string, ...unclaimed: Array<{ facet: string; text: string }>) => ({ kind: 'piece', name, state: 'changed', reason: 'given', facets: [],
      edits: [edit('One'), edit('Two')], unclaimed: unclaimed.map((l) => ({ sign: '+', ...l })) });
    const note = { facet: 'notes', text: 'The trial runs on a copy.' };
    const beside = { facet: 'beside', text: 'function src/read.ts in read — changed, and no place of the plan names it' };
    const { ask } = planned({ delta: [unit('#listed', note, beside), unit('#owed', { facet: 'sites', text: 'changed src/read.ts in read — Skip plots.' }, note)] });
    const [listed, owed] = ask('plan', 'example').split('changed piece #owed');
    expect(listed).toContain(['    + notes: The trial runs on a copy.', `    + beside: ${beside.text}`].join('\n'));
    expect(listed).not.toContain('NAMED BY NO EDIT');
    expect(owed).toContain(['    + notes: The trial runs on a copy.', '    NAMED BY NO EDIT:', '      + sites: changed src/read.ts in read — Skip plots.'].join('\n'));
  });

  it('prints affected annotations and complete split scopes with their approved and proposed behavior', () => {
    const { root, put } = repository();
    mkdirSync(join(root, 'cache/stories'), { recursive: true });
    const version = { piece: '#old', facet: 'sites', text: 'changed src/read.ts in read — Skip plots.', file: 'src/read.ts', fn: 'read', places: ['select'], lot: null };
    put('cache/map/narratives.json', JSON.stringify({ builtAt: '2026-01-01T00:00:00.000Z', inputs: {}, narratives: [], plans: [{
      feature: 'example', approved: { approvedOn: '2026-01-01', base: 'abc12345', file: 'docs/features/example/plan.approved.json' },
      doc: { file: 'docs/features/example/plan.md', title: 'Example', lead: [], lots: [], sections: [] }, pieces: [], groups: [], rules: [], moves: [], failures: [],
      delta: [{ kind: 'piece', name: '#new', state: 'changed', reason: 'given', facets: [], unclaimed: [], edits: [{
        change: { what: 'Skip setup', why: 'Scripts do not need it.', commits: [] }, lines: [], invalidAffects: [],
        split: {
          approved: { piece: '#old', statement: 'Generate and publish.', reason: ['Keep the approved assumptions.'] },
          extracted: { piece: '#new', statement: 'Generate independently.', reason: ['Review before publication.'] },
          remaining: { piece: '#old', statement: 'Publish generated artifacts.', reason: ['Keep the existing website build.'] },
        },
        affected: [{ reference: '#new:select', status: 'changed', before: version,
          after: { ...version, piece: '#new', lot: '1 · tools', text: 'changed src/read.ts in read — Skip plots and setup.', line: 10 } }],
      }] }],
    }] }));
    const asked = spawnSync(process.execPath, ['map.mjs', 'plan', 'example'], { cwd: root, encoding: 'utf8' });
    expect(asked.status, asked.stderr).toBe(0);
    expect(asked.stdout).toContain('split from #old');
    expect(asked.stdout).toContain('previously approved #old: Generate and publish.');
    expect(asked.stdout).toContain('Keep the approved assumptions.');
    expect(asked.stdout).toContain('extracted into #new: Generate independently.');
    expect(asked.stdout).toContain('remaining in #old: Publish generated artifacts.');
    expect(asked.stdout).toContain('affects #new:select — changed');
    expect(asked.stdout).toContain('approved: #old · no delivery recorded · changed src/read.ts in read — Skip plots.');
    expect(asked.stdout).toContain('proposed: #new · lot 1 · tools · changed src/read.ts in read — Skip plots and setup. (src/read.ts:10)');
  });
});
