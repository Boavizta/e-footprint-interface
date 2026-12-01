from model_builder.domain.services.group_membership_service import (
    apply_parent_group_memberships_from_form_data,
)
from model_builder.narrate import planned


class EdgeGroupMemberMixin:
    """Shared behavior for objects that can belong to EdgeDeviceGroups (devices and sub-groups).

    Edit-panel membership sections come from the generic `dict_membership_sections` on
    `ModelingObjectWeb`; this mixin only keeps the creation-flow and deletion specifics.
    """

    # The pre_delete hook below removes self from parent group dicts, so the generic delete flow
    # must not treat those dicts as containers to edit (see DeleteObjectUseCase). The groups then
    # count among the holders that block a deletion: can_delete below is the flag's pair.
    handles_own_dict_memberships = True

    @classmethod
    def get_creation_context_overrides(cls, model_web) -> dict:
        return {
            "available_groups_to_join": sorted(
                model_web.edge_device_groups, key=lambda g: g.name),
        }

    @classmethod
    def post_create(cls, added_obj, form_data, model_web):
        apply_parent_group_memberships_from_form_data(added_obj, form_data, model_web)
        return None

    @classmethod
    def can_delete(cls, web_obj) -> tuple:
        """Parent groups never block: pre_delete takes the object out of them. Every other holder does."""
        parent_group_ids = {group.id for group in web_obj.modeling_obj.parent_groups}
        blocking_names = [container.name for container in web_obj.modeling_obj_containers
                          if container.efootprint_id not in parent_group_ids]
        return not blocking_names, blocking_names

    def delete_side_effects(self):
        from model_builder.domain.oob_region import OobRegion
        regions = super().delete_side_effects()
        regions.append(OobRegion("edge_device_lists"))
        planned.evidence("bug-fixes-2026-10#links-follow-moved-cards",
                         "A group's deletion asks for the edge lists, and for nothing that redraws the needs.",
                         lambda: {"deleted": self.name, "asks_for_the_journeys": any(
                             region.key == "usage_journey_list" for region in regions)},
                         expect=lambda: {"asks_for_the_journeys": self.class_as_simple_str == "EdgeDeviceGroup"})
        return regions

    @classmethod
    def pre_delete(cls, web_obj, model_web):
        """Remove references from parent groups before deletion."""
        del model_web
        efp_obj = web_obj.modeling_obj
        for parent_dict in list(efp_obj.explainable_object_dicts_containers):
            if efp_obj in parent_dict:
                del parent_dict[efp_obj]
