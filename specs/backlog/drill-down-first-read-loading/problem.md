# Show a loading state on the first drill-down read of a legacy session

Drill-down reads pull lazily. A session saved at the exact library version is fully cached, so
drill-down has no delay. Only a legacy session that holds inputs alone pays a recompute on its
first read, once: the result is then persisted.

No loading state was added, deliberately: the delay is one-time and limited to legacy sessions.

Revisit only if that first-read delay becomes a real complaint from users. A brief HTMX loading
affordance on the drill-down and calculus-graph fetch is then enough; nothing heavier is needed.
