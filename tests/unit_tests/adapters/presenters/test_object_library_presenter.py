"""The Object library panel's view model, read from a library document."""
from comprehension_harness.python.declare import planned_test


@planned_test("object-library-picking#library-panel: `library_panel_context` gives servers then edge devices, each "
              "counted, entries in name order with their values, parts and sources")
def test_library_panel_context_lists_each_kind_counted_with_its_entries():
    pass
