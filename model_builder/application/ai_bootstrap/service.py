"""Build a library graph without persistence or presentation concerns."""
import logging
import re
from dataclasses import dataclass, replace
from pathlib import Path
from typing import Callable

from efootprint.core.hardware.hardware_base import InsufficientCapacityError
from efootprint.core.system import System

from model_builder.narrate import built, narrate

from .catalogs import Resolution
from .dsl import ModelSpec, WebEdgeSpec, build_system, parse_json, validate_tolerating_extras


logger = logging.getLogger(__name__)


@dataclass
class Completion:
    text: str
    input_tokens: int | None = None
    output_tokens: int | None = None
    cached_input_tokens: int | None = None
    latency_s: float = 0.0
    stop_reason: str | None = None
    call_count: int = 1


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

RETRY_PROMPT = """{user_prompt}

---
Your previous answer was:
{previous_output}

It failed with this error:
{error}

Return the corrected complete JSON object."""
ANSWER_ERRORS = (ValueError, TypeError, KeyError, ArithmeticError, AssertionError, InsufficientCapacityError)


def clean_answer_error(message: str) -> str:
    return re.sub(r"\n\s+For further information visit \S+", "", message)[:2000]


class _AnswerError(Exception):
    def __init__(self, stage: str, original: Exception):
        super().__init__(stage)
        self.stage = stage
        self.original = original


def system_prompt(scope: str) -> str:
    prompt = Path(__file__).with_name(SCOPES[scope].prompt_file).read_text()
    built("bug-fixes-2026-11#prompt-no-zero-duration:shared-instruction")
    return prompt.rstrip() + "\n\nEstimate durations and lifespans or omit them. Never write zero for them.\n"


def build_answer(text: str, scope: str) -> GeneratedModel:
    built("bug-fixes-2026-11#ask-again-once:answer-stages")
    try:
        return _build_answer(text, scope)
    except _AnswerError as failure:
        raise failure.original from None


def _build_answer(text: str, scope: str) -> GeneratedModel:
    built("bug-fixes-2026-11#ask-again-once:mark-answer-errors")
    schema = SCOPES[scope].schema
    stage = "parse"
    try:
        data, _, error = parse_json(text)
        if data is None:
            raise ValueError(f"Invalid JSON answer: {error}" if error else "Invalid JSON answer")
        stage = "schema"
        spec, ignored, renames = validate_tolerating_extras(data, schema)
        built("bug-fixes-2026-11#noisy-key-repaired:show-repairs")
        field_repairs = [Resolution("answer field", path, field, "noise removed") for path, field in renames]
        narrate("The answer is read as JSON and **held to the schema of its scope** by `validate_tolerating_extras`: a "
                "noisy key with one matching field is renamed; remaining unknown fields are dropped. The summary lists "
                "both changes. Other schema errors refuse the answer.",
                lambda: {"scope": scope, "ignored_fields": ignored, "renamed_fields": len(renames)})
        stage = "build"
        system, resolutions = build_system(spec)
    except ANSWER_ERRORS as error:
        raise _AnswerError(stage, error) from error
    return GeneratedModel(system, field_repairs + resolutions, ignored)


def _sum_tokens(first: int | None, second: int | None) -> int | None:
    if first is None or second is None:
        return None
    return first + second


def generate(description: str, scope: str,
             complete: Callable[[str, str], Completion]) -> tuple[GeneratedModel, Completion]:
    built("bug-fixes-2026-11#ask-again-once:one-correction")
    prompt = system_prompt(scope)
    narrate("The first request carries the scope's `system_prompt` and the description to the provider.",
            lambda: {"scope": scope, "description_characters": len(description)})
    completion = complete(prompt, description)
    try:
        return _build_answer(completion.text, scope), completion
    except _AnswerError as failure:
        detail = f"{type(failure.original).__name__}: {failure.original}"
        correction = RETRY_PROMPT.format(
            user_prompt=description, previous_output=completion.text, error=clean_answer_error(detail))
        narrate("The provider is asked **once for a correction** with the same scope instructions, the description, "
                "the first answer and its error. A second answer failure ends generation.",
                lambda: {"stage": failure.stage})
        built("bug-fixes-2026-11#log-retry-kind:log-before-retry")
        logger.warning("AI answer correction requested after %s error (%s)", failure.stage,
                       type(failure.original).__name__)
    corrected = complete(prompt, correction)
    generated = build_answer(corrected.text, scope)
    built("bug-fixes-2026-11#count-both-calls:completion-totals")
    total = replace(
        corrected,
        input_tokens=_sum_tokens(completion.input_tokens, corrected.input_tokens),
        output_tokens=_sum_tokens(completion.output_tokens, corrected.output_tokens),
        cached_input_tokens=_sum_tokens(completion.cached_input_tokens, corrected.cached_input_tokens),
        latency_s=completion.latency_s + corrected.latency_s,
        call_count=2,
    )
    return generated, total
