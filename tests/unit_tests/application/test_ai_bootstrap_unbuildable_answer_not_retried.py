"""Reproductions of bug-fixes-2026-11 › unbuildable-answer-not-retried, at the application boundary (`generate`).

The provider is a local fake that answers the way the production model did on 2026-11-30
(`specs/features/bug-fixes-2026-11/diagnostics/evidence/undeclared-job.json`): a step lists a job the answer never
declares. Its smallest form is below; the second answer is the same one with that job left out, as the model's own
comment on the step says it meant ("Product page db merged with catalog search db").
"""
import json
from dataclasses import fields, is_dataclass
from unittest.mock import Mock

import pytest

from model_builder.application.ai_bootstrap.metrics import estimate_call
from model_builder.application.ai_bootstrap.service import Completion, generate
from comprehension_harness.python.declare import reproduces

DESCRIPTION = "An e-commerce site: 300,000 monthly users browse the catalog, then a nightly batch updates the stock."


def answer(step_jobs):
    return json.dumps({
        "system_name": "E-commerce catalog and checkout",
        "servers": [{"name": "Product database"}],
        "jobs": [{"name": "Catalog search db", "server": "Product database", "request_duration_s": 0.2}],
        "journeys": [{"name": "Browsing visit", "steps": [
            {"name": "Product page views", "user_time_spent_min": 4, "jobs": step_jobs}]}],
        "usage_patterns": [{"name": "Browsing FR smartphone", "journey": "Browsing visit", "device": "smartphone",
                            "network": "mobile", "country": "FRANCE", "volume": {"value": 1000000, "per": "month"}}],
    })


UNDECLARED_JOB = answer(["Catalog search db", "Product page db"])
SOUND = answer(["Catalog search db"])
# Token counts and latencies of the production model's first and retried calls, as the sandbox recorded them
# (ai_sandbox/runs/20261123-114118/07_support_assistant_named_models__zai-glm-5-3-flash__r1.json).
FIRST = Completion(UNDECLARED_JOB, input_tokens=1441, output_tokens=1592, latency_s=42.06, stop_reason="stop")
SECOND = Completion(SOUND, input_tokens=2475, output_tokens=2083, latency_s=12.21, stop_reason="stop")


@pytest.fixture(autouse=True)
def offline_boavizta(monkeypatch):
    monkeypatch.setenv("USE_BOAVIZTAPI_PACKAGE", "1")


def texts(value):
    """Every string a request carries, whatever shape the provider port gives it (arguments, messages, a dataclass)."""
    if isinstance(value, str):
        yield value
    elif isinstance(value, dict):
        for item in value.values():
            yield from texts(item)
    elif isinstance(value, (list, tuple)):
        for item in value:
            yield from texts(item)
    elif is_dataclass(value):
        for field in fields(value):
            yield from texts(getattr(value, field.name))


def run(complete):
    try:
        generated, completion = generate(DESCRIPTION, "web", complete)
    except Exception as error:  # noqa: BLE001 - the refusal is what is observed today
        return None, None, f"{type(error).__name__}: {error}"
    return generated, completion, None


@reproduces("bug-fixes-2026-11#ask-again-once: an unbuildable answer is asked again once with its error, and the "
            "second answer is built")
def test_an_unbuildable_answer_is_asked_again_with_its_error():
    complete = Mock(side_effect=[FIRST, SECOND])

    generated, _, refusal = run(complete)
    second_request = " ".join(texts(complete.call_args_list[1])) if complete.call_count > 1 else ""
    seen = {
        "refusal": refusal,
        "provider calls": complete.call_count,
        "modeling's jobs": [job.name for job in generated.system.jobs] if generated else None,
        "second request carries the first answer": UNDECLARED_JOB in second_request,
        "second request carries its error": "Unknown job 'Product page db'" in second_request,
    }

    assert seen == {
        "refusal": None,
        "provider calls": 2,
        "modeling's jobs": ["Catalog search db"],
        "second request carries the first answer": True,
        "second request carries its error": True,
    }


@reproduces("bug-fixes-2026-11#count-both-calls: a generation asked again counts both calls' tokens, latency and "
            "cost")
def test_a_retried_generation_counts_both_calls():
    complete = Mock(side_effect=[FIRST, SECOND])

    _, completion, refusal = run(complete)
    metrics = estimate_call(completion) if completion else {}
    seen = {
        "refusal": refusal,
        "input tokens": completion and completion.input_tokens,
        "output tokens": completion and completion.output_tokens,
        "latency s": completion and round(completion.latency_s, 2),
        "cost is both calls'": metrics.get("cost_usd") == pytest.approx(
            estimate_call(FIRST)["cost_usd"] + estimate_call(SECOND)["cost_usd"]) if metrics else False,
    }

    assert seen == {
        "refusal": None,
        "input tokens": 1441 + 2475,
        "output tokens": 1592 + 2083,
        "latency s": round(42.06 + 12.21, 2),
        "cost is both calls'": True,
    }
