/**
 * The run `collector.test.ts` starts: the stack's collector over the `*.run.ts` files of this folder alone, as a
 * project's unit tests install it, with the marks of `entered.ts` on the files of `app/`. The folder is a project of its own, the smallest there is: its
 * `comprehension.config.json` names the calls these files import, the reference's own (`../../narrate.ts`). No
 * other run collects these files, and no tool reads them as tests.
 */
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig } from 'vitest/config';
import { enteredFunctions } from '../../entered';

export default defineConfig({
  root: __dirname,
  // The runner's cache goes where no tool lists this folder's files.
  cacheDir: join(tmpdir(), 'collector-run-cache'),
  plugins: [enteredFunctions()],
  test: {
    environment: 'node',
    include: ['tests/*.run.ts'],
    setupFiles: ['../../collector.ts'],
  },
});
