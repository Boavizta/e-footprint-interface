import json
from pathlib import Path

from efootprint.core.usage.job import GPUJob, Job

from comprehension_harness.python.declare import reproduces
from model_builder.application.ai_bootstrap.service import build_answer

RECIPE_APP = (Path(__file__).parents[3] / "ai_sandbox/cases/_handwritten_01_recipe_app.json").read_text()


def _with_zero_duration(job_name: str, on_gpu: bool) -> str:
    """The recipe app with one job's request_duration_s set to 0, as a refused answer of 2026-11-30 set it; the GPU
    case first puts that job on a GPU server of its own."""
    answer = json.loads(RECIPE_APP)
    job = next(j for j in answer["jobs"] if j["name"] == job_name)
    if on_gpu:
        answer["servers"].append({"name": "GPU box", "kind": "gpu", "gpus": 4})
        job["server"] = "GPU box"
    job["request_duration_s"] = 0
    return json.dumps(answer)


@reproduces("bug-fixes-2026-11#zero-duration-is-unset: a zero job duration is built as unset, the library "
            "default applying, and the change is listed")
def test_a_zero_request_duration_is_built_as_unset_and_listed():
    cases = {"Recipe list on a cpu server": ("Recipe list", False, Job),
             "Recipe query on a gpu server": ("Recipe query", True, GPUJob)}

    built, durations, listed = {}, {}, {}
    for case, (job_name, on_gpu, job_class) in cases.items():
        try:
            generated = build_answer(_with_zero_duration(job_name, on_gpu), "web")
        except Exception as error:
            built[case] = f"refused: {type(error).__name__}: {error}"
            continue
        built[case] = "built"
        job = next(j for j in generated.system.all_linked_objects if j.name == job_name)
        durations[case] = (f"{type(job).__name__} {job.request_duration.value:~P}, default "
                           f"{job_class.default_values['request_duration'].value:~P}")
        listed[case] = [(r.kind, r.requested, r.resolved, r.how) for r in generated.resolutions
                        if job_name in r.requested and r.how != "exact"]
    seen = {"what the builder does": built, "the duration built": durations,
            "the change is listed": listed}

    assert seen == {
        "what the builder does": {case: "built" for case in cases},
        "the duration built": {"Recipe list on a cpu server": "Job 1.0 s, default 1.0 s",
                               "Recipe query on a gpu server": "GPUJob 1.0 s, default 1.0 s"},
        "the change is listed": {case: [("request duration", f"{job_name}: 0 s", "library default",
                                         "zero duration omitted")]
                                 for case, (job_name, _, _) in cases.items()}}
