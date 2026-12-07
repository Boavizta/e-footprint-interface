"""The journey of a modeler who wants one of their team's reference servers in the model they are building."""
import pytest
from playwright.sync_api import expect

from comprehension_harness.python.declare import titled
from comprehension_harness.python.journey import journey, screen, seeded
from tests.e2e.pages import card_id_selector

pytestmark = [pytest.mark.e2e, pytest.mark.django_db(transaction=True), pytest.mark.usefixtures("isolated_bootstrap")]


@journey("Add a server from the team's library",
         who="A modeler whose team keeps its reference servers and edge devices in a library file",
         wants="One of the team's servers in their model, after checking it is the right one",
         now="2026-12-07T10:00:00Z")
class TestAddAServerFromTheLibrary:
    @titled("finds no place for reference hardware and describes the team's server by hand")
    def test_describes_the_team_server_by_hand(self, model_builder_page):
        builder, page = model_builder_page, model_builder_page.page

        page.goto("/example/ecommerce/")
        expect(builder.canvas.locator(card_id_selector("UsageJourney")).first).to_be_visible()
        seeded(page)
        screen(page, "canvas", why="The model in progress is on the canvas, with the servers described for it.")

        builder.open_modeling_actions()
        expect(page.get_by_role("button", name="Open a file")).to_be_visible()
        screen(page, "library", why="The modeling's actions open a model's file or reset the model: nothing holds "
                                    "reference hardware.")
        page.keyboard.press("Escape")

        side_panel = builder.click_add_server()
        side_panel.should_contain_text("Add new server")
        side_panel.select_object_type("Server")
        side_panel.fill_field("Server_name", "Team database server")
        screen(page, "library-entry", why="The team's server is described by hand: its type, then each of its "
                                          "values and its storage.")

        side_panel.submit_and_wait_for_close()
        builder.object_should_exist("Server", "Team database server")
        screen(page, "server-added", why="The server is on the canvas, ready to run jobs.")
