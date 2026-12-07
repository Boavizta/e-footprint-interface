# Library-owned examples

The picker takes its examples from the installed e-footprint catalogue.

## #packaged-scenarios

Use the library registries for card membership, copy, order, and model data. Display each example without an icon or concept chips.

The first-run catalogue and the docs' load links share the scenario IDs and JSON files. The library's title and description introduce each example, and the links explain what it teaches. Retire the introductory registry, its local snapshots and authoring scripts. Remove the generator step from [the release process](../../../RELEASE_PROCESS.md).

Changed: **Name both local registry import paths for removal.** The approved plan retired the registry. Remove the two package files that re-export it in the same commit, so importing either package cannot fail on the deleted module → code "registry re-exports"; affects #packaged-scenarios "Remove the outer package's introductory registry re-exports"; affects #packaged-scenarios "Remove the introductory package's registry re-exports"

Changed: **Give the local test retirement its own commit.** The approved plan included retiring the tests for derived files in this piece. Remove those checks under #retire-local-example-tests before switching the catalogue, while keeping coverage that exercises the interface's own loading path → reason "Retire the introductory registry"

## #documentation-links

Give each card its tutorial and every how-to that uses the same scenario.

The tutorial path belongs to the introductory example. How-tos join by example ID so e-commerce can carry its tutorial and both how-tos on one card. The presenter uses the configured documentation base URL for all three.

## #picker-layout

Put scratch, file, and the available prompt action first. Keep the 60 rem maximum width and scroll the picker body beneath the heading and Close button.

More examples add rows inside the picker. A single scrollable body keeps Close visible and gives the starting actions room to wrap on narrow screens.

Changed: **Check scroll and Close in a short, narrow browser window.** The approved plan showed desktop scrolling in the journey. Add a browser test that scrolls to the last card, checks Close is still in view, and closes the picker. This catches a layout that works at the journey's desktop size but hides Close in a smaller window → affects #picker-layout "short narrow window"

## #home-entry

Open the picker when the home page's **Start modeling** button enters the builder. Closing the picker reveals the active model.

Use the normal builder view so expired slots are reconciled and recovery still works. The home button requests the picker and keeps the normal builder URL in history. Existing card actions use the current replacement confirmation and swap targets.

## #onboarding-reference

Kind: refactoring

Replace the onboarding walkthrough with a short architecture reference.

Keep library catalogue ownership, the shared scenario ID behind multiple guides, and why the documentation deep link can replace the active model on a GET. Keep a brief pointer to the server-owned tour copy and the rules for automatic start and manual replay.

Confirmed: **Link [Start modeling from home](../../design/journeys-generated/start-modeling-from-home.html) for the picker walkthrough.**

## #retire-local-example-tests

Kind: refactoring

Remove checks for the local registry, concept chips and snapshot generator before the catalogue switch.

The library tests its packaged inputs and authoring output, and the interface tests still exercise example import and computation. Checks whose only subject is the retired registry, chips or local generator can leave before the product change.

Changed: **Retire the tests tied to the local catalogue in a separate commit.** The approved catalogue switch included retiring tests for derived files. The cleanup removes the local metadata and generation checks before that switch and keeps the interface import test with the switch → split-from #packaged-scenarios

## Library dependency

For #packaged-scenarios and #documentation-links, develop on `dev` against editable `../e-footprint`, keeping the `viz` and `boaviztapi` extras. Restore the published pin through the release process once a release includes the seven scenarios.

The [library release gate](../../../../e-footprint/specs/backlog/interface-example-catalogue/README.md) supplies the seven packaged scenarios, including the 15-site IoT fleet and the 40-building example. This plan uses the library's copy and ordering and drops the example icons and chips by the user's decision.

## Journey coverage

Changed: **Use ordinary tests for picker behavior and the journey for visible states.** The approved plan listed four journey cases. Keep them to show the action row with prompt available, the documented examples, the last example after scrolling, and the picker over an existing canvas. The workspace, presenter and onboarding tests hold entry and browser behavior → text "#home-entry"

The unit and integration tests of #home-entry, #packaged-scenarios and #documentation-links check the entry URL, scenario identity, and documentation links. For #picker-layout, the group and presenter tests check action order and availability, and the onboarding browser test checks scrolling and Close in a short, narrow viewport. The journey records the corresponding visible states at the standard desktop viewport.

## Delivery

- **home-entry** #home-entry @returning-canvas — The home button works with the pinned library. Update the journey's returning canvas capture to show the picker over the existing model, then reveal that model by closing it.
- **examples-picker** #retire-local-example-tests #picker-layout #packaged-scenarios #documentation-links #onboarding-reference @example-picker — Prepare scrolling before adding rows. Land catalogue and links together with the sibling library so every card opens its documentation. The recorded catalogue and scrolled states use the complete picker. Refresh both onboarding journeys.
