# Plan — bug-fixes-2026-10, the bugs ported to pieces

The bugs of runs B and C, ported one at a time from `plan.html` and `tasks.md` as the experiment of `specs/features/comprehension-harness-bug-fixes/experiment.md` reaches them, then six bugs diagnosed on 2026-12-01. A bug is a section, what is wrong for whoever meets it, and the pieces under it fix it.

## Bug: The chart button of an empty dict entry fails with nothing shown

In an edge computer's panel, three entries of the edge storage offer a chart: the library leaves them empty on purpose. The button answers a raw 500, which the page swaps nowhere: an empty chart pane, and no error. Any fragment that fails is as silent. Task 9, diagnosed in [hourly-chart-empty-timeseries-500.md](diagnostics/hourly-chart-empty-timeseries-500.md).

## #dict-entry-own-template

Each entry of a calculated dict is drawn by the template of its own class: an entry the library leaves empty reads "no value", keeps its formula, offers no chart.

Today the dict template sends every entry that is not a quantity to the hourly chart, the empty ones included. The top-level section already includes by class. Refused: charting an empty value as zeros, which invents the date and the unit the library leaves out; a branch for the empty class, a list kept by hand.

Note: **The include by class is interim.** A library subclass of an hourly value, or a recurrent value, as a dict's entry has no template of its own; nothing produces either today. Task 14's dispatch covers the dict's include too.

## #fragment-views-show-modal

A fragment view that fails shows the exception modal, a not-found at its own 404: the calculated-attribute reads, the delete confirmation, the Sources table, the Sankey cards, the help drawer.

A raw 500 is swapped nowhere: a stale pane and no error (constitution §1.4). A view's own not-found is as silent, on a stale Sources row: it shows the modal and keeps its 404, a missing thing being no server error. A full page, a download, a fetched endpoint stays as it is. The chart preparers gain no empty-value branch.

Note: **Seven fragment views stay undecorated.** They wait for the backlog's HTMX-aware server error handler, one fallback for every fragment, which would also retire the bare decorators added here.

Note: **No test holds that every fragment route is decorated or exempt.** The invariants over the shipped examples that Task 15 plans could hold it, with "no id twice in an edit panel".

## Bug: A formula button opens another object's explanation

In a panel that shows several objects, an edge computer with its CPU, RAM and storage, the RAM's formula button puts its explanation in the CPU's row and opens all three rows. One more click, and the RAM's explanation cannot be reached until the panel is reopened. Task 10, diagnosed in [calculated-attribute-collapse-id-collision.md](diagnostics/calculated-attribute-collapse-id-collision.md).

## #explanation-ids-per-item

Each calculated attribute's ids, and what points at them, are built from the item's web id: its collapse, the three references of its formula button, its input and its label.

Today they are built from the attribute name, which several objects of one panel share: HTMX swaps into the first match, Bootstrap toggles every match. The web id already names the dict toggles. Refused: a relative target, which leaves Bootstrap's; a prefix passed by the section, which is not the item's owner; the route id, the URL's contract.

Note: **The ids come from the explainable's web id, which has no system prefix.** Task 12 changes the modeling object's web id alone: the two are independent, and the dict's toggles mix both shapes.

## Bug: A recurrent constant value reads as a weekly total

In a recurrent need's constant editor, the unit box shows the bare unit, "occurrence", and the helper says the value "will be repeated over the entire canonical week (168 hours)". It reads as a week's total when it is each hour's: a total entered there gives results 168 times too high. Task 7, [GitHub issue 150](https://github.com/Boavizta/e-footprint-interface/issues/150), diagnosed in [recurrent-unit-each-hour.md](diagnostics/recurrent-unit-each-hour.md).

## #recurrent-unit-each-hour

Every recurrent constant editor reads per hour: its unit box shows the unit then "each hour", words no field posts, and its helper says all 168 hours use the value.

The stored unit holds no time, and stays: one suffix reads for amounts and levels alike. The component-need form rewrites the input's value by id and touches nothing beside it: no browser test is added. The weekly-pattern editor sets values on hour ranges, and stays. Refused: rate units in the library, a migration; "/ hour" by aggregation, which misses storage.

## Bug: A renamed service keeps its old name on the canvas

Rename a service installed on a server: the new name is saved, and the response leaves its card under the server with the old one, until something redraws it. The card should take the new name, as before V1.14.1. Diagnosed in [service-card-not-refreshed.md](diagnostics/service-card-not-refreshed.md).

## #services-have-cards

A service has a canvas card when its server has one, so an edit redraws the service's card.

The check climbs to the parents that hold an object in a list or a dict; a service holds its server instead. Refused: overriding a service's containers, which deletion reads too: it then answers 200 and the service stays saved. No test sees that, so one is planned.

Note: **A service's answer is read from its server, on the model as it stands.** Once the service or its server is deleted there is nothing to read: what lists the cards a deletion takes asks before it deletes.

## Bug: A delete confirmation announces what the deletion does not do

Deleting an edge device group warns "This action will delete them all", and its members stay; so does a step's job that a server need uses. Other counts are too high, and some objects go unannounced, as a server's services. It should say what goes and what stays. Diagnosed in [group-delete-warning-members-kept.md](diagnostics/group-delete-warning-members-kept.md).

## #confirmation-tells-the-deletion

A delete confirmation says what the deletion does, for every object: the cards that also go, and the direct children kept, named under their type.

Today it counts the children without asking the deletion. The trial run for Simplified inputs knows; rules written twice drift. The presenter asks which objects have a card, before they go. Counts would not say which are lost. Refused: a guard for built-in parts in the canvas check, a second rule. A failing trial and grouped members take tested paths.

Confirmed: **The design page is edited by hand.**

Note: **The trial runs the whole deletion on the copy, side effects included.** What a class adds to its delete_side_effects also runs at each confirmation, on the copy, where nobody reads it.

## Bug: A device or a subgroup held by a group cannot be deleted

Deleting one is refused: "This EdgeDevice is referenced by Rack. To delete it, first delete or reorient these edge device groups." It should be deleted and leave its groups, unless something else refers to it, as a need does. Task 16, diagnosed in [grouped-member-delete-confirmation-blocked.md](diagnostics/grouped-member-delete-confirmation-blocked.md).

## #group-membership-never-blocks

A group member's parent groups never block its deletion: the confirmation counts every other holder, and names those alone.

Deletion already takes a member out of its groups: the confirmation did not know. A class can already say what blocks it, as a server does: the generic check stays. Refused: an exemption in that check, a second rule beside the hook; every dict exempted. A check changes nothing: no test holds the request's own state.

## #deleted-member-redraws-lists

Deleting a device or a group redraws the edge lists, and the response then removes no card by its id.

The response removes the root card's id; a member's card has its group's. The refusal hid it. A device redraws nothing, a subgroup its lists; both log the missing card. Refused: removing each drawn card, which leaves the group's row and its count; redrawing for grouped devices alone, as the groups are gone by then.

Confirmed: **What an edge-list redraw breaks is fixed as a bug of its own, in the next round.**

## Bug: A redraw of the edge lists stops their drags and mixes two models

After any edge device's deletion, among others, cards of the edge lists cannot be dragged until a reload. After a switch of model, a redraw fills both models' lists, and dragging a server can lose the model's saved device order. Each list should stay draggable, and its own model's. Diagnosed in [edge-list-redraw-replaces-lists.md](diagnostics/edge-list-redraw-replaces-lists.md).

Changed: **A bug the approved plan announced joins it, with its piece.** The plan confirmed that what an edge-list redraw breaks is fixed in the next round. Diagnosed since in a browser, it also loses a saved card order, and a redraw after a switch fills both models' lists, not the hidden one alone. Its fix will edit the approved reproduction of #deleted-member-redraws-lists, which asserts today's swap: that edit comes back to you under that piece.

## #edge-lists-keep-their-elements

A redraw of the edge lists replaces the cards they hold, and keeps the lists' own elements.

A new element has neither the Sortable nor the id a switch re-keys; htmx swaps every match. Refused: binding again after each redraw, which leaves the ids; an outer swap with the attribute, which leaves the drag. Dropped: the second model redrawn first, drags after other redraws: one renderer. The browser's failure: [diagnostic](diagnostics/edge-list-redraw-replaces-lists.md#reproduction).

## Bug: A drag after an edit loses the place of the cards it redrew

Rename a card, or edit what it holds, then drag any card of the canvas. After a reload, the cards the edit redrew come last in their lists, and the move of one of them is undone. Each should keep its place. Diagnosed in [card-edit-leaves-wrapper-without-id.md](diagnostics/card-edit-leaves-wrapper-without-id.md).

Changed: **A bug diagnosed after the approval joins the plan, with its piece.** The diagnosis of the edge lists' redraws came across it. A redrawn card is left inside an element with no id, so the next drag saves a made-up id in the card's place. You chose to mark the swap in the card templates, and to end the page script's dependence on the swap's quotes. #links-follow-moved-cards sends the same swap.

## #redrawn-cards-keep-their-id

A redrawn card replaces the old one with no element around it: its template puts the swap on its root.

htmx inserts what carries the swap, today a wrapper with no id. The script keeps cards folded or unfolded only when a swap is single-quoted: it drops the quotes. Refused: adding the swap to the rendered HTML, lost silently if a root is reworded; a plain flag, which nested cards inherit; unwrapping in the browser. [The browser's failure](diagnostics/card-edit-leaves-wrapper-without-id.md#reproduction).

Note: **The script now restores the cards' folded state on every response with an out-of-band swap, a creation's included.** Until now it did so only when one was single-quoted.

## Bug: A copy of a model loses its card order

Drag cards, then duplicate the model: the copy's six lists are in their natural order, and its next drag saves that. So is a file's model that takes a new system id, the other model having its own. A copy should keep the order. Diagnosed in [duplicated-model-loses-card-order.md](diagnostics/duplicated-model-loses-card-order.md).

Changed: **A bug diagnosed after the approval joins the plan, with its piece.** The diagnosis of the edge lists' redraws came across it. A copy takes a new system id, and the saved order holds HTML ids built with the old one. You chose to save object ids, which a copy keeps, in place of translating the HTML ids at each copy, and to lose the orders already saved.

## #copies-keep-card-order

The saved card order holds object ids, which a copy keeps, in place of the cards' HTML ids, which hold the system's.

Sortable reads data-id by default. A saved HTML id is ignored as a stale id is, until the next drag replaces all six lists. Refused: translating the ids at each copy, which leaves HTML ids in the files; converting the orders already saved, kept for good as files do not expire, where upgrades run at a major version alone.

Confirmed: **The card orders already saved are lost, in files and in sessions, with no upgrade handler: those models return to the natural order.**

## Bug: A file whose card order is malformed breaks the page

Open a file whose saved card order holds a list or a mapping in place of an id: the answer is a 500, and the page answers the same from then on. The file should open, and what is malformed be ignored. Diagnosed in [malformed-card-order-breaks-the-page.md](diagnostics/malformed-card-order-breaks-the-page.md).

Changed: **A bug found while planning joins the plan, with its piece.** You asked for saved card orders to be cleaned in one shared place. Opening invalid files to compare then showed that two shapes today's checks miss break the page. The crash on null simplified inputs, found beside it, is left to bug-fixes-2026-11 as you asked, so the copy of the settings does not change here.

## #card-order-cleaned-on-read

A saved card order is cleaned wherever the settings are read, and the canvas no longer checks its shape.

Each read already normalizes the settings. The canvas checks the mapping and its lists, never an id, and one that cannot be hashed stops the merge. Refused: one more check in the canvas, beside the two; refusing the file, whose model is sound. The check of what a drag posts stays: it answers a malformed request.

## Bug: A folded journey opens when an edit redraws it

Fold a journey, web or edge, then rename it, or rename a step it shares from another journey. It opens, its chevron still says folded, and it takes two clicks to fold it again. It should stay folded, as servers, devices and groups do. Diagnosed in [folded-journey-opens-when-redrawn.md](diagnostics/folded-journey-opens-when-redrawn.md).

Changed: **A bug diagnosed after the approval joins the plan, with its piece.** The diagnosis of the redrawn cards came across it, and you asked for it here. It also bears on #links-follow-moved-cards. That piece redraws every edge journey at each change of a group, so without this fix each change would open the folded ones. Run in a scratch copy, a group's rename did. Today it does not.

## #folded-journeys-stay-folded

A journey's content carries Bootstrap's collapse class, so that a redrawn journey stays folded.

The script restores a folded card by removing show from its new HTML, and Bootstrap hides a content without show only when it has collapse. The journey's is the one card's without it, until its first fold adds it. Refused: the script adding the class, a guard for one template. The browser's failure: [diagnostic](diagnostics/folded-journey-opens-when-redrawn.md#reproduction).

## Bug: The line to a device is lost when a change of a group moves its card

Delete, create or edit a group, or link or unlink a device, so that the card of a device a need uses moves: the need's line to it is gone until a reload. It should follow the card. Diagnosed in [leader-lines-after-edge-device-deletion.md](diagnostics/leader-lines-after-edge-device-deletion.md).

Changed: **A bug reported after the approval joins the plan, with its piece.** You reported that the lines are not rebuilt after an edge device's deletion, then said that a group had been changed. A device's own deletion in one model was not found to lose a line. A group's change that moves a device's card does, and did before this batch, whose last lot also lets a subgroup held by a group be deleted.

## #links-follow-moved-cards

A group's creation, edit or deletion also replaces the card of each edge usage journey.

A card's id holds its place, and a need keeps the old one; only edge journeys hold device needs. Each card is swapped as #redrawn-cards-keep-their-id has it, and the list stays. Refused: the whole list, web journeys included; the whole canvas; browser-resolved links; noting members, to redraw less. Dropped: the response's size, the grab cursor. [The browser's failure](diagnostics/leader-lines-after-edge-device-deletion.md#reproduction).

Confirmed: **Every edit of a group replaces the edge journeys' cards, a rename or a new count included.**

## Delivery

- **calculated-attribute-panel** (easy) #dict-entry-own-template #fragment-views-show-modal #explanation-ids-per-item — Both bugs are of the calculated-attribute panel and share its templates and one test file. The ids come last: the dict piece sends the empty entries through the templates whose ids they fix.
- **recurrent-constant-editor** (easy) #recurrent-unit-each-hour — One template, on a surface of its own. For the user, after the run: an edge process's storage editor shows one box, "GB_stored each hour" on one line.
- **service-cards** (easy) #services-have-cards — One answer of the canvas check, which the dialog's lot stands on. For the user, at the end of the batch: rename a service, and its card shows the new name.
- **deletion-dialog** #confirmation-tells-the-deletion — After service-cards, for a server's services. Before group-member-deletion, which lets a subgroup with members be deleted. For the user, at the end of the batch: read the dialogs of a group, a journey and a server.
- **group-member-deletion** #deleted-member-redraws-lists #group-membership-never-blocks — The redraw first: no commit offers a deletion that leaves its card. For the user, at the end of the batch: delete a grouped sensor and a subgroup, their cards go, the console stays clean.
- **edge-list-redraw** (easy) #edge-lists-keep-their-elements — First: it loses a saved order. Its browser reproduction runs with the edge groups' and card order's tests. For the user, at the end of the batch, blocking nothing: delete a device, switch models, drag.
- **redrawn-cards** #folded-journeys-stay-folded #redrawn-cards-keep-their-id — Both are of redrawn cards. After edge-list-redraw, for the regions' file. The browser tests of edits and card order run too. For the user, at the end, blocking nothing: fold a journey, rename it, drag it, reload.
- **saved-card-order** (easy) #copies-keep-card-order #card-order-cleaned-on-read — One merge. After edge-list-redraw, or a copy, with its source's object ids, could take its order; after redrawn-cards, for the same roots. For the user, at the end, blocking nothing: drag, duplicate, compare.
- **moved-card-links** (easy) #links-follow-moved-cards — After redrawn-cards: it sends that swap, and would open folded edge journeys (folding reproduction, case "a group"). Its browser reproduction runs too. For the user, at the end, blocking nothing: delete a used device's group; drag a journey, reload.
