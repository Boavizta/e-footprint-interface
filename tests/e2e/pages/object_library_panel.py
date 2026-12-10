"""Object library panel page object - the side panel Modeling actions opens on the model's library."""
from playwright.sync_api import Page, expect

from tests.e2e.utils import click_and_wait_for_htmx


class ObjectLibraryPanel:
    """The Object library side panel: its library file, its name filter and its entries."""

    def __init__(self, page: Page):
        self.page = page
        self.file_input = page.locator("#object-library-input")
        self.file_name = page.locator("#object-library-file-name")
        self.filter = page.locator("[data-library-filter]")

    def load(self, path):
        """Load a library file and wait for the panel to show its name."""
        with self.page.expect_response("**/load-object-library/"):
            self.file_input.set_input_files(path)
        expect(self.file_name).to_have_text(path.name)
        return self

    def entry(self, name):
        return self.page.locator(f'[data-library-entry="{name.lower()}"]')

    def unfold(self, name):
        """Unfold an entry to its Add to model, its values and its parts."""
        entry = self.entry(name)
        entry.locator("summary").click()
        expect(entry.get_by_role("button", name="Add to model")).to_be_visible()
        return entry

    def scroll_to_last_part(self, name):
        """Scroll the panel down to an unfolded entry's last storage or component."""
        self.entry(name).locator("table").last.scroll_into_view_if_needed()
        return self

    def add_to_model(self, name):
        """Click an unfolded entry's Add to model and wait for its response."""
        click_and_wait_for_htmx(self.page, self.entry(name).get_by_role("button", name="Add to model"))
        return self
