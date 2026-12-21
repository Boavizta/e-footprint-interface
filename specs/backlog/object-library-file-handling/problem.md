# Object library file handling

The interface delegates parsing and ordering to e-footprint. The delivery review found two issues in
`efootprint.api_utils.object_library`.

- `load_object_library` accepts unrelated JSON such as `{"foo": 1}` as an empty library. Loading one then
  replaces the attached library. Tighten format recognition upstream and keep valid empty libraries loadable.
  Verify that a refused load leaves the current library in place and that both file actions give useful feedback.
- `ObjectLibrary.entries` sorts case-sensitively. The panel and the saved document share that order.
  Decide on the user-facing order upstream and verify it with mixed-case library entries across both surfaces.

The interface follows the upstream contract. A local sort or format check would create two contracts.

Review evidence is in `git show 1caf323c:specs/features/object-library-picking/gates.md`.
