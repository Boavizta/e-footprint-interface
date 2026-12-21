// A test that crosses a call, for `collector.test.ts`: its story is what the collector writes of it.
import { expect, it } from 'vitest';
import { arrival, built, narrate } from '../../../narrate';

it('crosses one step', () => {
  narrate('The run **crosses** a step.', () => ({ n: 1 }));
});

it('crosses an arrival, then the step that needs it', () => {
  arrival('the-rows', 'The read answers.', () => ({ rows: 2 }));
  narrate('The rows are shown.', undefined, { after: ['the-rows'], via: 'The answer renders the page.' });
});

function countRows(total: number): number {
  narrate('The rows are counted.', () => ({ total }));
  built('demo#count:counted');
  return total;
}

const tellRows = (total: number): string => `${countRows(total)} rows`;

/** The interceptor vite installed, wrapped to answer each frame of `countRows` and `tellRows` as it answers a frame
 *  it has no map for: with the position the frame ran at. So it does for a module mocked through `importOriginal`
 *  under vitest 4.1, whose code runs under the mock's module node, which holds no map. */
function unmappedFrames(installed: NonNullable<typeof Error.prepareStackTrace>): typeof Error.prepareStackTrace {
  return (error, stack) => {
    const lines = String(installed(error, stack)).split('\n');
    stack.forEach((frame, i) => {
      if (['countRows', 'tellRows'].includes(frame.getFunctionName() ?? '')) lines[i + 1] = lines[i + 1].replace(/:\d+:\d+(\)?)$/, `:${frame.getLineNumber()}:${frame.getColumnNumber()}$1`);
    });
    return lines.join('\n');
  };
}

it('crosses calls the source maps do not give', () => {
  const installed = Error.prepareStackTrace!;
  Error.prepareStackTrace = unmappedFrames(installed);
  try {
    expect(tellRows(0)).toBe('0 rows');
  } finally {
    Error.prepareStackTrace = installed;
  }
});

async function descend(left: number): Promise<void> {
  if (left > 0) {
    await descend(left - 1);
    return;
  }
  await Promise.resolve();
  narrate('The bottom is reached.');
}

async function outermost(): Promise<void> {
  await descend(20);
}

it('crosses a step deeper than the stack a run keeps by default', async () => {
  await outermost();
});
