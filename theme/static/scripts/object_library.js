/* Object library panel: the name filter hides the entries whose name lacks its text and counts each kind's entries
   left. Every entry is in the panel's markup, so the filter sends no request.
   See conventions.md → JavaScript (IIFE + delegated listener). */
(function () {
    // @built object-library-picking#library-panel:filter
    function filterLibraryEntries(filterInput) {
        const text = filterInput.value.trim().toLowerCase();
        document.querySelectorAll("[data-library-kind]").forEach((kind) => {
            let shown = 0;
            kind.querySelectorAll("[data-library-entry]").forEach((entry) => {
                entry.hidden = !entry.dataset.libraryEntry.includes(text);
                if (!entry.hidden) {
                    shown += 1;
                }
            });
            kind.querySelector("[data-library-count]").textContent = shown;
        });
    }

    document.addEventListener("input", (event) => {
        if (event.target.matches("[data-library-filter]")) {
            filterLibraryEntries(event.target);
        }
    });

    if (typeof module !== "undefined" && module.exports) {
        module.exports = { filterLibraryEntries };
    }
})();
