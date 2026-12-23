// Reproductions, for `collector.test.ts`: one that fails as declared, one that crosses nothing, one that names its
// cases, one the fix made pass. Their stories are what the collector writes of a bug's evidence.
import { expect } from 'vitest';
import { narrate, planned } from '../../../narrate';
import { observedCases, reproduction } from '../../../declare';

const due = () => 3;

reproduction('demo#cut: counts what is due', () => {
  narrate('The run **reads** what is due.', () => ({ due: due() }));
  expect({ due: due() }).toEqual({ due: 2 });
});

reproduction('demo#cut: sees each row', () => {
  for (const row of [1, 2]) planned.evidence('demo#cut', 'Each row is counted from the first.', () => ({ row, from: 1 }), { expect: () => ({ from: row }), distinct: 'from' });
  expect('counted from the first').toBe('counted from each');
});

reproduction('demo#cut: fails before crossing anything', () => {
  throw new Error('a stale count: 3');
});

reproduction('demo#cut: charges what is due', async () => {
  const cases = observedCases();
  for (const [name, should] of [['a late basket', 2], ['a basket on time', 3]] as const) {
    await cases.see(name, { due: should }, async () => {
      await Promise.resolve();
      planned.evidence('demo#cut', 'The basket is counted.', () => ({ day: 1 }));
      return { due: due() };
    });
  }
  cases.hold();
});

reproduction('demo#cut: passes once fixed', () => {
  expect(due()).toBe(3);
});
