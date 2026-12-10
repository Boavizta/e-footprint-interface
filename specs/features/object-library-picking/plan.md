# Object library picking — plan

Each model keeps its library in its own stored document, beside its interface settings, so its expiry, its size
and its file follow the model's. The panel reads it, a load replaces it, Download offers it, and an add copies
one entry into the model through the path a created object takes.

## #library-slot-store

A model's library is two keys of its slot's stored document, object_library and object_library_file_name. The
repository holds them with the payload, keeps them on every save, and replaces them alone.

Kept with the model, the library shares its expiry, its recovery copy, its clearing and the slot's size, so the
shared budget counts it with nothing added. A load is written as settings are, by rewriting the held keys of both
stored payloads without hydrating the model. The in-memory repository follows, for the integration tests.

Confirmed: **The library is kept in its model's stored document, written again with each save of the model.**

Changed: **This piece no longer renames save_interface_config: its place in the method keeps only the change of what it writes.** The approved place renamed the method save_slot_metadata and made it write the library's two keys with interface_config. The rename is now #save-slot-metadata's, committed first. → affects #library-slot-store:shared-patch

## #slot-metadata-keys

Kind: refactoring

SLOT_METADATA_KEYS names once the keys a slot's document carries beside the model; the import, the System re-id
and the restore of a comparison file copy them from it.

Four places spell interface_config and efootprint_interface_version by hand. The library adds two keys: four more
edits, and a key forgotten in one is lost in silence. #library-in-model-file depends on it. Each repository's own
handling of interface_config stays as it is.

## #save-slot-metadata

Kind: refactoring

save_interface_config is renamed save_slot_metadata on the port and both repositories. Its callers, the tests
that call it and the persistence page follow the rename.

The method is about to write the library's keys beside interface_config, so its name would say less than it does.
Renamed alone, before #library-slot-store changes what it writes, the rename is one commit read at a glance.

Changed: **The rename of save_interface_config leaves #library-slot-store for a refactoring piece of its own.** The approved plan renamed the method in the commit that makes it write the library. One of its callers is in a use case no place names, and six test files call it: the delivery's check would refuse each. Alone, the rename is one commit glanced at in person, and #library-slot-store changes only what save_slot_metadata writes. → split-from #library-slot-store; affects #save-slot-metadata:rename

## #library-in-model-file

A downloaded model carries its library under object_library and object_library_file_name, and opening the file
restores both. Duplication, System re-id and comparison files carry them through SLOT_METADATA_KEYS.

A comparison file is an envelope of complete model documents, so each model's library travels in its own. The
document is stored as object_library_to_json writes it, so load_object_library reads it from a downloaded file. A
file without the keys has no library: no upgrade handler. Reset, an example and Start with AI begin with none.

Confirmed: **A model's file holds its library inside the model's document, under object_library, with its file name beside it, and a duplicate keeps its model's library.** e-footprint writes and reads its files the same way: its spec of object-library-picking moves the workspace file's library from beside the models into each model's document, before the next release.

## #library-panel

Modeling actions gains Object library, a side panel: the library's file, a name filter, then servers and edge
devices by name, each kind counted, each entry unfolding to its values.

An entry's values are read from a copy that make gives, the library's only way to them. All entries are rendered
when the panel opens, so the filter and the unfolding run in the browser with no request: a library is a team's
reference hardware, a few entries. Refused: a request for each unfolded entry.

Changed: **The route to open_object_library_panel is a place of this piece, in model_builder/urls.py.** The approved plan gave the view its address, object-library/, and named no place in the file that declares it: the delivery's check refuses a product file no place names. The piece's commit adds the route with the view. → affects #library-panel "is routed to"

## #load-library-file

Load another file posts a library file or a model's file; the library it holds replaces the slot's, stored as
object_library_to_json writes it, and the panel is rendered again.

Written again, the library is at the current e-footprint version, so no read upgrades it. load_object_library reads
both kinds of file; a model's file only changes the name. A file that would take the workspace past the budget
fails the repository's own check before any write, and its modal gives the file's size and the budget.

Changed: **The route to load_object_library_file is a place of this piece, in model_builder/urls.py.** The approved plan gave the view its address, load-object-library/, and named no place in the file that declares it: the delivery's check refuses a product file no place names. The piece's commit adds the route with the view. → affects #load-library-file "is routed to"

Changed: **The planned journey case "Loading another library file leaves only its entries in the panel" is deleted from tests/e2e/journeys/test_add_a_server_from_the_library.py; a new test of the load view holds it instead.** A second load shows the same panel with other entries, no state of its own to capture, and a journey shows screens where a view test holds a rule. The new test loads a file over a library and reads the panel's entries and file name. → affects @library "Loading another library file"; affects #load-library-file "a library file replaces the model's library"

## #library-download

Download offers the active model's library when it has one, beside this model and all models, under its stored
file name; the menu follows each switch and load.

The export control already turns from a link into a dropdown with a second model; a library is the other reason.
switch_model sends it out of band with the shared chrome; open, reset and a model's addition render the whole page.
A swapped menu is always a dropdown, so no tooltip bound at page load is lost.

Changed: **The route to download_object_library is a place of this piece, in model_builder/urls.py.** The approved plan gave the view its address, download-object-library/, and named no place in the file that declares it: the delivery's check refuses a product file no place names. The piece's commit adds the route with the view. → affects #library-download "is routed to"

## #file-kinds-kept-apart

Open a file refuses a document without System, saying it loads in Object library; the library load words
e-footprint's NotALibraryError as a file that opens with Open a file.

Today a library file in Open a file fails with the generic invalid-file message, on a bare KeyError. The refusal
sits in the import, which every path that opens a model's document crosses, +Add's import included. The library
load checks no key itself: e-footprint refuses a comparison file and a model's file without library, in messages
naming Python calls.

## #add-from-library

Add to model posts the entry's name; the library's copy joins the model with its storage or components, drawn as
a created object, and the panel stays open.

The created-object response already draws the card, switches Edge modeling on for a first edge device and
refreshes the storage status. The button targets the server or edge device list, as the add forms do, so the side
panel is not replaced. Refused: CreateObjectUseCase, whose hooks build an object from posted values.

Changed: **The route to add_object_library_entry is a place of this piece, in model_builder/urls.py.** The approved plan gave the view its address, add-object-library-entry/, and named no place in the file that declares it: the delivery's check refuses a product file no place names. The piece's commit adds the route with the view. → affects #add-from-library "is routed to"

## Delivery

- **slot-store** #slot-metadata-keys #save-slot-metadata #library-slot-store — The library's place in a slot's stored document, after the two refactorings it stands on; the rename's commit is reviewed in person. Every later lot reads or writes the library through it.
- **panel-and-load** #library-panel #load-library-file — The panel and the load that fills it, together since the load renders the panel again. No screen yet: the journey's three screens wait for add-and-journey.
- **library-files** #file-kinds-kept-apart #library-in-model-file #library-download — The library in files: refused where it does not belong, carried by its model's file, downloaded alone. After panel-and-load, whose load and file naming these stand in.
- **add-and-journey** #add-from-library @library @library-entry @server-added — Last, so that the journey is captured once, on the finished panel and toolbar: its reference run loads a library, unfolds an entry to its Add to model and adds it.
