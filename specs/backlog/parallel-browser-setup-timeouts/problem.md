# Intermittent browser setup timeouts under pytest-xdist

During the object library delivery, toolbar and comparison tests intermittently timed out under
`pytest -n 4`. Failures included timeouts in setup and broken pipes in the local server log. The
affected tests passed in isolation and the parallel suite passed at the end of the run.

If the failure recurs, capture worker setup timings and the local server log from the same run.
Check whether the failure occurs before a product assertion and which shared resources are under load.

The affected cases and reruns are in `git show 1caf323c:specs/features/object-library-picking/gates.md`.
