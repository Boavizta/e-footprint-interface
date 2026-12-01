# Check whether editing an imported growth period shortens it

The hourly Growth projection editor limits duration to 10 years. A review reported that opening an
imported period above the editor limit caps the input and shows a validation message. Saving can
then store the capped period even when the user has left the duration field alone. AI bootstrap
already fits generated periods to the editor limit and lists eligible cuts in its summary.

Reproduce with an imported modeling that has a longer Growth projection. Check opening, canceling,
and saving with no duration edit, then compare the serialized period and recomputed results.
Use that evidence to decide how the editor should expose the cap before saving.

Original observation in `git show 654067f9:specs/features/ai-bootstrap-edge/gates.md`.
