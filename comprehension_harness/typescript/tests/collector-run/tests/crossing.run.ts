// A test that crosses a call, for `collector.test.ts`: its story is what the collector writes of it.
import { it } from 'vitest';
import { arrival, narrate } from '../../../narrate';

it('crosses one step', () => {
  narrate('The run **crosses** a step.', () => ({ n: 1 }));
});

it('crosses an arrival, then the step that needs it', () => {
  arrival('the-rows', 'The read answers.', () => ({ rows: 2 }));
  narrate('The rows are shown.', undefined, { after: ['the-rows'], via: 'The answer renders the page.' });
});
