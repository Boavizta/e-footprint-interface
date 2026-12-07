# Plan draft — object-library-picking

Technical points the specify discussion held, as they stand. The plan stage turns them into pieces and deletes this file.

- Where the session keeps a model's library is open, and the plan settles it. The direction to evaluate first: a store entry of its own for each model slot, apart from the model's saved state, read by the panel, by an add and by a download only. Requests that do not touch the library then neither read nor rewrite it. To weigh against keeping it with the model's saved state: memory used, the recovery copy, and an expiry that follows the model's.
- The file a user downloads carries the library whichever way the session keeps it (rule `travels-with-the-model`).
