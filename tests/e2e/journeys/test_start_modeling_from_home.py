"""The journey from the home page to a model the user can explore."""
import pytest
from playwright.sync_api import expect

from comprehension_harness.python.declare import titled
from comprehension_harness.python.journey import journey, planned_case, screen, seeded
from tests.e2e.pages import card_id_selector

pytestmark = [pytest.mark.e2e, pytest.mark.django_db(transaction=True), pytest.mark.usefixtures("isolated_bootstrap")]


@journey("Start modeling from home",
         who="Someone arriving on the home page to start exploring a digital service",
         wants="A working example they can open and explore in the builder",
         now="2026-12-07T10:00:00Z")
class TestStartModelingFromHome:
    @titled("opens e-commerce from the home page and returns to the same canvas")
    def test_opens_example_and_returns_home(self, model_builder_page):
        builder, page = model_builder_page, model_builder_page.page

        page.goto("/")
        builder.start_modeling_button.wait_for(state="visible")
        screen(page, "home", why="The home page offers Start modeling as the way into the builder.")

        builder.start_modeling_from_home()
        builder.example_picker.wait_for(state="visible")
        screen(page, "example-picker", why="An empty canvas opens with examples followed by the other ways to start.",
               planned={
                   "feature": "library-owned-examples",
                   "mockup": "specs/features/library-owned-examples/mockups/example-picker.html",
                   "what": "The first row offers scratch, file and prompt when available. Example cards show their "
                           "library name, description and documentation links in registry order. The picker body scrolls "
                           "when space runs out, with Close visible above it.",
               })

        builder.pick_example("ecommerce")
        journey_card = builder.canvas.locator(card_id_selector("UsageJourney")).first
        expect(journey_card).to_be_visible()
        screen(page, "loaded-example", why="The e-commerce scenario is ready to explore on the canvas.")

        page.goto("/")
        builder.start_modeling_button.wait_for(state="visible")
        screen(page, "home", why="The user goes back home to look for another starting point.")

        builder.start_modeling_from_home()
        expect(builder.example_picker).to_be_visible()
        screen(page, "returning-canvas", why="Start modeling opens the picker over the active model.",
               planned={
                   "feature": "library-owned-examples",
                   "mockup": "specs/features/library-owned-examples/mockups/returning-canvas.html",
                   "what": "Start modeling opens the picker over the active model. Closing it reveals that model.",
               })
        builder.dismiss_example_picker_if_present()
        expect(journey_card).to_be_visible()
        screen(page, "loaded-example", why="Closing the picker reveals the same e-commerce model.")

    @planned_case("library-owned-examples", "example-picker",
                  "Scratch, file and prompt when available appear ahead of the examples")
    def test_starting_actions_come_before_examples(self):
        pass

    @planned_case("library-owned-examples", "example-picker",
                  "Library examples appear once each with at least one tutorial or how-to link")
    def test_library_examples_and_guides_are_visible(self):
        pass

    @planned_case("library-owned-examples", "example-picker",
                  "The last example can scroll into view while Close stays visible")
    def test_scrolling_the_picker_body_keeps_close_visible(self):
        pass

    @titled("Start modeling reopens the picker and closing it reveals the existing model")
    def test_returning_home_reopens_picker_over_existing_model(self, model_builder_page, base_url):
        builder, page = model_builder_page, model_builder_page.page
        page.goto("/example/ecommerce/")
        journey_card = builder.canvas.locator(card_id_selector("UsageJourney")).first
        expect(journey_card).to_be_visible()
        original_card_id = journey_card.get_attribute("id")
        seeded(page)

        page.goto("/")
        builder.start_modeling_from_home()
        expect(page).to_have_url(f"{base_url}/model_builder/")
        expect(builder.example_picker).to_be_visible()
        screen(page, "returning-canvas", why="The picker opens over the loaded e-commerce scenario.")

        builder.dismiss_example_picker_if_present()
        expect(journey_card).to_be_visible()
        expect(journey_card).to_have_attribute("id", original_card_id)
        screen(page, "loaded-example", why="The same usage journey is visible after the picker closes.")
