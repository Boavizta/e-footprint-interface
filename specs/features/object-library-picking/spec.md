# Pick from an object library

Let an interface user load their team's object library, read what it holds and add one of its servers or edge devices to their model.

## Problem

A team keeps its reference servers and edge devices in an object library, built in Python (`object-library`, in e-footprint). The interface cannot read one. A user who wants the team's server in a model describes it by hand in the add form, value by value, with its storage and its sources, and does so again in the next model.

## The change

- **Modeling actions** gains **Object library**, which opens a panel on the model's library.
- The panel opens on the library's file: its name and **Load another file**, or, with no library loaded, the input that loads one.
- Below, the panel lists the library's servers and edge devices by name and kind, sorted by name, each kind with its count. A filter on the entries' names narrows the list. An entry unfolds to its values, the storage or the components it comes with, and their sources, all read-only.
- **Add to model** puts a copy of the entry on the canvas under its name, with its storage or its components. From there it is edited and deleted like an object created in a form. The panel stays open, so that another entry can be added.
- The library belongs to the model. Each model of a comparison has its own, and a new model starts with none.
- Loading another library file replaces the model's library. What was added to the model stays.
- A single model's file loads the library it carries, named after the file: `alice-model.json` gives `alice-model-library.json`.
- Download offers this model, its object library when it has one, and all models when there is a comparison. The library downloads under its name.

## Behavioral requirements

- **travels-with-the-model** A downloaded model carries its library, and opening that file brings back the model and the library.
- **file-kinds-kept-apart** Open a file refuses a library file. The Object library refuses a comparison file, and a model's file that carries no library. Each says where the file belongs and changes nothing.
- **library-within-budget** A library counts toward the session's size budget with its model. A library file that would exceed the budget is refused: the message gives the file's size and the budget, and nothing changes.

## Not doing

- The library's entries in the add server and add edge device forms.
- Adding, editing or deleting an entry. Parked in `specs/backlog/object-library-management/`.
- Countries, networks and end-user devices. Parked in `specs/backlog/editable-reference-objects/`.
- Merging two libraries: a load replaces.
- A library that follows the user from one model to the next: each model loads its file.

## Other repositories

- **e-footprint** object-library-picking, shipped and archived (`git -C ../e-footprint show 6951c4c9:specs/features/object-library-picking/spec.md`) — a library sits inside its model's document, in a single-model file and in a comparison file alike, so that scripts read and write the interface's files with their libraries; a library load takes the library a single-model file carries, refuses one that carries none, and refuses a workspace file, where it gave an empty library.
