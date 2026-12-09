"""A model's object library through the views: kept with its model, carried by its file, refused where it does not
belong."""
from comprehension_harness.python.declare import planned_test


@planned_test("object-library-picking#library-slot-store: an edit of the model keeps its library in the Redis and "
              "Postgres payloads")
def test_an_edit_of_the_model_keeps_its_library():
    pass


@planned_test("object-library-picking#library-in-model-file: a downloaded model carries its library, and opening "
              "that file brings back the model and the library [travels-with-the-model]")
def test_a_downloaded_model_carries_its_library():
    pass


@planned_test("object-library-picking#file-kinds-kept-apart: Open a file refuses a library file and "
              "`load_object_library_file` a model's file, each naming where it belongs [file-kinds-kept-apart]")
def test_each_file_kind_is_refused_where_it_does_not_belong():
    pass


@planned_test("object-library-picking#library-load: a library file beyond the session budget is refused with its "
              "size and the budget, the library unchanged [library-within-budget]")
def test_a_library_file_beyond_the_budget_is_refused():
    pass


@planned_test("object-library-picking#add-from-library: `add_object_library_entry` adds a library edge device to the "
              "model with its components, under fresh ids")
def test_a_library_edge_device_joins_the_model_with_its_components():
    pass
