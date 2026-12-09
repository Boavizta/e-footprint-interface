# Object library picking — plan

Each model keeps its library in its own stored document, beside its interface settings, so its expiry, its size
and its file follow the model's. The panel reads it, a load replaces it, and an add copies one entry into the
model through the path a created object takes.

## #library-slot-store

A model's library is two keys of its slot's stored document, object_library and object_library_file_name. The
repository holds them with the payload, keeps them on every save, and replaces them alone.

Kept with the model, the library shares its expiry, its recovery copy, its clearing and the slot's size, so the
shared budget counts it with nothing added. A load is written as settings are, by rewriting the held keys of both
stored payloads without hydrating the model. The in-memory repository follows, for the integration tests.

To confirm: **The library is kept in its model's stored document, written again with each save of the model.** The plan draft's direction, a cache entry of its own per slot, would spare model saves the library's bytes. It would cost an expiry kept in step with the model's, a size in the workspace index, and handling of its own in clearing, removal, duplication, file restore and recovery retention. A library holds inputs only, small beside a model's computed payload.

## #slot-metadata-keys

Kind: refactoring

SLOT_METADATA_KEYS names once the keys a slot's document carries beside the model; the import, the System re-id
and the restore of a comparison file copy them from it.

Four places spell interface_config and efootprint_interface_version by hand. The library adds two keys: four more
edits, and a key forgotten in one is lost in silence. #library-in-model-file depends on it. Each repository's own
handling of interface_config stays as it is.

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

## #library-load

Load another file posts the file; the library it holds replaces the slot's, stored as object_library_to_json
writes it, and the panel is rendered again.

Written again, the library is at the current e-footprint version, so no read upgrades it. A file that would take
the workspace past the budget fails the repository's own check before any write, and its modal gives the file's
size and the budget.

## #file-kinds-kept-apart

Open a file refuses a document without System, saying it loads in Object library; the library load gives
e-footprint's refusal of a model or comparison file the message that it opens with Open a file.

Today a library file in Open a file fails with the generic invalid-file message, on a bare KeyError. The refusal
of a library file sits in the import, which every path that opens a model's document crosses, +Add's import
included. The library load checks no key itself: load_object_library refuses a single-model file, and e-footprint's
object-library-picking spec adds the comparison file. Its message names Python calls, not the interface's actions.

## #add-from-library

Add to model posts the entry's name; the library's copy joins the model with its storage or components, drawn as
a created object, and the panel stays open.

The created-object response already draws the card, switches Edge modeling on for a first edge device and
refreshes the storage status. The button targets the server or edge device list, as the add forms do, so the side
panel is not replaced. Refused: CreateObjectUseCase, whose hooks build an object from posted values.
