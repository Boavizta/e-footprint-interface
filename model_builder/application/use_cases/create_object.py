"""Use case for creating new modeling objects.

This module contains the business logic for object creation, separated from
HTTP/presentation concerns. The use case returns pure data that can be
presented by any adapter (HTMX, API, CLI, etc.).
"""
from dataclasses import dataclass, field
from typing import Dict, Any, Optional, List

from model_builder.domain.entities.web_core.model_web import ModelWeb
from model_builder.domain.interfaces import ISystemRepository
from model_builder.domain.oob_region import OobRegion


@dataclass
class CreateObjectInput:
    """Input data for object creation.

    Note: form_data should be pre-parsed by the adapter layer using
    parse_form_data(). It should contain clean attribute names
    (no prefixes), nested form data under _parsed_* keys, and units under _units key.
    """
    object_type: str
    form_data: Dict[str, Any]  # Pre-parsed form data (clean attribute names)
    parent_id: Optional[str] = None
    simplified_settings: list[dict] = field(default_factory=list)


@dataclass
class CreateObjectOutput:
    """Output data from object creation."""
    created_object_id: str
    created_object_name: str
    created_object_type: str
    template_name: str
    web_id: str
    parent_was_linked: bool = False
    linked_parent_id: Optional[str] = None
    linked_parent_web_id: Optional[str] = None
    # For cases where a different object should be returned (e.g., server instead of service)
    override_object: Optional[Any] = None
    model_web: ModelWeb = None
    oob_regions: List[OobRegion] = field(default_factory=list)
    replaces_primary_render: bool = False
    simplified_added: set = field(default_factory=set)


def persist_created_object(model_web: ModelWeb, catalog_factory, added_obj, simplified_settings=None,
                           **links) -> CreateObjectOutput:
    """Persist an object just added to the model and describe it for the presenter, with the side effects of its
    creation. ``links`` are the output's parent-link and override fields, for an object created under a parent."""
    from model_builder.application.use_cases.simplified_inputs import persist_structural_change

    simplified_added = persist_structural_change(model_web, catalog_factory, simplified_settings, added_obj)
    side_effects = added_obj.create_side_effects()
    return CreateObjectOutput(
        created_object_id=added_obj.efootprint_id,
        created_object_name=added_obj.name,
        created_object_type=added_obj.class_as_simple_str,
        template_name=added_obj.template_name,
        web_id=added_obj.web_id,
        model_web=model_web,
        oob_regions=side_effects.oob_regions,
        replaces_primary_render=side_effects.replaces_primary_render,
        simplified_added=simplified_added,
        **links,
    )


class CreateObjectUseCase:
    """Use case for creating a new modeling object.

    This class encapsulates the business logic for creating objects,
    including linking to parent objects when needed. It returns pure
    data without any HTTP/presentation concerns.
    """

    def __init__(self, repository: ISystemRepository, catalog_factory):
        """Initialize with a system repository.

        Args:
            repository: Repository for loading and saving system data.
        """
        self.repository = repository
        self.catalog_factory = catalog_factory

    def execute(self, input_data: CreateObjectInput) -> CreateObjectOutput:
        """Execute the object creation use case.

        Args:
            input_data: The input containing object type, form data, and optional parent ID.

        Returns:
            CreateObjectOutput with the created object details.

        Raises:
            Exception: Re-raises any exception after cleaning up the created object.
        """
        from model_builder.domain.entities.web_core.model_web import ModelWeb
        from model_builder.domain.object_factory import create_efootprint_obj_from_parsed_data
        from model_builder.domain.efootprint_to_web_mapping import EFOOTPRINT_CLASS_STR_TO_WEB_CLASS_MAPPING

        # 1. Load system
        model_web = ModelWeb(self.repository)

        # 2. Get input web class - hooks may be defined here
        input_web_class = EFOOTPRINT_CLASS_STR_TO_WEB_CLASS_MAPPING.get(input_data.object_type)
        form_data = input_data.form_data

        # 3. Apply hooks from input web class first (before type resolution)
        # 3a. Pre-create hook: create prerequisite objects (e.g., server creates storage)
        if input_web_class and hasattr(input_web_class, 'pre_create'):
            form_data = input_web_class.pre_create(form_data, model_web)

        # 3b. Prepare input hook: modify form data before creation
        if input_web_class and hasattr(input_web_class, 'prepare_creation_input'):
            form_data = input_web_class.prepare_creation_input(form_data)

        # 4. Determine actual object type (may be different from input if using type_object_available)
        object_creation_type = form_data.get("type_object_available", input_data.object_type)

        # 5. Get creation web class - may have additional hooks
        web_class = EFOOTPRINT_CLASS_STR_TO_WEB_CLASS_MAPPING.get(object_creation_type)

        # 5a. Apply hooks from creation web class (if different from input class)
        if web_class and web_class != input_web_class:
            if hasattr(web_class, 'pre_create'):
                form_data = web_class.pre_create(form_data, model_web)
            if hasattr(web_class, 'prepare_creation_input'):
                form_data = web_class.prepare_creation_input(form_data)

        # 6. Create the efootprint object from form data (already parsed by adapter)
        try:
            new_efootprint_obj = create_efootprint_obj_from_parsed_data(form_data, model_web, object_creation_type)
        except Exception as e:
            # 6a. Handle creation error hook (e.g., ExternalAPI handled InsufficientCapacityError)
            # Check input_web_class first, then web_class
            handler_class = None
            if input_web_class and hasattr(input_web_class, 'handle_creation_error'):
                handler_class = input_web_class
            elif web_class and hasattr(web_class, 'handle_creation_error'):
                handler_class = web_class

            if handler_class:
                new_efootprint_obj = handler_class.handle_creation_error(e, form_data, model_web)
            else:
                raise e

        added_obj = None
        try:
            # 7a. Pre-add hook: perform actions before adding to system (e.g., link to system lists)
            # Check both input_web_class and web_class
            if input_web_class and hasattr(input_web_class, 'pre_add_to_system'):
                input_web_class.pre_add_to_system(new_efootprint_obj, model_web)
            elif web_class and hasattr(web_class, 'pre_add_to_system'):
                web_class.pre_add_to_system(new_efootprint_obj, model_web)

            # 7b. Add to system
            added_obj = model_web.add_new_efootprint_object_to_system(new_efootprint_obj)

            # 8. Handle parent linking if needed
            parent_was_linked = False
            linked_parent_id = None
            linked_parent_web_id = None

            # Check if this class should skip parent linking (e.g., services link via 'server' field)
            skip_linking = (getattr(input_web_class, 'skip_parent_linking', False)
                            or getattr(web_class, 'skip_parent_linking', False))

            if input_data.parent_id and not skip_linking:
                link_count = form_data.get("parent_link_count")
                parent_was_linked, linked_parent_web_id = self._link_to_parent(
                    model_web, added_obj, input_data.parent_id, 1 if link_count is None else link_count)
                linked_parent_id = input_data.parent_id

            # 9. Post-create hook (e.g., ExternalAPI returned server instead of service)
            # Check input_web_class first, then web_class
            override_object = None
            post_create_class = None
            if input_web_class and hasattr(input_web_class, 'post_create'):
                post_create_class = input_web_class
            elif web_class and hasattr(web_class, 'post_create'):
                post_create_class = web_class

            if post_create_class:
                post_create_result = post_create_class.post_create(added_obj, form_data, model_web)
                if post_create_result and post_create_result.get("return_server_instead"):
                    override_object = post_create_result.get("server_web")

            # 10. Persist, then build the output with the creation's side effects
            return persist_created_object(
                model_web, self.catalog_factory, added_obj, input_data.simplified_settings,
                parent_was_linked=parent_was_linked, linked_parent_id=linked_parent_id,
                linked_parent_web_id=linked_parent_web_id, override_object=override_object)
        except Exception as e:
            if added_obj is not None:
                from efootprint.logger import logger
                logger.error("An error occurred during new object creation, deleting the created object.")
            raise e

    def _link_to_parent(self, model_web, added_obj, parent_id: str, count: float = 1):
        """Link the created object to its parent.

        Returns:
            Tuple of (parent_was_linked, parent_web_id)
        """
        from model_builder.domain.services import ObjectLinkingService
        from model_builder.domain.object_factory import edit_object_from_parsed_data

        # Use domain service to find attribute and build edit data
        linking_service = ObjectLinkingService()
        link_result = linking_service.link_child_to_parent(model_web, added_obj, parent_id, count)

        # Edit the parent - edit_data is already in clean format (no prefixes)
        edit_object_from_parsed_data(link_result.edit_data, link_result.parent_web_obj)

        return True, link_result.parent_web_obj.web_id
