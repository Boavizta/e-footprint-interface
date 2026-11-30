from typing import Tuple, List, Optional

from model_builder.domain.entities.web_abstract_modeling_classes.modeling_object_web import ModelingObjectWeb
from model_builder.narrate import planned


class EdgeApplianceComponentWeb(ModelingObjectWeb):
    @property
    def list_containers_and_attr_name_in_list_container(self) -> Tuple[List["ModelingObjectWeb"], Optional[str]]:
        planned.remove("bug-fixes-2026-10#confirmation-tells-the-deletion",
                       "The generic lookup of `ModelingObjectWeb` answers: the device card does not draw this part.")
        edge_appliance_web = self.edge_device
        return [edge_appliance_web], "components"

    @property
    def calculated_attributes_without_validations(self):
        return [elt for elt in self.modeling_obj.calculated_attributes_without_validations
                if elt not in ["lifespan", "power", "idle_power"]]
