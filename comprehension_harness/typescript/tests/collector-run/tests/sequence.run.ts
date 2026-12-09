// Narratives that declare their steps, for `collector.test.ts`: the reference case of each, which its body's
// first crossings pass or fail, and the tests nothing is held of.
import { beforeEach, it } from 'vitest';
import { narrate } from '../../../narrate';
import { narrative } from '../../../declare';

const read = () => narrate('The input is **read**.', undefined, { step: 'checkout:read' });
const write = () => narrate('The result is **written**.', undefined, { step: 'checkout:write' });
const steps = ['checkout:read', 'checkout:write'];

narrative('In order', { steps }, () => {
  it('crosses them in order, one again', () => { read(); write(); read(); });
  it('is a variant, held to no order', () => { write(); });
});

narrative('Reversed', { steps }, () => {
  it('crosses them reversed', () => { write(); read(); });
});

narrative('Missing', { steps }, () => {
  it('crosses one of them', () => { read(); });
});

narrative('In a hook', { steps }, () => {
  beforeEach(read);
  it('crosses the first in a hook alone', () => { write(); });
});

narrative('To write', { steps }, () => {
  it.todo('demo#cut: crosses them in order');
  it('is no reference case', () => { write(); });
});
