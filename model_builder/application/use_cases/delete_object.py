"""Use case for deleting modeling objects.

This module contains the business logic for object deletion, separated from
HTTP/presentation concerns.
"""
from dataclasses import dataclass, field
from typing import Dict, Any, List, Optional

from model_builder.domain.entities.web_core.model_web import ModelWeb
from model_builder.domain.oob_region import OobRegion
from model_builder.narrate import planned


@dataclass
class DeleteObjectInput:
    """Input data for object deletion."""
    object_id: str
    form_data: Optional[Dict[str, Any]] = None  # For list removal operations


@dataclass
class DeleteCheckResult:
    """Result of checking if an object can be deleted."""
    can_delete: bool

    # @planned bug-fixes-2026-10#confirmation-tells-the-deletion The three accordion fields and is_list_or_dict_deletion go: the
    # objects also deleted and the children kept take their place.

    is_list_or_dict_deletion: bool = False
    blocking_containers: List[str] = field(default_factory=list)
    has_accordion_children: bool = False
    accordion_children_count: int = 0
    accordion_children_class_type: str = ""  # Raw class type for presenter to resolve label
    is_mirrored: bool = False
    mirrored_count: int = 0
    selected_fields_removed: list = field(default_factory=list)


@dataclass
class DeleteObjectOutput:
    """Output data from object deletion."""
    deleted_object_name: str
    deleted_object_type: str
    web_id: str = ""
    was_list_deletion: bool = False
    # For list deletions, we need the edited containers to generate HTML in presenter
    edited_containers: List[Any] = field(default_factory=list)
    oob_regions: List[OobRegion] = field(default_factory=list)


class DeleteObjectUseCase:
    """Use case for deleting a modeling object.

    This class encapsulates the business logic for deleting objects,
    including handling list container removals.
    """

    def __init__(self, model_web: ModelWeb, catalog_factory):
        """Initialize with a loaded web model.

        Args:
            model_web: web model loaded with system data.
        """
        self.model_web = model_web
        self.catalog_factory = catalog_factory

    @staticmethod
    def _container_removal_targets(web_obj, web_class):
        """Nesting containers whose list/dict attribute must be edited before deletion.

        Classes that declare `handles_own_dict_memberships` (e.g. edge group members) remove
        themselves from their parent dicts in their pre_delete hook, so their dict containers
        are excluded here.
        """
        list_containers, list_attr_name = web_obj.list_containers_and_attr_name_in_list_container
        dict_containers, dict_attr_name = web_obj.dict_containers_and_attr_name_in_dict_container
        list_containers = [c for c in list_containers if c.renders_relationship_children_as_nested_cards]
        dict_containers = [c for c in dict_containers if c.renders_relationship_children_as_nested_cards]
        if web_class and getattr(web_class, "handles_own_dict_memberships", False):
            dict_containers = []
        return list_containers, list_attr_name, dict_containers, dict_attr_name

    def check_can_delete(self, object_id: str) -> DeleteCheckResult:
        """Check if an object can be deleted and gather context for confirmation.

        Args:
            object_id: The ID of the object to check.

        Returns:
            DeleteCheckResult with deletion context information.
        """
        from model_builder.domain.efootprint_to_web_mapping import EFOOTPRINT_CLASS_STR_TO_WEB_CLASS_MAPPING

        web_obj = self.model_web.get_web_object_from_efootprint_id(object_id)
        internal_parents = web_obj.modeling_obj.internal_modeling_obj_containers
        if internal_parents:
            return DeleteCheckResult(
                can_delete=False,
                blocking_containers=sorted({parent.name for parent in internal_parents}),
            )
        web_class = EFOOTPRINT_CLASS_STR_TO_WEB_CLASS_MAPPING.get(web_obj.class_as_simple_str)

        list_containers, _, dict_containers, _ = self._container_removal_targets(web_obj, web_class)
        list_or_dict_containers = list_containers + dict_containers

        removal_ids = {container.efootprint_id for container in list_or_dict_containers}
        residual_containers = [container for container in web_obj.modeling_obj_containers
                               if container.efootprint_id not in removal_ids]
        if residual_containers:
            # Check if class has custom blocking logic via can_delete hook
            if web_class and hasattr(web_class, 'can_delete'):
                can_delete, blocking_names = web_class.can_delete(web_obj)
                if not can_delete:
                    return DeleteCheckResult(can_delete=False, blocking_containers=blocking_names)
            else:
                blocking_names = [obj.name for obj in residual_containers]
                planned.evidence("bug-fixes-2026-10#group-membership-never-blocks",
                                 "A group member has no can_delete hook: **every holder blocks it**, its groups included.",
                                 lambda: {"deleting": web_obj.name, "blocked_by": blocking_names},
                                 expect=lambda: {"blocked_by": [obj.name for obj in residual_containers
                                                                if obj.class_as_simple_str != "EdgeDeviceGroup"]})
                return DeleteCheckResult(
                    can_delete=False,
                    blocking_containers=blocking_names,
                )

        # Check for accordion children
        accordion_children = web_obj.accordion_children
        has_children = len(accordion_children) > 0
        children_class_type = accordion_children[0].class_as_simple_str if has_children else ""

        # Check for mirroring
        mirrored_cards = web_obj.mirrored_cards
        is_mirrored = len(mirrored_cards) > 1

        from model_builder.domain.services.simplified_inputs import FieldAddress, normalize_definition

        definition = normalize_definition(self.model_web.repository.interface_config.get("simplified_inputs"))
        selected = [FieldAddress(owner, attribute) for owner, attributes in definition["fields"].items()
                    for attribute, setting in attributes.items() if setting["included"]]
        removed_fields = []
        planned("bug-fixes-2026-10#confirmation-tells-the-deletion:trial",
                "The deletion always runs on a copy: objects whose id the copy no longer has are deleted; direct "
                "children it still has are kept.",
                lambda: {"deleting": web_obj.name, "counted_as_deleted": len(accordion_children),
                         "trial_runs": bool(selected)},
                expect={"trial_runs": True})
        if selected:
            preview = ModelWeb(self.model_web.repository, system_data=self.model_web.to_json(save_computed_state=False))
            DeleteObjectUseCase(preview, self.catalog_factory)._delete(DeleteObjectInput(object_id))
            removed_fields = [address for address in selected if address.object_id not in preview.flat_efootprint_objs_dict]

        return DeleteCheckResult(
            can_delete=True,
            selected_fields_removed=removed_fields,
            is_list_or_dict_deletion=bool(list_or_dict_containers),
            has_accordion_children=has_children,
            accordion_children_count=len(accordion_children),
            accordion_children_class_type=children_class_type,
            is_mirrored=is_mirrored,
            mirrored_count=len(mirrored_cards),
        )

    def execute(self, input_data: DeleteObjectInput) -> DeleteObjectOutput:
        from model_builder.application.use_cases.simplified_inputs import persist_structural_change

        output = self._delete(input_data)
        persist_structural_change(self.model_web, self.catalog_factory)
        return output

    def _delete(self, input_data: DeleteObjectInput) -> DeleteObjectOutput:
        """Execute the object deletion use case.

        Args:
            input_data: The input containing object ID and optional form data.

        Returns:
            DeleteObjectOutput with deletion results.
        """
        from model_builder.domain.services import EditService
        from model_builder.domain.efootprint_to_web_mapping import EFOOTPRINT_CLASS_STR_TO_WEB_CLASS_MAPPING
        from efootprint.logger import logger

        web_obj = self.model_web.get_web_object_from_efootprint_id(input_data.object_id)
        internal_parents = web_obj.modeling_obj.internal_modeling_obj_containers
        if internal_parents:
            parent_names = ", ".join(parent.name for parent in internal_parents)
            raise ValueError(
                f"{web_obj.name} is managed automatically by {parent_names}. "
                "Edit its parent to change its inputs."
            )

        object_name = web_obj.name
        object_type = web_obj.class_as_simple_str
        web_class = EFOOTPRINT_CLASS_STR_TO_WEB_CLASS_MAPPING.get(object_type)

        list_containers, attr_name_in_list_container, dict_containers, attr_name_in_dict_container = (
            self._container_removal_targets(web_obj, web_class))

        if list_containers or dict_containers:
            # Child deletion: remove from all list and dict containers using domain service
            from model_builder.domain.services.object_linking_service import serialize_weighted_dict_entry
            edit_service = EditService()
            edited_containers = []

            containers_with_attrs = (
                [(container, attr_name_in_list_container, False) for container in list_containers]
                + [(container, attr_name_in_dict_container, True) for container in dict_containers])
            for container, attr_name, is_dict_container in containers_with_attrs:
                logger.info(f"Removing {web_obj.name} from {container.name}")

                # Build edit data to remove this object from the container attribute
                if is_dict_container:
                    new_attr_value = {
                        key.id: serialize_weighted_dict_entry(value)
                        for key, value in container.get_efootprint_value(attr_name).items()
                        if key.id != web_obj.efootprint_id
                    }
                else:
                    new_attr_value = [
                        list_attribute.efootprint_id
                        for list_attribute in getattr(container, attr_name)
                        if list_attribute.efootprint_id != web_obj.efootprint_id
                    ]
                edit_data = {"name": container.name, attr_name: new_attr_value}

                # Use domain service (no HTML generation)
                edit_result = edit_service.edit_with_cascade_cleanup(container, edit_data)
                edited_containers.append(edit_result.edited_object)

            # Call delete_side_effects after deletion so constraint diff reflects post-deletion state
            oob_regions = web_obj.delete_side_effects()
            return DeleteObjectOutput(
                deleted_object_name=object_name,
                deleted_object_type=object_type,
                was_list_deletion=True,
                edited_containers=edited_containers,
                oob_regions=oob_regions,
            )
        else:
            # Normal deletion
            # Call pre_delete hook if defined (e.g., UsagePattern needs to unlink from system)
            if web_class and hasattr(web_class, 'pre_delete'):
                web_class.pre_delete(web_obj, self.model_web)

            web_id = web_obj.web_id
            web_obj.self_delete()

            # Call delete_side_effects after deletion so constraint diff reflects post-deletion state
            oob_regions = web_obj.delete_side_effects()
            return DeleteObjectOutput(
                deleted_object_name=object_name,
                deleted_object_type=object_type,
                web_id=web_id,
                was_list_deletion=False,
                oob_regions=oob_regions,
            )
