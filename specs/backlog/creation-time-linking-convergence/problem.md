# Converge the two creation-time linking paths

Two mechanisms link an object to its parent when it is created:

- edge devices and groups go through the `parent_group_memberships` multi-parent widget
  (`group_membership_service.py`);
- steps and jobs go through the generic `efootprint_id_of_parent_to_link_to` and
  `parent_link_count` path (`ObjectLinkingService`).

They coexist because the edge widget lets an object join several parents at creation, with a
count for each, which the single-parent count field does not.

The candidate: fold edge creation onto the generic path, extended to several parents, so that
creating a dict relationship has one code path.

Parked: nothing fails today, and the gain is maintenance alone. It is a context of the
[Clean Architecture refactoring kickoff](../../features/clean-architecture-refactoring/README.md),
not a prerequisite of it.

Before promoting it: whether the generic path can carry per-parent counts without a second
widget, and which of the supported create, edit and import paths the change crosses.
