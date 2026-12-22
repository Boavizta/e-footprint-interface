// Watches that cross calls themselves, for `collector.test.ts`: the collector makes those calls, not the app.
import { expect, it } from 'vitest';
import { narrate, planned } from '../../../narrate';

function isLate(due: number): boolean {
  planned('demo#late:compare', 'The day is compared.', () => ({ due }), { expect: () => ({ due: double(due) }) });
  return due < 2;
}

function double(n: number): number {
  narrate('The number is doubled.');
  return n * 2;
}

it('computes a watch that crosses a call, then crosses it itself', () => {
  narrate('The late ones are shown.', () => ({ late: [1, 2, 3].filter(isLate) }));
  narrate('One cannot be read.', () => { throw new Error('no value'); });
  expect(isLate(1)).toBe(true);
});
