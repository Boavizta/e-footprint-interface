// The code `entered.run.ts` tests, the one file of this project a run marks (`entered.ts`).
import { narrate } from '../../../narrate';

export function before(due: number): number {
  return due > 0 ? due : 0;
}

function discount(due: number): number {
  if (due > 10) return due - 1;
  return due;
}

const isDear = (due: number): boolean => due > 10 || due === 7;

export function charge(lines: number[]): number {
  const kept = lines.filter((line) => (line > 0 ? true : false));
  narrate('The lines are **added up**.', () => ({ dear: isDear(kept.length) }));
  let due = 0;
  for (const line of kept) due += discount(line);
  narrate('The basket is charged.', () => ({ due }));
  return after(due);
}

function after(due: number): number {
  return due > 0 ? due : 0;
}
