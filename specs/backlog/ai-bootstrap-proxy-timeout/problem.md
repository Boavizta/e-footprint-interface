# Verify the Clever Cloud front-proxy timeout before deploying AI bootstrap retries

**Status:** Pending in preproduction and production.

A generation can make two provider calls with a 45-second timeout per call. Modeling preparation
also takes time. Before deploying the retry, verify that the Clever Cloud front proxy can keep an
HTTP request open for approximately 100 seconds in both environments. Use a controlled delayed
response and record the observed duration and HTTP status for each environment.

If either proxy times out, keep the deployment pending and revisit the retry time budget. Options
include skipping the correction when the first call has used most of the available time or giving
the second call a shorter deadline.

Original gate and review notes:
`git show 74efe352:specs/features/bug-fixes-2026-11/gates.md`.
