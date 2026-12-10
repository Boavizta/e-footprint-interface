from django.urls import path

import model_builder.adapters.views.views_addition
import model_builder.adapters.views.views_ai_bootstrap
import model_builder.adapters.views.views_deletion
import model_builder.adapters.views.views_dict_mutation
import model_builder.adapters.views.views_list_mutation
import model_builder.adapters.views.views_edition
import model_builder.adapters.views.views_help
import model_builder.adapters.views.views_onboarding
import model_builder.adapters.views.views_timeseries_preview
import model_builder.adapters.views.views_workspace
import model_builder.adapters.views.views_support
from .adapters.views import views_simplified_inputs
from .adapters.views import views
from .adapters.views import sankey_views
from .adapters.views import views_object_library
from model_builder.narrate import built

urlpatterns = [
    path("simplified-input-field/<object_id>/<str:attribute>/", views_simplified_inputs.simplified_input_field,
         name="simplified-input-field"),
    path("simplified-timeseries-panel/<object_id>/<str:attribute>/", views_simplified_inputs.simplified_timeseries_panel,
         name="simplified-timeseries-panel"),
    path("edit-simplified-input/<object_id>/<str:attribute>/", views_simplified_inputs.edit_simplified_input,
         name="edit-simplified-input"),
    path("patch-simplified-inputs/", views_simplified_inputs.patch_simplified_inputs, name="patch-simplified-inputs"),
    path("simplified-input-bookmark/<object_id>/<str:attribute>/", views_simplified_inputs.simplified_input_bookmark,
         name="simplified-input-bookmark"),
    path("simplified-inputs/", views_simplified_inputs.simplified_inputs, name="simplified-inputs"),
    path("save-simplified-inputs/", views_simplified_inputs.save_simplified_inputs, name="save-simplified-inputs"),
    path("", views.model_builder_main, name="model-builder"),
    path("support/", model_builder.adapters.views.views_support.support, name="model-builder-support"),
    path("data-privacy/", model_builder.adapters.views.views_support.data_privacy, name="data-privacy"),
    path("workspace-storage-status/", model_builder.adapters.views.views_support.workspace_storage_status,
         name="workspace-storage-status"),
    path("recovery-retention/", model_builder.adapters.views.views_support.update_recovery_retention,
         name="update-recovery-retention"),
    path("open-example-picker/", model_builder.adapters.views.views_onboarding.open_example_picker,
         name="open-example-picker"),
    path("load-example/<example_id>/", model_builder.adapters.views.views_onboarding.load_example,
         name="load-example"),
    path("start-ai-bootstrap/", model_builder.adapters.views.views_ai_bootstrap.start_ai_bootstrap,
         name="start-ai-bootstrap"),
    path("generate-ai-bootstrap/", model_builder.adapters.views.views_ai_bootstrap.generate_ai_bootstrap,
         name="generate-ai-bootstrap"),
    path("reset-model/", views.reset_model, name="reset-model"),
    path("save-card-order/", views.save_card_order, name="save-card-order"),
    path("timeseries-preview/", model_builder.adapters.views.views_timeseries_preview.timeseries_preview,
         name="timeseries-preview"),
    path("switch-model/", model_builder.adapters.views.views_workspace.switch_model, name="switch-model"),
    path("add-model/", model_builder.adapters.views.views_workspace.add_model, name="add-model"),
    path("open-add-model-import-panel/", model_builder.adapters.views.views_workspace.open_add_model_import_panel,
         name="open-add-model-import-panel"),
    path("remove-model/", model_builder.adapters.views.views_workspace.remove_model, name="remove-model"),
    path("compare/", model_builder.adapters.views.views_workspace.compare, name="compare-models"),
    path("recover/", views.recover_model, name="recover-model"),
    path("download-raw-json/", views.download_raw_json, name="download-raw-json"),
    path("open-create-object-panel/<object_type>/",
         model_builder.adapters.views.views_addition.open_create_object_panel, name="open-add-new-object-panel"),
    path("add-object/<object_type>/",
         model_builder.adapters.views.views_addition.add_object, name="add-new-object"),
    path("open-edit-object-panel/<object_id>/", model_builder.adapters.views.views_edition.open_edit_object_panel,
         name="open-edit-object-panel"),
    path("edit-object/<object_id>/", model_builder.adapters.views.views_edition.edit_object, name="edit-object"),
    path("open-link-existing-panel/<parent_id>/<child_type_str>/",
         model_builder.adapters.views.views_edition.open_link_existing_panel,
         name="open-link-existing-panel"),
    path("open-help-drawer/<str:class_name>/",
         model_builder.adapters.views.views_help.open_help_drawer,
         name="open-help-drawer"),
    path("update-dict-count/<str:parent_id>/<str:key_id>/",
         model_builder.adapters.views.views_dict_mutation.update_dict_count,
         name="update-dict-count"),
    path("unlink-dict-entry/<str:parent_id>/<str:key_id>/",
         model_builder.adapters.views.views_dict_mutation.unlink_dict_entry,
         name="unlink-dict-entry"),
    path("link-dict-entry/<str:key_id>/",
         model_builder.adapters.views.views_dict_mutation.link_dict_entry,
         name="link-dict-entry"),
    path("unlink-list-entry/<str:parent_id>/<str:child_id>/",
         model_builder.adapters.views.views_list_mutation.unlink_list_entry,
         name="unlink-list-entry"),
    path("link-list-entry/<str:child_id>/",
         model_builder.adapters.views.views_list_mutation.link_list_entry,
         name="link-list-entry"),
    path("delete-object/<object_id>/", model_builder.adapters.views.views_deletion.delete_object, name="delete-object"),
    path("ask-delete-object/<object_id>/", model_builder.adapters.views.views_deletion.ask_delete_object, name="ask-delete-object"),
    path("download-json/", views.download_json, name="download-json"),
    path("download-workspace/", views.download_workspace, name="download-workspace"),
    path("result-chart/", views.result_chart, name="result-chart"),
    path("open-import-json-panel/", views.open_import_json_panel, name="open-import-json-panel"),
    path("upload-json/", views.upload_json, name="upload-json"),
    path("display-calculus-graph/<efootprint_id>/<attr_name>/", model_builder.adapters.views.views.display_calculus_graph,
         name="display-calculus-graph"),
    path("display-calculus-graph/<efootprint_id>/<attr_name>/<id_of_key_in_dict>", model_builder.adapters.views.views.display_calculus_graph,
         name="display-calculus-graph-from-dict"),
    path("graph/<cache_key>", model_builder.adapters.views.views.get_calculus_graph, name="get-graph"),
    path("download-sources/", views.download_sources, name="download-sources"),
    path("source-table/", views.source_table, name="source-table"),
    path("source-table-row-editor/<object_id>/<str:attr_name>/", views.source_table_row_editor,
         name="source-table-row-editor"),
    path("open-panel-system-name/", model_builder.adapters.views.views_edition.open_panel_system_name,
         name="open-panel-system-name"),
    path("save-system-name/", model_builder.adapters.views.views_edition.save_system_name, name="save-system-name"),
    path("get_explainable_hourly_quantity_chart_and_explanation/<efootprint_id>/<attr_name>/",
         model_builder.adapters.views.views.get_explainable_hourly_quantity_chart_and_explanation,
         name="get_explainable_hourly_quantity_chart_and_explanation"),
    path("get_explainable_hourly_quantity_chart_and_explanation/<efootprint_id>/<attr_name>/<id_of_key_in_dict>",
         model_builder.adapters.views.views.get_explainable_hourly_quantity_chart_and_explanation,
         name="get_explainable_hourly_quantity_chart_and_explanation_from_dict"),
    path("get_explainable_recurrent_quantity_chart_and_explanation/<efootprint_id>/<attr_name>/",
         model_builder.adapters.views.views.get_explainable_recurrent_quantity_chart_and_explanation,
         name="get_explainable_recurrent_quantity_chart_and_explanation"),
    path("get_calculated_attribute_explanation/<efootprint_id>/<attr_name>/",
         model_builder.adapters.views.views.get_calculated_attribute_explanation,
         name="get_calculated_attribute_explanation"),
    path("get_calculated_attribute_explanation/<efootprint_id>/<attr_name>/<id_of_key_in_dict>",
         model_builder.adapters.views.views.get_calculated_attribute_explanation,
         name="get_calculated_attribute_explanation_from_dict"),
    path("get_eco_logits_calculated_attribute_explanation/<efootprint_id>/<attr_name>/",
         model_builder.adapters.views.views.get_eco_logits_calculated_attribute_explanation,
         name="get_eco_logits_calculated_attribute_explanation"),
    path("sankey-diagram/", sankey_views.sankey_diagram, name="sankey-diagram"),
    path("sankey-cards/", sankey_views.sankey_cards, name="sankey-cards"),
    path("sankey-delete-card/", sankey_views.sankey_delete_card, name="sankey-delete-card"),
    path("sankey-form/", sankey_views.sankey_form, name="sankey-form"),
]

built("object-library-picking#library-panel:route")
urlpatterns.append(path("object-library/", views_object_library.open_object_library_panel, name="object-library"))

built("object-library-picking#load-library-file:route")
urlpatterns.append(path("load-object-library/", views_object_library.load_object_library_file,
                        name="load-object-library"))

built("object-library-picking#library-download:route")
urlpatterns.append(path("download-object-library/", views.download_object_library, name="download-object-library"))

built("object-library-picking#add-from-library:route")
urlpatterns.append(path("add-object-library-entry/", views_object_library.add_object_library_entry,
                        name="add-object-library-entry"))
