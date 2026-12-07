# Editable countries, networks and end-user devices

**Status:** Parked follow-up of `object-library-picking`; no implementation scheduled.
**Recorded:** 2026-12-07, when the scope of `object-library` was fixed.

## Problem and evidence

Countries, networks and end-user devices are picked in forms from catalogs the interface ships, and never appear on
the canvas ([Layers and wrappers](../../architecture/layers-and-wrappers.html), `get_efootprint_objects_from_efootprint_type`).
Their values are fixed: a user cannot model a country's expected electricity mix, a team's own laptop or another
network intensity. No user request is recorded here.

## Why parked

The object library (`../e-footprint/specs/features/object-library/spec.md`) was first imagined to hold these
references too. Its first version holds infrastructure hardware, which is copied onto the canvas when picked. These
three kinds are shared by every usage that picks them and stay off the canvas, so they need answers of their own.

## Constraints and questions

- Do they become entries of the object library, replacing the shipped catalogs, or stay a catalog with editable
  values?
- A picked country is shared by the usage patterns that use it, where a picked server is a copy. Does editing a
  reference change every usage that picked it?
- Where is a hidden object edited, since it has no card?
