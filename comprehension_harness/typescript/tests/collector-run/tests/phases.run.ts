// Hooks around the bodies, for `collector.test.ts`: each crosses the same step as its test, under a fixture's
// loop that passes the cap. The second test fails its first try.
import { afterEach, beforeEach, expect, it } from 'vitest';
import { built, narrate } from '../../../narrate';
import { MAX_HITS_PER_SITE } from '../../../story';
import { narrative } from '../../../declare';

const cross = (from: string) => {
  narrate('The run **crosses** a step.', () => ({ from }));
  built('demo#cut:first-cut');
};

narrative.mechanism('A run crosses steps', { scope: 'doc' }, () => {
  let tries = 0;
  beforeEach(() => {
    for (let i = 0; i < MAX_HITS_PER_SITE + 2; i += 1) cross('setup');
  });
  afterEach(() => cross('teardown'));

  it('crosses it in its body', async () => {
    cross('call');
    await Promise.resolve();
    cross('call');
  });

  it('crosses it once a try', { retry: 1 }, () => {
    tries += 1;
    cross('call');
    expect(tries).toBe(2);
  });
});
