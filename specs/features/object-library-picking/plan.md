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

To confirm: **A library loaded between Start with AI and its generation stays with the generated model.** The generation reads the slot before it saves the generated model, so the repository writes back the library it read. The alternative: the generated model begins with no library, set where the generation replaces the started model. → commit bac7e7a0

Note: **A repository that has not read its slot writes the incoming document's library keys as they come.** A duplicate, an added model and a restored comparison keep their library that way; load_system_into_session sets a loaded document's library, or none.

Note: **A refused save_slot_metadata leaves the refused library held by that repository instance, and object_library gives the stored document itself.** The load answers a refusal with its modal alone, rendering nothing from that instance, and no reader mutates the document.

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

## #library-in-model-file

A downloaded model carries its library under object_library and object_library_file_name, and opening the file
restores both. Duplication, System re-id and comparison files carry them through SLOT_METADATA_KEYS.

A comparison file is an envelope of complete model documents, so each model's library travels in its own. The
document is stored as object_library_to_json writes it, so load_object_library reads it from a downloaded file. A
file without the keys has no library: no upgrade handler. Reset, an example and Start with AI begin with none.

Confirmed: **A model's file holds its library inside the model's document, under object_library, with its file name beside it, and a duplicate keeps its model's library.** e-footprint writes and reads its files the same way: its spec of object-library-picking moves the workspace file's library from beside the models into each model's document, before the next release.

Changed: **Every import now supplies a missing filename for an embedded object library.** e-footprint can save a modeling with a library but no library filename. Without that filename, the interface could save the modeling and then fail to read it. The approved plan derived a filename from the source file only for Open a file. The same rule now covers [[action:open-add-model-import]] on desktop and mobile. On desktop, that action is in the [[ui:add-model-toggle]] menu. The rule also applies when you open a modeling from disk with the development shortcut or restore a comparison file. If both modelings in `trial.json` have unnamed libraries, downloading either library separately suggests `trial-library.json`. The two libraries stay separate. Existing filenames are preserved. → affects #library-in-model-file:open; affects #library-in-model-file "comes without a file name"; code add_model; code prepare_system_for_session; code views_onboarding.py; commit d0cdbe5c; commit dfc6ffa9

Changed: **Opening a modeling from disk now keeps its object library.** The approved plan restored the library explicitly only through Open a file. Developers can also open a file directly from disk with a shortcut. That shortcut loaded the modeling but silently dropped its library. The shared loader, load_system_into_session, now takes the library from the incoming modeling and clears the previous library when the file has none. Reset, opening an example and Start with AI all use this loader and start without a library. → code load_system_into_session; commit dfc6ffa9

Changed: **Import now converts an older object library once and rejects the whole file if it cannot read the library.** The approved plan copied the library as it arrived when opening a modeling, adding a second modeling or restoring a comparison file. That left e-footprint to upgrade an older library on every read. An unreadable library could slip through and prevent the Object library panel from opening, leaving no way to choose Load another file there. Import now reads and saves each library in the current format, just as Load another file does. The size check runs on the converted data. → commit 2c482a03

Changed: **The import module now defines the field names and helpers for reading and writing an object library and its filename.** The approved plan listed both fields among the values to keep when copying a modeling. The helpers originally lived with the storage code, which the import service cannot depend on. Import had to repeat the field names, so a change in one place could leave the other reading the wrong field. The helpers now share one pair of names, OBJECT_LIBRARY_KEYS, with the list of fields to keep, SLOT_METADATA_KEYS. The empty-model test and the documentation for detecting an empty modeling and changing a system ID use that list too. The file format stays the same. → code empty_model.py; commit 52966be5

## #library-panel

Modeling actions gains Object library, a side panel: the library's file, a name filter, then servers and edge
devices by name, each kind counted, each entry unfolding to its values.

An entry's values are read from a copy that make gives, the library's only way to them. All entries are rendered
when the panel opens, so the filter and the unfolding run in the browser with no request: a library is a team's
reference hardware, a few entries. Refused: a request for each unfolded entry.

## #load-library-file

Load another file posts a library file or a model's file; the library it holds replaces the slot's, stored as
object_library_to_json writes it, and the panel is rendered again.

Written again, the library is at the current e-footprint version, so no read upgrades it. load_object_library reads
both kinds of file; a model's file only changes the name. A file that would take the workspace past the budget
fails the repository's own check before any write, and its modal gives the file's size and the budget.

To confirm: **A file named alice.e-f.json gives its library the name alice-library.e-f.json.** The interface downloads its own files under .e-f.json, and a library file carries the same ending. The approved clause, written for alice-model.json, would give alice.e-f-library.json. A name ending in .json alone is named as approved. The alternative: -library before the last .json, whatever stands before it. → commit 6b058929

## #library-download

Download offers the active model's library when it has one, beside this model and all models, under its stored
file name; the menu follows each switch and load.

The export control already turns from a link into a dropdown with a second model; a library is the other reason.
switch_model sends it out of band with the shared chrome; open, reset and a model's addition render the whole page.
A swapped menu is always a dropdown, so no tooltip bound at page load is lost.

Changed: **An out-of-band swap disposes the tooltip shown on the element it replaces.** The approved reason counted the tooltips of the menu swapped in. The element swapped out is the export link: its tooltip, shown while the link is hovered, stayed on the page after a load, since the script disposed shown tooltips on the main swap alone. It now does on an out-of-band swap too, held by a jest test. → code bootstrap_widgets.js; test "an out-of-band swap disposes"; commit c8722c7d

## #file-kinds-kept-apart

Open a file refuses a document without System, saying it loads in Object library; the library load words
e-footprint's NotALibraryError as a file that opens with Open a file.

Today a library file in Open a file fails with the generic invalid-file message, on a bare KeyError. The refusal
sits in the import, which every path that opens a model's document crosses, +Add's import included. The library
load checks no key itself: e-footprint refuses a comparison file and a model's file without library, in messages
naming Python calls.

To confirm: **+Add's import of a comparison file is refused as a comparison of several models, which opens with Open a file.** The approved clause gives every document without System the library hint, which told this file that it loads in Object library. is_comparison_document recognises the envelope once, for the import, Open a file and the library load. The alternative: the library hint for every document without System, as approved. → commit 724d35ba

Changed: **A test holds +Add's refusal of a comparison file.** The approved test of the refusals posts to Open a file and to the library load, and its title names those two. +Add reaches the same refusal by its own view and its own modal, which no test ran: a test of its own posts a comparison file there, reads the message and counts the models. → test "+Add refuses a comparison file"; commit b2ed1b41

## #add-from-library

Add to model posts the entry's name; the library's copy joins the model with its storage or components, drawn as
a created object, and the panel stays open.

The created-object response already draws the card, switches Edge modeling on for a first edge device and
refreshes the storage status. The button targets the server or edge device list, as the add forms do, so the side
panel is not replaced. Refused: CreateObjectUseCase, whose hooks build an object from posted values.

Changed: **The journey's reference run is retitled: it loads the team's library, checks a server's values and adds it to the model.** The approved plan planned the six cases of the journey's screens and said nothing of its first test, which told today's flow: no place for reference hardware, and the team's server described by hand. The last lot captures the journey on the finished panel, so that test now runs the new flow under a title that says so. → test "loads the team's library"; test "finds no place for reference hardware"; commit 8dfa8f4d; commit e51c47a8

Changed: **CreateObjectUseCase and add_library_entry end on one function, persist_created_object, in create_object.py.** The approved plan refused the use case for the add, whose hooks build an object from posted values, and named no place in its file. Built that way, the add repeated the use case's end: the persisted change, its side effects and the output's ten fields, one already computed differently. The use case's behaviour is unchanged. → code create_object.py; commit 8dcf3be5

## Delivery

- **slot-store** #slot-metadata-keys #save-slot-metadata #library-slot-store — The library's place in a slot's stored document, after the two refactorings it stands on; the rename's commit is reviewed in person. Every later lot reads or writes the library through it.
- **panel-and-load** #library-panel #load-library-file — The panel and the load that fills it, together since the load renders the panel again. No screen yet: the journey's three screens wait for add-and-journey.
- **library-files** #file-kinds-kept-apart #library-in-model-file #library-download — The library in files: refused where it does not belong, carried by its model's file, downloaded alone. After panel-and-load, whose load and file naming these stand in.
- **add-and-journey** #add-from-library @library @library-entry @server-added — Last, so that the journey is captured once, on the finished panel and toolbar: its reference run loads a library, unfolds an entry to its Add to model and adds it.
