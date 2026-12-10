// The panel is rendered by js_tests/build_fixtures.py from side_panels/object_library.html, as the other fixtures are.
const fs = require("fs");
const path = require("path");

const { filterLibraryEntries } = require("../theme/static/scripts/object_library.js");

beforeEach(() => {
    document.body.innerHTML = fs.readFileSync(path.join(__dirname, "fixtures", "object_library_panel.html"), "utf8");
});

test('object-library-picking#library-panel: typing in the filter hides the entries whose name lacks the text and counts the entries left in each kind', () => {
    const filter = document.querySelector("[data-library-filter]");
    filter.value = "GPU";
    filter.dispatchEvent(new Event("input", { bubbles: true }));

    const shown = [...document.querySelectorAll("[data-library-entry]")]
        .filter((entry) => !entry.hidden).map((entry) => entry.querySelector("summary b").textContent);
    const counts = [...document.querySelectorAll("[data-library-count]")].map((count) => count.textContent);
    expect(shown).toEqual(["Team GPU server"]);
    expect(counts).toEqual(["1", "0"]);

    filter.value = "";
    filterLibraryEntries(filter);
    expect(document.querySelectorAll("[data-library-entry]:not([hidden])")).toHaveLength(3);
});
