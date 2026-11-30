from model_builder.domain.entities.web_abstract_modeling_classes.modeling_object_web import ModelingObjectWeb


class EdgeComputerRAMComponentWeb(ModelingObjectWeb):
    @property
    def calculated_attributes_without_validations(self):
        return [elt for elt in self.modeling_obj.calculated_attributes_without_validations
                if elt not in ["ram", "base_ram_consumption", "lifespan",
                               "instances_manufacturing_footprint_per_usage_pattern", "instances_manufacturing_footprint"]]
