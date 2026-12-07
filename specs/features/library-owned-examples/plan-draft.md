- Use the local `../e-footprint` checkout as an editable Poetry dependency on `dev`, retaining the
  `viz` and `boaviztapi` extras. Follow the [interface release process](../../../RELEASE_PROCESS.md)
  for restoring the published pin.
- Follow the [library's interface catalogue release gate](../../../../e-footprint/specs/backlog/interface-example-catalogue/README.md)
  for the seven packaged models, existing card presentation and order, and removal of the local model
  snapshots and generation scripts. Update the release instructions that call the retired generator.
- Use the existing picker with more room for the catalog. Keep one card per model and link the
  library's published tutorials and how-tos from their corresponding cards.
- Limit the always-open trigger to the home-page **Start modeling** action. Reuse the picker's
  existing replacement confirmation when an action would discard the current model.
