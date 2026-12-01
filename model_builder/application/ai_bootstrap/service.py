"""Build a library graph without persistence or presentation concerns."""
from dataclasses import dataclass
from pathlib import Path
from typing import Callable

from efootprint.core.system import System

from model_builder.narrate import built, narrate, planned

from .catalogs import Resolution
from .dsl import ModelSpec, WebEdgeSpec, build_system, parse_json, validate_tolerating_extras


# @planned bug-fixes-2026-11#count-both-calls Give Completion a call count that defaults to one.

@dataclass
class Completion:
    text: str
    input_tokens: int | None = None
    output_tokens: int | None = None
    cached_input_tokens: int | None = None
    latency_s: float = 0.0
    stop_reason: str | None = None


@dataclass
class GeneratedModel:
    system: System
    resolutions: list[Resolution]
    ignored_fields: list[str]


@dataclass(frozen=True)
class Scope:
    prompt_file: str
    schema: type[ModelSpec]


# Each scope pairs its instructions with the schema its answer is held to; everything after the answer is shared.
SCOPES = {"web": Scope("system_prompt.md", ModelSpec), "web_edge": Scope("system_prompt_web_edge.md", WebEdgeSpec)}


def system_prompt(scope: str) -> str:
    prompt = Path(__file__).with_name(SCOPES[scope].prompt_file).read_text()
    built("bug-fixes-2026-11#prompt-no-zero-duration:shared-instruction")
    return prompt.rstrip() + "\n\nEstimate durations and lifespans or omit them. Never write zero for them.\n"


def build_answer(text: str, scope: str) -> GeneratedModel:
    planned("bug-fixes-2026-11#ask-again-once:answer-stages", "Use `_build_answer` and propagate its original exception to callers.")
    data, _, error = parse_json(text)
    if data is None:
        raise ValueError("Invalid JSON answer")
    spec, ignored, renames = validate_tolerating_extras(data, SCOPES[scope].schema)
    built("bug-fixes-2026-11#noisy-key-repaired:show-repairs")
    field_repairs = [Resolution("answer field", path, field, "noise removed") for path, field in renames]
    narrate("The answer is read as JSON and **held to the schema of its scope** by `validate_tolerating_extras`: a "
            "noisy key with one matching field is renamed; remaining unknown fields are dropped. The summary lists "
            "both changes. Other schema errors refuse the answer.",
            lambda: {"scope": scope, "ignored_fields": ignored, "renamed_fields": len(renames)})
    system, resolutions = build_system(spec)
    return GeneratedModel(system, field_repairs + resolutions, ignored)


# @planned bug-fixes-2026-11#ask-again-once Move RETRY_PROMPT and shared error cleaning here from ai_sandbox/run.py, leaving sandbox stage selection and export policy there.

def _build_answer(text: str, scope: str) -> GeneratedModel:
    planned("bug-fixes-2026-11#ask-again-once:mark-answer-errors", "Run the shared parse, schema and build stages, retaining parser detail and wrapping only retryable errors with their stage.")
    raise NotImplementedError("planned: bug-fixes-2026-11#ask-again-once")


def generate(description: str, scope: str,
             complete: Callable[[str, str], Completion]) -> tuple[GeneratedModel, Completion]:
    planned("bug-fixes-2026-11#ask-again-once:one-correction", "Look up the scope prompt once, narrow the retry to `_build_answer` failures, and narrate the single correction request.")
    narrate("**One request** carries the scope's `system_prompt` and the description to the provider.",
            lambda: {"scope": scope, "description_characters": len(description)})
    completion = complete(system_prompt(scope), description)
    planned.evidence("bug-fixes-2026-11#ask-again-once", "The answer is handed directly to the builder after one provider call.", lambda: {"provider calls so far": 1})
    planned("bug-fixes-2026-11#log-retry-kind:log-before-retry", "Log the stage and original exception class once immediately before asking again.")
    planned("bug-fixes-2026-11#count-both-calls:completion-totals", "Return the successful answer with both calls’ token totals, summed provider latency and a count of two when retried.")
    planned.evidence("bug-fixes-2026-11#count-both-calls", "Only the first completion is available before construction fails.", lambda: {"input tokens": completion.input_tokens, "output tokens": completion.output_tokens, "provider latency seconds": completion.latency_s})
    return build_answer(completion.text, scope), completion
