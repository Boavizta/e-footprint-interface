"""A model's object library through the views: kept with its model, carried by its file, refused where it does not
belong."""
from comprehension_harness.python.declare import planned_test


@planned_test("object-library-picking#library-slot-store: an edit of the model keeps its library in the Redis and "
              "Postgres payloads")
def test_an_edit_of_the_model_keeps_its_library():
    pass


# A save that read the library back from the stored payload would keep it under the model that replaces the slot's.
@planned_test("object-library-picking#library-slot-store: a reset of the model leaves it with no library")
def test_a_reset_model_has_no_library():
    pass


@planned_test("object-library-picking#library-in-model-file: a downloaded model carries its library, and opening "
              "that file brings back the model and the library [travels-with-the-model]")
def test_a_downloaded_model_carries_its_library():
    pass


# The copy's fresh System id and the restore of a comparison file each rebuild a model's document: a key left out of
# either, or a save that strips the keys its repository does not hold yet, loses the library in silence.
@planned_test("object-library-picking#library-in-model-file: a duplicate keeps its model's library, and a comparison "
              "file brings each model's library back")
def test_a_duplicate_and_a_comparison_file_keep_each_model_library():
    pass


@planned_test("object-library-picking#file-kinds-kept-apart: Open a file refuses a library file, the library load "
              "a comparison or library-less model's file, each naming its place [file-kinds-kept-apart]")
def test_each_file_kind_is_refused_where_it_does_not_belong():
    pass


@planned_test("object-library-picking#load-library-file: a library file replaces the model's library: the panel lists "
              "its entries alone, under the file's name")
def test_a_library_file_replaces_the_model_library():
    pass


@planned_test("object-library-picking#load-library-file: a model's file loads the library it carries, named after the "
              "file")
def test_a_model_file_loads_the_library_it_carries():
    pass


@planned_test("object-library-picking#load-library-file: a library file beyond the session budget is refused with its "
              "size and the budget, the library unchanged [library-within-budget]")
def test_a_library_file_beyond_the_budget_is_refused():
    pass


@planned_test("object-library-picking#add-from-library: `add_object_library_entry` adds a library edge device to the "
              "model with its components, under fresh ids")
def test_a_library_edge_device_joins_the_model_with_its_components():
    pass


@planned_test("object-library-picking#library-download: the library downloads as the document its slot stores, under "
              "its stored file name")
def test_the_library_downloads_as_stored_under_its_file_name():
    pass


# The menu is drawn by the page, by a load and by a switch: a path left out shows the other model's menu.
@planned_test("object-library-picking#library-download: the download menu offers the library once loaded, and follows "
              "a switch between a model with one and one without")
def test_the_download_menu_follows_the_library_of_the_active_model():
    pass
