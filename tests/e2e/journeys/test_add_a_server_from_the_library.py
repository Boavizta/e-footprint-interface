"""The journey of a modeler who wants one of their team's reference servers in the model they are building."""
import json

import pytest
from efootprint.api_utils.object_library import ObjectLibrary, object_library_to_json
from efootprint.core.hardware.edge.edge_cpu_component import EdgeCPUComponent
from efootprint.core.hardware.edge.edge_device import EdgeDevice
from efootprint.core.hardware.edge.edge_ram_component import EdgeRAMComponent
from efootprint.core.hardware.server import Server
from efootprint.core.hardware.storage import Storage
from playwright.sync_api import expect

from comprehension_harness.python.declare import titled
from comprehension_harness.python.journey import journey, screen, seeded
from tests.e2e.pages import card_id_selector
from tests.e2e.utils import click_and_wait_for_htmx

pytestmark = [pytest.mark.e2e, pytest.mark.django_db(transaction=True), pytest.mark.usefixtures("isolated_bootstrap")]


@pytest.fixture
def team_library(tmp_path):
    """The team's library file: two servers and an edge device, each with its parts."""
    library = ObjectLibrary([
        Server.from_defaults("Team database server", storage=Storage.from_defaults("Database SSD")),
        Server.from_defaults("Team web server", storage=Storage.from_defaults("Web SSD")),
        EdgeDevice.from_defaults("Team sensor", components=[EdgeRAMComponent.from_defaults("Sensor RAM"),
                                                            EdgeCPUComponent.from_defaults("Sensor CPU")]),
    ])
    path = tmp_path / "team-hardware.json"
    path.write_text(json.dumps(object_library_to_json(library)))
    return path


def open_object_library(builder):
    builder.open_modeling_actions()
    click_and_wait_for_htmx(builder.page, builder.page.locator("#btn-open-object-library"))
    return builder.page.locator("#sidePanel")


def load_library(page, path):
    with page.expect_response("**/load-object-library/"):
        page.locator("#object-library-input").set_input_files(path)
    expect(page.locator("#object-library-file-name")).to_have_text(path.name)


def library_entry(page, name):
    return page.locator(f'[data-library-entry="{name.lower()}"]')


def unfold(page, name):
    entry = library_entry(page, name)
    entry.locator("summary").click()
    expect(entry.get_by_role("button", name="Add to model")).to_be_visible()
    return entry


def add_to_model(page, name):
    click_and_wait_for_htmx(page, library_entry(page, name).get_by_role("button", name="Add to model"))


def seeded_ecommerce(builder):
    builder.page.goto("/example/ecommerce/")
    expect(builder.canvas.locator(card_id_selector("UsageJourney")).first).to_be_visible()
    seeded(builder.page)


@journey("Add a server from the team's library",
         who="A modeler whose team keeps its reference servers and edge devices in a library file",
         wants="One of the team's servers in their model, after checking it is the right one",
         now="2026-12-07T10:00:00Z")
class TestAddAServerFromTheLibrary:
    @titled("object-library-picking#add-from-library: loads the team's library, checks a server's values and adds it to the model")
    def test_adds_the_team_server_from_the_library(self, model_builder_page, team_library):
        builder, page = model_builder_page, model_builder_page.page

        seeded_ecommerce(builder)
        screen(page, "canvas", why="The model in progress is on the canvas, with the servers described for it.")

        open_object_library(builder)
        load_library(page, team_library)
        screen(page, "library", why="The Object library of Modeling actions lists the team's servers and edge "
                                    "devices, each kind counted, each entry folded.",
               planned={
                   "feature": "object-library-picking",
                   "mockup": "specs/features/object-library-picking/mockups/library.html",
                   "what": "Modeling actions offers Object library. Its panel opens on the loaded library's file "
                           "name and Load another file, then a filter on the entries' names, then the servers and "
                           "edge devices by name and kind, each kind with its count, each entry folded.",
               })

        unfold(page, "Team database server")
        screen(page, "library-entry", why="The team's server unfolds to Add to model, then its values and its "
                                          "storage, read-only.",
               planned={
                   "feature": "object-library-picking",
                   "mockup": "specs/features/object-library-picking/mockups/library-entry.html",
                   "what": "The entry unfolds to Add to model, then its values, its storage and their source, "
                           "read-only. Nothing is typed.",
               })

        add_to_model(page, "Team database server")
        builder.object_should_exist("Server", "Team database server")
        screen(page, "server-added", why="The server is on the canvas, ready to run jobs, and the library stays "
                                         "open.")

    @titled("With no library loaded, the panel says so and offers to load a file")
    def test_empty_library_offers_to_load_a_file(self, model_builder_page):
        builder, page = model_builder_page, model_builder_page.page
        seeded_ecommerce(builder)

        open_object_library(builder)
        expect(page.locator("#object-library-input")).to_be_visible()
        screen(page, "library", why="No library is loaded yet: the panel offers to choose a file.")

    @titled("Typing in the filter leaves only the entries whose name matches, with their kinds' counts")
    def test_filter_leaves_only_matching_entries(self, model_builder_page, team_library):
        builder, page = model_builder_page, model_builder_page.page
        seeded_ecommerce(builder)
        open_object_library(builder)
        load_library(page, team_library)

        page.locator("[data-library-filter]").fill("database")
        expect(library_entry(page, "Team web server")).to_be_hidden()
        screen(page, "library", why="Only the database server is left, each kind counting the entries it shows.")

    @titled("An unfolded edge device shows its components")
    def test_unfolded_edge_device_shows_its_components(self, model_builder_page, team_library):
        builder, page = model_builder_page, model_builder_page.page
        seeded_ecommerce(builder)
        open_object_library(builder)
        load_library(page, team_library)

        entry = unfold(page, "Team sensor")
        expect(entry).to_contain_text("Sensor CPU")
        screen(page, "library-entry", why="The edge device unfolds to its values, then each of its components.")

    @titled("A server added from the library is on the canvas under its entry's name")
    def test_added_server_is_on_the_canvas_under_its_entry_name(self, model_builder_page, team_library):
        builder, page = model_builder_page, model_builder_page.page
        seeded_ecommerce(builder)
        open_object_library(builder)
        load_library(page, team_library)

        unfold(page, "Team web server")
        add_to_model(page, "Team web server")
        builder.object_should_exist("Server", "Team web server")
        screen(page, "server-added", why="The server's card carries the entry's name.")

    @titled("An entry added twice gives two servers on the canvas")
    def test_entry_added_twice_gives_two_servers(self, model_builder_page, team_library):
        builder, page = model_builder_page, model_builder_page.page
        seeded_ecommerce(builder)
        open_object_library(builder)
        load_library(page, team_library)

        unfold(page, "Team database server")
        add_to_model(page, "Team database server")
        add_to_model(page, "Team database server")
        expect(page.locator(card_id_selector("Server")).filter(has_text="Team database server")).to_have_count(2)
        screen(page, "server-added", why="Each add puts a copy of its own in the model.")

    @titled("Adding an edge device switches Edge modeling on and shows its card")
    def test_adding_an_edge_device_switches_edge_modeling_on(self, model_builder_page, team_library):
        builder, page = model_builder_page, model_builder_page.page
        seeded_ecommerce(builder)
        open_object_library(builder)
        load_library(page, team_library)

        unfold(page, "Team sensor")
        add_to_model(page, "Team sensor")
        expect(page.locator("#edge-modeling-toggle")).to_be_checked()
        builder.ungrouped_edge_device_should_exist("Team sensor")
        screen(page, "server-added", why="The first edge device turns Edge modeling on, and its card is drawn.")
