/**
 * The TypeScript stack, as `comprehension.config.json` names it (`stack.module`): what the tools load to ask
 * what the source says. The compiler reads the source (`source.ts`), the TypeScript parser reads the tests (`titles.ts`), takes
 * an archived feature's marks off a file (`strip.ts`) and finds the controls of a JSX screen (`controls.ts`).
 */
import type { Stack } from '../stack';
import { jsxControls } from './controls';
import { openTypeScriptSource } from './source';
import { stripTypeScript } from './strip';
import { typescriptTitles } from './titles';

export const stack: Stack = {
  openSource: () => openTypeScriptSource(),
  titles: typescriptTitles,
  strip: stripTypeScript,
  controls: jsxControls,
};
