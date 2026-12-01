"""Reproductions of bug-fixes-2026-11 › unbuildable-answer-not-retried that only show at the view: the copy of the
description and summary panels, and the warning a retry leaves.

The provider is a local fake, as in `test_ai_bootstrap_unbuildable_answer_not_retried.py` of the application tests:
a first answer whose step lists a job it never declares (`evidence/undeclared-job.json`, reduced), then the same answer
without that job. Requests go through the real URLs and views, with pytest-django's in-memory test database.
"""
import json
import logging
import re
from unittest.mock import Mock

import pytest

from model_builder.adapters.views import views_ai_bootstrap as views
from model_builder.application.ai_bootstrap.service import Completion
from comprehension_harness.python.declare import titled

pytestmark = pytest.mark.django_db
START = "/model_builder/start-ai-bootstrap/"
GENERATE = "/model_builder/generate-ai-bootstrap/"
DESCRIPTION = "PROMPT_SENTINEL An e-commerce site: 300,000 monthly users browse the catalog."
SYSTEM_NAME = "MODEL_CONTENT_SENTINEL shop"


def answer(step_jobs):
    return json.dumps({
        "system_name": SYSTEM_NAME,
        "servers": [{"name": "Product database"}],
        "jobs": [{"name": "Catalog search db", "server": "Product database", "request_duration_s": 0.2}],
        "journeys": [{"name": "Browsing visit", "steps": [
            {"name": "Product page views", "user_time_spent_min": 4, "jobs": step_jobs}]}],
        "usage_patterns": [{"name": "Browsing FR smartphone", "journey": "Browsing visit", "device": "smartphone",
                            "network": "mobile", "country": "FRANCE", "volume": {"value": 1000000, "per": "month"}}],
    })


UNDECLARED_JOB = Completion(answer(["Catalog search db", "Product page db"]), 1441, 1592, latency_s=42.06,
                            stop_reason="stop")
SOUND = Completion(answer(["Catalog search db"]), 2475, 2083, latency_s=12.21, stop_reason="stop")


@pytest.fixture(autouse=True)
def configuration(settings, monkeypatch):
    settings.AI_BOOTSTRAP_ENABLED = True
    settings.MISTRAL_API_KEY = "dummy-server-key"
    settings.STORAGES = {**settings.STORAGES, "staticfiles": {
        "BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"}}
    monkeypatch.setenv("USE_BOAVIZTAPI_PACKAGE", "1")


@pytest.fixture
def provider(monkeypatch):
    fake = Mock()
    monkeypatch.setattr(views, "complete_mistral", fake)
    return fake


def text_of(html: str) -> str:
    return " ".join(re.sub(r"<[^>]+>", " ", html).split())


def scope_text(body: str, scope: str) -> str:
    """What the description panel shows for one scope: its guidance and its disclosure."""
    return text_of(" ".join(re.findall(rf'<p[^>]*data-ai-scope="{scope}"[^>]*>(.*?)</p>', body, re.DOTALL)))


def summary_text(body: str) -> str:
    return text_of(body.split('data-ai-bootstrap-panel="summary"')[1]) if 'data-ai-bootstrap-panel="summary"' in body \
        else ""


ASKED_AGAIN = "The first answer could not be built and was asked again; these estimates count both calls."


@titled("bug-fixes-2026-11#disclose-retry: the description panel discloses a retry's cost and the wait; the "
        "summary says when both calls are counted")
def test_the_panels_disclose_a_retry(client, provider):
    panel = client.post(START).content.decode()
    web, web_edge = scope_text(panel, "web"), scope_text(panel, "web_edge")
    provider.side_effect = [UNDECLARED_JOB, SOUND]
    retried = summary_text(client.post(GENERATE, {"description": DESCRIPTION, "scope": "web"}).content.decode())
    client.post(START)
    provider.side_effect = [SOUND]
    first_try = summary_text(client.post(GENERATE, {"description": DESCRIPTION, "scope": "web"}).content.decode())
    price = ("Indicative cost: ~{} US cent (USD {}), up to ~{} US cent (USD {}) when the first answer cannot "
             "be built and is asked again.")
    seen = {
        "Web only: the retry's ceiling": price.format("0.12", "0.0012", "0.3", "0.003") in web,
        "Web + edge: the retry's ceiling": price.format("0.15", "0.0015", "0.4", "0.004") in web_edge,
        "both scopes qualify the generation's estimates": all(
            "The summary shows any available estimates for this generation." in text and "call-specific" not in text
            for text in (web, web_edge)),
        "the wait is approximate and covers the AI requests": (
            "If the answer needs a correction, the AI requests can take around a minute and a half. "
            "Preparing the modeling takes additional time." in text_of(panel)),
        "a retried summary says both calls are counted": ASKED_AGAIN in retried,
        "a first-try summary does not": bool(first_try) and ASKED_AGAIN not in first_try,
    }

    assert seen == {
        "Web only: the retry's ceiling": True,
        "Web + edge: the retry's ceiling": True,
        "both scopes qualify the generation's estimates": True,
        "the wait is approximate and covers the AI requests": True,
        "a retried summary says both calls are counted": True,
        "a first-try summary does not": True,
    }


@titled("bug-fixes-2026-11#log-retry-kind: a rescued generation logs one warning naming the stage and exception "
        "class, nothing of the answer")
def test_a_retry_is_logged_by_kind_only(client, provider, caplog):
    client.post(START)
    provider.side_effect = [UNDECLARED_JOB, SOUND]
    caplog.set_level(logging.DEBUG)

    body = client.post(GENERATE, {"description": DESCRIPTION, "scope": "web"}).content.decode()
    retry_warnings = [record.getMessage() for record in caplog.records
                      if record.levelno >= logging.WARNING and "ValueError" in record.getMessage()]
    seen = {
        "rescued": 'data-ai-bootstrap-panel="summary"' in body,
        "warnings naming the exception class": len(retry_warnings),
        "the warning names the build stage": any("build" in message for message in retry_warnings),
        "content in the logs": [value for value in ("PROMPT_SENTINEL", "MODEL_CONTENT_SENTINEL", "Product page db",
                                                    "Unknown job") if value in caplog.text],
    }

    assert seen == {
        "rescued": True,
        "warnings naming the exception class": 1,
        "the warning names the build stage": True,
        "content in the logs": [],
    }
