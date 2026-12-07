"""The journey from the home page to a model the user can explore."""
import pytest
from playwright.sync_api import expect

from comprehension_harness.python.declare import titled
from comprehension_harness.python.journey import journey, screen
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
        screen(page, "example-picker", why="An empty canvas opens with examples followed by the other ways to start.")

        builder.pick_example("ecommerce")
        journey_card = builder.canvas.locator(card_id_selector("UsageJourney")).first
        expect(journey_card).to_be_visible()
        screen(page, "loaded-example", why="The e-commerce scenario is ready to explore on the canvas.")

        page.goto("/")
        builder.start_modeling_button.wait_for(state="visible")
        screen(page, "home", why="The user goes back home to look for another starting point.")

        builder.start_modeling_from_home()
        expect(journey_card).to_be_visible()
        expect(builder.example_picker).to_have_count(0)
        screen(page, "returning-canvas", why="Start modeling leads straight back to the populated canvas today.")
