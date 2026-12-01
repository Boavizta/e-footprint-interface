import json
from pathlib import Path

from pydantic import ValidationError

from efootprint.builders.hardware.edge.edge_computer import EdgeComputer
from efootprint.constants.units import u
from efootprint.core.usage.job import Job

from comprehension_harness.python.declare import titled
from model_builder.application.ai_bootstrap.dsl import ModelSpec, validate_tolerating_extras
from model_builder.application.ai_bootstrap.service import build_answer

CASES = Path(__file__).parents[3] / "ai_sandbox/cases"
RECIPE_APP = json.loads((CASES / "_handwritten_01_recipe_app.json").read_text())  # web
SMART_BUILDING = json.loads((CASES / "_handwritten_03_smart_building.json").read_text())  # web + edge


def _answer(base: dict, change) -> str:
    """A copy of a handwritten answer with `change` applied to it, as the noise of 2026-11-30 changed recorded ones."""
    answer = json.loads(json.dumps(base))
    change(answer)
    return json.dumps(answer)


def _rename(section: str, index: int, key: str, noisy: str, path: tuple = ()):
    def change(answer):
        node = answer[section][index]
        for step in path:
            node = node[step]
        node[noisy] = node.pop(key)
    return change


def _add(section: str, index: int, **fields):
    def change(answer):
        answer[section][index].update(fields)
    return change


def _comment(section: str, index: int, key: str, text):
    def change(answer):
        answer[section][index].setdefault("comments", {})[key] = text
    return change


def _drop(section: str, index: int, key: str):
    def change(answer):
        del answer[section][index][key]
    return change


def _both(*changes):
    def change(answer):
        for one in changes:
            one(answer)
    return change


def _named(system, name):
    return next(obj for obj in system.all_linked_objects if obj.name == name)


def _outcome(text: str, scope: str, read, show_ignored: bool = False, renamed: tuple = None) -> str:
    """'built: <what `read` reads in the system>', or 'refused: <the error, compact>'. With `renamed` (the key written,
    the field read), whether the summary change names the recorded mapping."""
    try:
        generated = build_answer(text, scope)
    except ValidationError as error:
        return "refused: " + "; ".join(f"{'.'.join(map(str, e['loc']))} {e['type']}" for e in error.errors()
                                       if e["type"] != "extra_forbidden")
    except ValueError as error:
        return f"refused: {error}"
    seen = f"built: {read(generated.system)}"
    if renamed:
        key, field = renamed
        listed = any(r.how == "noise removed" and r.requested.rsplit(".", 1)[-1] == key and r.resolved == field
                     and r.requested not in generated.ignored_fields for r in generated.resolutions)
        seen += f" | listed as a change: {listed}"
    return f"{seen} | ignored {generated.ignored_fields}" if show_ignored else seen


def _duration(system, job):
    return f"{job} {_named(system, job).request_duration.value.to(u.s).magnitude:g} s"


DEFAULT_DURATION = f"{Job.default_values['request_duration'].value.to(u.s).magnitude:g} s"
DEFAULT_RAM = f"{EdgeComputer.default_values['ram'].value.to(u.GB_ram).magnitude:g} GB"


@titled("bug-fixes-2026-11#noisy-key-repaired: a key with a spaced or non-ASCII run of noise is read as its "
        "field, and listed as a change")
def test_a_key_with_a_run_of_noise_is_read_as_its_field():
    repaired = {  # case -> (answer, scope, what to read, (the key written, the field read))
        "server Princeton (refuses)": (
            _answer(RECIPE_APP, _rename("jobs", 1, "server", "server Princeton")), "web",
            lambda s: f"Recipe query on {_named(s, 'Recipe query').server.name}", ("server Princeton", "server")),
        "request objects_duration_s (lost)": (
            _answer(RECIPE_APP, _rename("jobs", 1, "request_duration_s", "request objects_duration_s")), "web",
            lambda s: _duration(s, "Recipe query"), ("request objects_duration_s", "request_duration_s")),
        "cpu都没_cores (lost)": (
            _answer(RECIPE_APP, _add("jobs", 0, **{"cpu都没_cores": 0.5})), "web",
            lambda s: f"Recipe list {_named(s, 'Recipe list').compute_needed.value.to(u.cpu_core).magnitude:g} cores",
            ("cpu都没_cores", "cpu_cores")),
        "device Princeton, web + edge (refuses)": (
            _answer(SMART_BUILDING, _rename("edge_functions", 0, "device", "device Princeton")), "web_edge",
            lambda s: "Aggregate and upload telemetry on " + _named(
                s, "Aggregate and upload telemetry").recurrent_edge_device_needs[0].edge_device.name,
            ("device Princeton", "device")),
    }
    kept_apart = {  # plain letters, a unit, a qualifier or a field already set: as today
        "momentsper, plain letters": (
            _answer(RECIPE_APP, _rename("usage_patterns", 0, "per", "momentsper", ("volume",))), "web",
            lambda s: "Browsing {initial_volume} a {initial_volume_timespan}".format(
                **_named(s, "Browsing").hourly_occurrences.form_inputs)),
        "request_duration_ms": (
            _answer(RECIPE_APP, _both(_drop("jobs", 1, "request_duration_s"), _add("jobs", 1, request_duration_ms=300))),
            "web", lambda s: _duration(s, "Recipe query")),
        "request_duration_minutes": (
            _answer(RECIPE_APP, _both(_drop("jobs", 1, "request_duration_s"),
                                      _add("jobs", 1, request_duration_minutes=2))),
            "web", lambda s: _duration(s, "Recipe query")),
        "country in, country set": (
            _answer(RECIPE_APP, _add("usage_patterns", 0, **{"country in": "POLAND"})), "web",
            lambda s: f"Browsing in {_named(s, 'Browsing').country.name}"),
        "ram_gb_avg, web + edge": (
            _answer(SMART_BUILDING, _both(_drop("edge_devices", 0, "ram_gb"), _add("edge_devices", 0, ram_gb_avg=0.3))),
            "web_edge", lambda s: f"Gateway {_named(s, 'Gateway').ram.value.to(u.GB_ram).magnitude:g} GB"),
    }

    seen = {"a key with noise": {case: _outcome(text, scope, read, renamed=renamed)
                                 for case, (text, scope, read, renamed) in repaired.items()},
            "a unit, a qualifier, a set field": {case: _outcome(*args, show_ignored=True)
                                                 for case, args in kept_apart.items()}}

    assert seen == {
        "a key with noise": {
            "server Princeton (refuses)": "built: Recipe query on Postgres database | listed as a change: True",
            "request objects_duration_s (lost)": "built: Recipe query 0.05 s | listed as a change: True",
            "cpu都没_cores (lost)": "built: Recipe list 0.5 cores | listed as a change: True",
            "device Princeton, web + edge (refuses)":
                "built: Aggregate and upload telemetry on Gateway | listed as a change: True"},
        "a unit, a qualifier, a set field": {
            "momentsper, plain letters": "refused: usage_patterns.0.volume.per missing",
            "request_duration_ms": f"built: Recipe query {DEFAULT_DURATION} | ignored ['jobs.1.request_duration_ms']",
            "request_duration_minutes":
                f"built: Recipe query {DEFAULT_DURATION} | ignored ['jobs.1.request_duration_minutes']",
            "country in, country set": "built: Browsing in France | ignored ['usage_patterns.0.country in']",
            "ram_gb_avg, web + edge": f"built: Gateway {DEFAULT_RAM} | ignored ['edge_devices.0.ram_gb_avg']"}}


@titled("bug-fixes-2026-11#null-comment-dropped: a comment the model wrote as null is dropped, and the answer is "
        "built")
def test_a_null_comment_is_dropped():
    cases = {  # case -> (answer, scope, what to read)
        "volume### beside the volume comment": (
            _answer(RECIPE_APP, _comment("usage_patterns", 0, "volume###", None)), "web",
            lambda s: f"Browsing volume comment {_named(s, 'Browsing').hourly_occurrences.comment!r}"),
        "a known field's comment": (
            _answer(RECIPE_APP, _comment("servers", 0, "cores", None)), "web",
            lambda s: f"API server, comments {_named(s, 'API server').instance_type.comment!r}"),
        "an edge device group's count, web + edge": (
            _answer(SMART_BUILDING, _comment("edge_device_groups", 0, "Gateway", None)), "web_edge",
            lambda s: f"Equipped building, {len(_named(s, 'Equipped building').edge_device_counts)} device kinds"),
    }

    seen = {case: _outcome(*args) for case, args in cases.items()}

    assert seen == {
        "volume### beside the volume comment":
            "built: Browsing volume comment '200,000 monthly users opening the app 3 times a week.'",
        "a known field's comment": "built: API server, comments None",
        "an edge device group's count, web + edge": "built: Equipped building, 2 device kinds"}


@titled("bug-fixes-2026-11#noisy-key-repaired: a numeric field followed by a unit suffix stays ignored")
def test_a_numeric_field_followed_by_a_unit_suffix_stays_ignored():
    answer = {
        "system_name": "Recipe app",
        "servers": [{"name": "Recipe API"}],
        "jobs": [{"name": "Recipe query", "server": "Recipe API", "request_duration_s ms": 300}],
    }

    spec, ignored, renames = validate_tolerating_extras(answer, ModelSpec)

    assert (spec.jobs[0].request_duration_s, ignored, renames) == (None, ["jobs.0.request_duration_s ms"], [])
