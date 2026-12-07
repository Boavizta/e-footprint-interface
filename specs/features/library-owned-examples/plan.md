# Library-owned examples

The picker takes its examples from the installed e-footprint catalogue.

## #packaged-scenarios

Use the library registries for card membership, copy, order, and model data. Display each example without an icon or concept chips.

The first-run catalogue and the docs' load links share the scenario IDs and JSON files. The library's title and description introduce each example, and the links explain what it teaches. Retire the introductory registry, its local snapshots and authoring scripts. Remove the generator step from [the release process](../../../RELEASE_PROCESS.md).

Changed: **Refresh the empty model's library version for the editable dependency.** The sibling checkout moved to 27.3.0 during delivery. Set the empty model's `efootprint_version` to match, as required by the existing reference-version test → code "default_system_data.json"; commit 98dd3e8a

Changed: **Name the three local snapshots removed with the registry.** The approved retirement includes the interface's copies of AI chatbot, GenAI marketing video, and Industrial IoT. Delete each file once its card loads the packaged scenario → code "ai_chatbot.json"; code "genai_video.json"; code "iot_industrial.json"; commit 98dd3e8a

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

Replace the onboarding walkthrough with a short architecture reference.

Keep library catalogue ownership, the shared scenario ID behind multiple guides, and why the documentation deep link can replace the active model on a GET. Keep a brief pointer to the server-owned tour copy and the rules for automatic start and manual replay.

Confirmed: **Link [Start modeling from home](../../design/journeys-generated/start-modeling-from-home.html) for the picker walkthrough.**

## #retire-local-example-tests

Kind: refactoring

Remove checks for the local registry, concept chips and snapshot generator before the catalogue switch.

The library tests its packaged inputs and authoring output, and the interface tests still exercise example import and computation. Checks whose only subject is the retired registry, chips or local generator can leave before the product change.

## Library dependency

For #packaged-scenarios and #documentation-links, develop on `dev` against editable `../e-footprint`, keeping the `viz` and `boaviztapi` extras. Restore the published pin through the release process once a release includes the seven scenarios.

The [library release gate](../../../../e-footprint/specs/backlog/interface-example-catalogue/README.md) supplies the seven packaged scenarios, including the 15-site IoT fleet and the 40-building example. This plan uses the library's copy and ordering and drops the example icons and chips by the user's decision.

## Delivery

- **home-entry** #home-entry @returning-canvas — The home button works with the pinned library. Update the journey's returning canvas capture to show the picker over the existing model, then reveal that model by closing it.
- **examples-picker** #retire-local-example-tests #picker-layout #packaged-scenarios #documentation-links #onboarding-reference @example-picker — Prepare scrolling before adding rows. Land catalogue and links together with the sibling library so every card opens its documentation. The recorded catalogue and scrolled states use the complete picker. Refresh both onboarding journeys.
