// Tests over a file of the app the run marks, for `collector.test.ts`.
import { expect, it } from 'vitest';
import { narrative } from '../../../declare';
import { before, charge } from '../app/basket';

narrative('A basket is paid', () => {
  it('charges its lines', () => {
    expect(charge([before(12), 3])).toBe(14);
  });
});

it('is no case of a narrative', () => {
  expect(charge([1])).toBe(1);
});
