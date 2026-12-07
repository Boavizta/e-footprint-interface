# Library-owned examples — gates

## Standing calls

- The editable sibling library supplies the seven packaged examples during development on `dev`.

## Post-run operations

1. When e-footprint publishes a release that includes all seven examples, follow the dependency update in the [release process](../../../RELEASE_PROCESS.md). Restore the published dependency and refresh the lock before merging to `main`.
2. Verify the release build shows seven cards with working documentation links. Open Industrial IoT and check for 15 sites with 50 sensors per site. Open Smart building and check for 40 buildings.

## Leads for the global review

- Home entry and picker layout share the [Start modeling journey](../../../tests/e2e/journeys/test_start_modeling_from_home.py), the [onboarding walkthrough](../../design/journeys/onboarding.html), and the [architecture reference](../../architecture/onboarding.html).
- Check that the [changelog](../../../CHANGELOG.md) presents the home entry and the catalogue together.
- The picker POST and `/example/<id>/` share the [catalogue resolver](../../../model_builder/domain/services/example_catalog_service.py). The lot review exercised both routes for each of the seven scenario IDs.
- The [editable dependency](../../../pyproject.toml) and the [release process](../../../RELEASE_PROCESS.md) must agree on swapping back to a published pin and retiring the local generator.
