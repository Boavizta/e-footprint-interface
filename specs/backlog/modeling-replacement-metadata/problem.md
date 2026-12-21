# Metadata when replacing a modeling

- The in-memory workspace returns the same repository instance for a slot. The delivery review found that a
  reset through this adapter can carry forward held settings and the library, while a session request uses a fresh
  instance and clears them. Reproduce the mismatch in an integration test before changing repository lifetime.
- The single-modeling branch of `upload_json` and `load_system_into_session` each prepare and persist a
  replacement. Consolidation should preserve the metadata policy of opening a file, resetting, loading an example
  and starting with AI, including recovery after a rejected save. Establish that behavior before changing the seam.
- Local smoke tests that scan serialized class keys should derive metadata exclusions from `SLOT_METADATA_KEYS`.
  The delivery review found that a private smoke test skips files containing an object library because it uses
  a separate list.

Review evidence is in `git show 87f7aa73:specs/features/object-library-picking/gates.md`.
