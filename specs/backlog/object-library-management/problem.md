# Managing an object library in the interface

**Status:** Parked follow-up of `object-library-picking`; no implementation scheduled.
**Recorded:** 2026-12-07, when the scope of `object-library-picking` was fixed.

## Problem and evidence

An object library holds reference servers and edge devices that belong to no model (library spec:
`../e-footprint/specs/features/object-library/spec.md`). The first interface version loads a library and picks from
it. A library is built in Python only, so a modeler who works in the interface alone cannot save a server of their
canvas for another model, nor correct, rename or remove an entry. No user asked for it yet: the need is assumed
from the reason the library exists, reusing one's own infrastructure across models.

## Why parked

Loading and picking are one interaction on forms that exist. Managing adds a screen of its own where the user acts
on a second state beside the model: add from the canvas, edit, delete, download the library alone. It ships after
the core, and starts from it.

## Constraints and questions

- Picking copies, so editing or deleting an entry never changes a model. Does the user expect otherwise?
- Loading a library replaces the model's own. Once entries are edited in the interface, does a load still replace,
  and what warns the user about edits it discards?
- Is adding a canvas object to the library enough for a first step, without an entry editor?
- What does a large library cost in the session store, in memory and in what a request reads back
  ([Runtime and recovery](../../architecture/runtime-and-recovery.html))? It depends on where
  `object-library-picking` keeps the library: with the model's saved state, or apart from it.
