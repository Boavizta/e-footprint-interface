"""The journey of a modeler who wants one of their team's reference servers in the model they are building."""
import pytest
from playwright.sync_api import expect

from comprehension_harness.python.declare import titled
from comprehension_harness.python.journey import journey, planned_case, screen, seeded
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
                                    "reference hardware.",
               planned={
                   "feature": "object-library-picking",
                   "mockup": "specs/features/object-library-picking/mockups/library.html",
                   "what": "Modeling actions offers Object library. Its panel opens on the loaded library's file "
                           "name and Load another file, then a filter on the entries' names, then the servers and "
                           "edge devices by name and kind, each kind with its count, each entry folded.",
               })
        page.keyboard.press("Escape")

        side_panel = builder.click_add_server()
        side_panel.should_contain_text("Add new server")
        side_panel.select_object_type("Server")
        side_panel.fill_field("Server_name", "Team database server")
        screen(page, "library-entry", why="The team's server is described by hand: its type, then each of its "
                                          "values and its storage.",
               planned={
                   "feature": "object-library-picking",
                   "mockup": "specs/features/object-library-picking/mockups/library-entry.html",
                   "what": "The entry unfolds to Add to model, then its values, its storage and their source, "
                           "read-only. Nothing is typed.",
               })

        side_panel.submit_and_wait_for_close()
        builder.object_should_exist("Server", "Team database server")
        screen(page, "server-added", why="The server is on the canvas, ready to run jobs.")

    @planned_case("object-library-picking", "library",
                  "With no library loaded, the panel says so and offers to load a file")
    def test_empty_library_offers_to_load_a_file(self):
        pass

    @planned_case("object-library-picking", "library",
                  "Loading another library file leaves only its entries in the panel")
    def test_loading_another_library_replaces_the_entries(self):
        pass

    @planned_case("object-library-picking", "library",
                  "Typing in the filter leaves only the entries whose name matches, with their kinds' counts")
    def test_filter_leaves_only_matching_entries(self):
        pass

    @planned_case("object-library-picking", "library-entry",
                  "An unfolded edge device shows its components")
    def test_unfolded_edge_device_shows_its_components(self):
        pass

    @planned_case("object-library-picking", "server-added",
                  "A server added from the library is on the canvas under its entry's name")
    def test_added_server_is_on_the_canvas_under_its_entry_name(self):
        pass

    @planned_case("object-library-picking", "server-added",
                  "An entry added twice gives two servers on the canvas")
    def test_entry_added_twice_gives_two_servers(self):
        pass

    @planned_case("object-library-picking", "server-added",
                  "Adding an edge device switches Edge modeling on and shows its card")
    def test_adding_an_edge_device_switches_edge_modeling_on(self):
        pass
