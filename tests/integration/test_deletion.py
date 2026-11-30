"""Integration tests for object deletion: standard jobs, services, and edge hardware.

Ported from tests__old/model_builder/test_views_deletion.py.
Dropped:
  - Django request/session scaffolding: not a use-case concern.
  - test_delete_job_linked_to_service_then_service (GenAIJob/GenAIModel): both classes removed.
    Equivalent covered by test_delete_ecologits_job_then_service.
"""
from efootprint.builders.external_apis.ecologits.ecologits_external_api import EcoLogitsGenAIExternalAPI

from comprehension_harness.python.declare import titled
from model_builder.domain.entities.web_core.model_web import ModelWeb
from tests.fixtures.form_data_builders import create_post_data_from_class_default_values
from tests.fixtures.use_case_helpers import create_object, delete_object


def test_delete_video_streaming_job(minimal_repository):
    """Deleting a VideoStreamingJob (list deletion path) removes it from the UJStep and system_data."""
    uj_step_id = ModelWeb(minimal_repository).usage_journey_steps[0].efootprint_id
    existing_server_id = next(iter(minimal_repository.get_system_data()["Server"]))

    service_id = create_object(
        minimal_repository,
        create_post_data_from_class_default_values("Test VideoStreaming", "VideoStreaming",
                                                   efootprint_id_of_parent_to_link_to=existing_server_id),
    )
    job_id = create_object(
        minimal_repository,
        create_post_data_from_class_default_values("Test VideoStreamingJob", "VideoStreamingJob", service=service_id),
        parent_id=uj_step_id,
    )

    assert "VideoStreamingJob" in minimal_repository.get_system_data()

    delete_object(minimal_repository, job_id)

    sd = minimal_repository.get_system_data()
    assert "VideoStreamingJob" not in sd
    assert job_id not in sd["UsageJourneyStep"][uj_step_id]["jobs"]


def test_deleting_dict_child_preserves_sibling_weight_metadata(minimal_repository):
    """Removing one entry from a weighted dict must not rewrite its siblings' weight metadata."""
    uj_step_id = ModelWeb(minimal_repository).usage_journey_steps[0].efootprint_id
    original_job_id = next(iter(minimal_repository.get_system_data()["Job"]))
    existing_server_id = next(iter(minimal_repository.get_system_data()["Server"]))

    service_id = create_object(
        minimal_repository,
        create_post_data_from_class_default_values("Test VideoStreaming", "VideoStreaming",
                                                   efootprint_id_of_parent_to_link_to=existing_server_id),
    )
    job_id = create_object(
        minimal_repository,
        create_post_data_from_class_default_values("Test VideoStreamingJob", "VideoStreamingJob", service=service_id),
        parent_id=uj_step_id,
    )

    created_entry = minimal_repository.get_system_data()["UsageJourneyStep"][uj_step_id]["jobs"][job_id]
    assert created_entry["label"] == "Times per step"

    delete_object(minimal_repository, job_id)

    sibling_entry = minimal_repository.get_system_data()["UsageJourneyStep"][uj_step_id]["jobs"][original_job_id]
    assert sibling_entry["value"] == 1
    assert sibling_entry["label"] == "Times per step"
    assert sibling_entry["source"] == "hypothesis"


def test_delete_uj_step_cascades_to_its_jobs(minimal_repository):
    """Deleting a UsageJourneyStep deletes the jobs it holds in its `jobs` weighted dict.

    Jobs are dict children, and the cascade in `ModelingObjectWeb.self_delete` only sees them because
    the library's `mod_obj_attributes` walks structural dict keys. When it didn't, jobs survived their
    step and kept blocking the deletion of the servers and external APIs they pointed at.
    """
    model_web = ModelWeb(minimal_repository)
    uj_step_id = model_web.usage_journey_steps[0].efootprint_id
    assert "Job" in minimal_repository.get_system_data()

    delete_object(minimal_repository, uj_step_id)

    sd = minimal_repository.get_system_data()
    assert "UsageJourneyStep" not in sd
    assert "Job" not in sd


def test_delete_uj_step_keeps_jobs_shared_with_another_step(minimal_repository):
    """A job held by two steps survives the deletion of one of them."""
    model_web = ModelWeb(minimal_repository)
    uj_step_id = model_web.usage_journey_steps[0].efootprint_id
    uj_id = model_web.usage_journeys[0].efootprint_id
    job_id = next(iter(minimal_repository.get_system_data()["Job"]))

    second_step_id = create_object(
        minimal_repository,
        create_post_data_from_class_default_values("Second step", "UsageJourneyStep", jobs={job_id: 1}),
        parent_id=uj_id,
    )
    assert second_step_id in minimal_repository.get_system_data()["UsageJourneyStep"]

    delete_object(minimal_repository, uj_step_id)

    sd = minimal_repository.get_system_data()
    assert uj_step_id not in sd["UsageJourneyStep"]
    assert job_id in sd["Job"]
    assert job_id in sd["UsageJourneyStep"][second_step_id]["jobs"]


def test_delete_ecologits_job_then_service(default_system_repository_with_journey):
    """Deleting an EcoLogits job then its service clears both from system_data."""
    default_system_repository = default_system_repository_with_journey
    uj_step_id = ModelWeb(default_system_repository).usage_journey_steps[0].efootprint_id

    api_id = create_object(
        default_system_repository,
        create_post_data_from_class_default_values(
            "Test GenAI API", "EcoLogitsGenAIExternalAPI",
            provider=EcoLogitsGenAIExternalAPI.default_values["provider"].value,
            model_name=EcoLogitsGenAIExternalAPI.default_values["model_name"].value),
    )
    job_id = create_object(
        default_system_repository,
        create_post_data_from_class_default_values(
            "Test GenAI Job", "EcoLogitsGenAIExternalAPIJob", external_api=api_id),
        parent_id=uj_step_id,
    )

    assert "EcoLogitsGenAIExternalAPIJob" in default_system_repository.get_system_data()

    delete_object(default_system_repository, job_id)

    sd = default_system_repository.get_system_data()
    assert "EcoLogitsGenAIExternalAPIJob" not in sd

    delete_object(default_system_repository, api_id)

    sd = default_system_repository.get_system_data()
    assert api_id not in sd.get("EcoLogitsGenAIExternalAPI", {})
    assert "EcoLogitsGenAIExternalAPIServer" not in sd


@titled("bug-fixes-2026-10#services-have-cards: deleting a service removes it from the saved model and leaves its server without it")
def test_delete_service_leaves_its_server(minimal_repository):
    existing_server_id = next(iter(minimal_repository.get_system_data()["Server"]))
    service_id = create_object(
        minimal_repository,
        create_post_data_from_class_default_values("Test VideoStreaming", "VideoStreaming",
                                                   efootprint_id_of_parent_to_link_to=existing_server_id),
    )
    assert service_id in minimal_repository.get_system_data()["VideoStreaming"]

    delete_object(minimal_repository, service_id)

    sd = minimal_repository.get_system_data()
    assert service_id not in sd.get("VideoStreaming", {})
    assert existing_server_id in sd["Server"]
    installed_services = ModelWeb(minimal_repository).get_web_object_from_efootprint_id(
        existing_server_id).installed_services
    assert service_id not in [service.efootprint_id for service in installed_services]


def test_delete_edge_computer_cascades_to_components(default_system_repository):
    """Deleting an EdgeComputer also removes its CPU component, RAM component, and storage."""
    edge_computer_id = create_object(
        default_system_repository,
        create_post_data_from_class_default_values(
            "Test Edge Computer", "EdgeComputer",
            EdgeStorage_form_data=create_post_data_from_class_default_values("Test Edge Storage", "EdgeStorage"),
        ),
    )

    sd = default_system_repository.get_system_data()
    assert edge_computer_id in sd["EdgeComputer"]
    assert "EdgeComputerCPUComponent" in sd
    assert "EdgeComputerRAMComponent" in sd
    assert "EdgeStorage" in sd

    delete_object(default_system_repository, edge_computer_id)

    sd = default_system_repository.get_system_data()
    assert "EdgeComputer" not in sd
    assert "EdgeComputerCPUComponent" not in sd
    assert "EdgeComputerRAMComponent" not in sd
    assert "EdgeStorage" not in sd


def test_delete_edge_appliance_cascades_to_component(default_system_repository):
    """Deleting an EdgeAppliance also removes its appliance component."""
    edge_appliance_id = create_object(
        default_system_repository,
        create_post_data_from_class_default_values("Test Edge Appliance", "EdgeAppliance"),
    )

    sd = default_system_repository.get_system_data()
    assert edge_appliance_id in sd["EdgeAppliance"]
    assert "EdgeApplianceComponent" in sd

    delete_object(default_system_repository, edge_appliance_id)

    sd = default_system_repository.get_system_data()
    assert "EdgeAppliance" not in sd
    assert "EdgeApplianceComponent" not in sd


def test_create_2_external_api_jobs_then_delete_one(default_system_repository_with_journey):
    """Creating two jobs linked to the same external API then deleting one should not raise any error.
    This tests a weird bug solved by efootprint 16.0.4."""
    default_system_repository = default_system_repository_with_journey
    uj_step_id = ModelWeb(default_system_repository).usage_journey_steps[0].efootprint_id

    api_id = create_object(
        default_system_repository,
        create_post_data_from_class_default_values(
            "Test GenAI API", "EcoLogitsGenAIExternalAPI",
            provider=EcoLogitsGenAIExternalAPI.default_values["provider"].value,
            model_name=EcoLogitsGenAIExternalAPI.default_values["model_name"].value),
    )
    job1_id = create_object(
        default_system_repository,
        create_post_data_from_class_default_values(
            "Test GenAI Job 1", "EcoLogitsGenAIExternalAPIJob", external_api=api_id),
        parent_id=uj_step_id,
    )
    job2_id = create_object(
        default_system_repository,
        create_post_data_from_class_default_values(
            "Test GenAI Job 2", "EcoLogitsGenAIExternalAPIJob", external_api=api_id),
        parent_id=uj_step_id,
    )

    delete_object(default_system_repository, job1_id)

    sd = default_system_repository.get_system_data()
    assert set(sd["EcoLogitsGenAIExternalAPIJob"]) == {job2_id}
    assert "EcoLogitsGenAIExternalAPIServer" in sd
    assert api_id in sd["EcoLogitsGenAIExternalAPI"]
