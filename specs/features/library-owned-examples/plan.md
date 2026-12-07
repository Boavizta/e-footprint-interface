# Library-owned examples

The picker takes its examples from the installed e-footprint catalogue.

## #packaged-scenarios

Use the library registries for card membership, copy, order, and model data. Display each example without an icon or concept chips.

The first-run catalogue and the docs' load links share the scenario IDs and JSON files. The library's title and description introduce each example, and the links explain what it teaches. Retire the introductory registry and its local snapshots, authoring scripts, and tests for those derived files. Remove the generator step from [the release process](../../../RELEASE_PROCESS.md).

## #documentation-links

Give each card its tutorial and every how-to that uses the same scenario.

The tutorial path belongs to the introductory example. How-tos join by example ID so e-commerce can carry its tutorial and both how-tos on one card. The presenter uses the configured documentation base URL for all three.

## #picker-layout

Put scratch, file, and the available prompt action first. Keep the 60 rem maximum width and scroll the picker body beneath the heading and Close button.

More examples add rows inside the picker. A single scrollable body keeps Close visible and gives the starting actions room to wrap on narrow screens.

## #home-entry

Open the picker when the home page's **Start modeling** button enters the builder. Closing the picker reveals the active model.

Use the normal builder view so expired slots are reconciled and recovery still works. The home button requests the picker and keeps the normal builder URL in history. Existing card actions use the current replacement confirmation and swap targets.

## #onboarding-reference

Kind: refactoring

Keep catalogue ownership and entry-point responsibilities on the onboarding architecture page and link the existing home-page journey for the screen flow.

The journey already records entering the builder, loading an example, and returning from the home page. The architecture page owns the boundary between the library catalogue, the presenter, and session loading.

To confirm: **Use the recorded journey for the home-page picker flow.** The alternative is to edit the walkthrough on the architecture page by hand.

## Library dependency

For #packaged-scenarios and #documentation-links, develop on `dev` against editable `../e-footprint`, keeping the `viz` and `boaviztapi` extras. Restore the published pin through the release process once a release includes the seven scenarios.

The [library release gate](../../../../e-footprint/specs/backlog/interface-example-catalogue/README.md) supplies the seven packaged scenarios, including the 15-site IoT fleet and the 40-building example. This plan uses the library's copy and ordering and drops the example icons and chips by the user's decision.
