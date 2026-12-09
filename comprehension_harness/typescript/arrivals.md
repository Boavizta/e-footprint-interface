# When to mark an arrival, and how

What a narrative written on this stack does with `arrival`, `after` and `via`. The calls are
spelled in `.agents/repository.md` § "The stack". What the tools do with them, which is the same
for every stack that has them, is in [`stack.md`](../stack.md) § "Arrivals".

Use one where code starts because data came, and the page alone would not say which: a read that
another answer enables, an effect that depends on one, a gate that waits for several. It is no
`event`. An event answers for every step until the next one, and where reads overlap, the last to
answer is often not the one a step needed.

- **`arrival` marks the answer**, on the line after the `await`, in a named function. Its name is
  kebab-case and says what came (`order-rows`). Its sentence says only that it came, in
  25 words, with no bold. The mark goes where only the answers meant cross it, such as after the
  early return of a read with nothing to read.
- **The step says `after`, every arrival it needs in the case it tells**, not just the last.
  A gate that waits for six answers names six.
- **The step says `via`, how they lead to it**, in 40 words with no bold: each render, commit and
  effect between the answer and this line, by the name of the value that changes. No run records
  that chain, so trace it in the code. The sentence stays on the step's own line.
- **Mark only an arrival that a step needs.** A step a state change sets off with no new data,
  such as a layout effect of the commit before it, has no `after`: its sentence says what set it
  off.

The page draws the arrival where it came, and the step's links with their times and the last to
come **in that run**. The check holds the order, never the cause. An answer that came again counts
by its last crossing before the step.
