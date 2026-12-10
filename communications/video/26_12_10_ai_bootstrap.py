"""LinkedIn feature video: starting a model from a plain description with AI (Beta).

The interface is served from this process, with the AI bootstrap enabled and the provider call replaced by the
real answer saved in `26_12_10_ai_bootstrap_answer.json`, returned after a 5 s wait. The screens are real and the
recording is reproducible; the summary's cost and impact are estimated from the saved token counts and latency.
"""

import json
import os
import threading
import time
from pathlib import Path

PORT = 8765
os.environ["EF_BASE_URL"] = f"http://127.0.0.1:{PORT}"
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "e_footprint_interface.settings")
os.environ["USE_BOAVIZTAPI_PACKAGE"] = "1"

ANSWER = Path(__file__).resolve().parent / "26_12_10_ai_bootstrap_answer.json"
NAME = "26_12_10_ai_bootstrap"
REPLAY_WAIT_S = 5


def serve():
    """Serve the interface in a background thread, the provider call replaced by the saved answer."""
    import django
    django.setup()
    from django.conf import settings
    from django.contrib.staticfiles.handlers import StaticFilesHandler
    from django.core.servers.basehttp import ThreadedWSGIServer, WSGIRequestHandler
    from django.core.wsgi import get_wsgi_application

    from model_builder.adapters.views import views_ai_bootstrap
    from model_builder.application.ai_bootstrap.service import Completion

    saved = json.loads(ANSWER.read_text())
    completion = Completion(**saved["completions"][-1])

    def replay(system_prompt, description):
        time.sleep(REPLAY_WAIT_S)
        return completion

    settings.AI_BOOTSTRAP_ENABLED = True
    settings.MISTRAL_API_KEY = settings.MISTRAL_API_KEY or "replayed-answer"
    views_ai_bootstrap.complete_mistral = replay
    server = ThreadedWSGIServer(("127.0.0.1", PORT), WSGIRequestHandler)
    server.set_app(StaticFilesHandler(get_wsgi_application()))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return saved["description"]


def demo(d) -> float:
    from tests.e2e.pages import ModelBuilderPage

    page = d.page
    started = time.monotonic()
    page.goto("/model_builder/")
    builder = ModelBuilderPage(page)
    builder.canvas.wait_for(state="visible")
    builder.dismiss_example_picker_if_present()
    page.wait_for_timeout(600)
    trim_start = time.monotonic() - started + 0.25
    d.pause(0.8)

    d.caption("New: start an e-footprint model from a plain description, with AI (Beta).", hold=1.2)
    d.click(page.locator("#modeling-actions-toggle"), settle=0.6)
    entry = page.locator('[data-ai-bootstrap-entry="toolbar"]')
    d.move_to(entry)
    d.pause(1.2)
    d.click(entry, settle=0.2)
    page.locator('[data-ai-bootstrap-panel="input"]').wait_for(state="visible")
    d.pause(1.2)

    d.caption("e-footprint is a modeling language. AI translates what you know into it.", hold=0.8)
    d.move_to(page.locator("label[for='ai-scope-web']"))
    d.pause(2.2)

    d.caption("Our example: e-footprint itself, described in a few plain sentences.", hold=0.6)
    field = page.locator("#ai-description")
    d.click(field, settle=0.3)
    field.fill(DESCRIPTION)
    d.pause(6.5)

    d.caption("About a tenth of a US cent per generation, typically under 1 g CO2-eq.", hold=0.6)
    note = page.locator("p.small[data-ai-scope='web']")
    d.smooth_scroll_to(note, settle=0.6)
    d.move_to(note)
    d.pause(2.4)
    with page.expect_response("**/generate-ai-bootstrap/", timeout=60000):
        d.click(page.locator("#btn-submit-form"), settle=0.1)
    summary = builder.ai_bootstrap_summary
    summary.wait_for(state="visible")
    d.pause(1.0)

    d.caption("This generation: under 0.1 US cent and 0.15 g CO2-eq.", hold=0.6)
    d.move_to(summary.locator("dd").nth(0))
    d.pause(1.6)
    d.move_to(summary.locator("dd").nth(1))
    d.pause(1.2)
    page.screenshot(path=str(OUTPUT / f"{NAME}_thumbnail.png"))
    d.pause(1.0)

    d.caption("Model names are matched to the EcoLogits catalog.", hold=0.4)
    fable = summary.locator("li", has_text="claude-fable-5-1")
    d.smooth_scroll_to(fable, settle=0.8)
    d.move_to(fable)
    d.pause(2.4)

    d.caption("Your job shifts from writing the model to checking the translation.", hold=0.4)
    checklist = summary.locator("ol")
    d.smooth_scroll_to(checklist, settle=0.8)
    d.move_to(checklist)
    d.pause(2.4)
    d.click(builder.side_panel.close_button, settle=0.8)

    d.caption("Each step has a time spent, and how many times it calls each job.", hold=0.4)
    step = builder.get_object_card("UsageJourneyStep", "Interactive modeling").locator
    d.click(step.locator(".chevron-btn").first, settle=0.8)
    d.click(step.locator("button[id^='button-']").first, settle=0.2)
    panel = builder.side_panel.panel
    panel.locator("text=Time spent by user").wait_for(state="visible")
    d.pause(0.8)
    d.move_to(panel.locator("input[id*='user_time_spent']:visible").first)
    d.pause(1.6)
    saves = panel.locator("tr", has_text="Save model").locator("input[type='number']")
    d.move_to(panel.locator("tr", has_text="App request").locator("input[type='number']"))
    d.pause(1.0)
    d.move_to(saves)
    d.pause(1.0)

    d.caption("Proofreading: 18 requests plus 20 saves is more than the 20 interactions described.", hold=3.2)
    d.caption("Not every interaction saves: 18 requests and 2 saves make 20.", hold=0.6)
    d.click(saves, settle=0.2)
    saves.fill("2")
    saves.dispatch_event("change")
    d.pause(1.0)
    d.click(builder.side_panel.submit_button, settle=0.2)
    builder.side_panel.form.wait_for(state="hidden")
    d.pause(1.0)
    d.move_to(step.locator("input[name='count']").nth(2))
    d.pause(1.4)

    d.caption("1,000 weekly users became 143 journeys a day, about 4,300 a month.", hold=0.4)
    d.click(builder.get_object_card("UsagePattern", "Builders weekly").locator.locator("button[id^='button-']").first,
            settle=0.2)
    initial = panel.locator("[id*='initial_volume']:visible").first
    initial.wait_for(state="visible")
    d.pause(1.6)
    d.smooth_scroll_to(initial, settle=0.8)
    d.move_to(initial)
    d.pause(1.4)
    d.move_to(panel.locator("text=1,000 users each build a model once a week. >> visible=true").first)
    d.pause(1.8)
    d.click(builder.side_panel.close_button, settle=0.6)

    d.caption("5M weekly Opus tokens: 200 calls of 25,000 tokens.", hold=0.4)
    dev_step = builder.get_object_card("UsageJourneyStep", "AI-assisted planning").locator
    d.smooth_scroll_to(dev_step, settle=0.8)
    d.click(dev_step.locator(".chevron-btn").first, settle=0.8)
    coding = builder.get_object_card("EcoLogitsGenAIExternalAPIJob", "AI coding call").locator
    d.smooth_scroll_to(coding, settle=0.8)
    d.move_to(dev_step.locator("input[name='count']").nth(2))
    d.pause(1.2)
    d.click(coding.locator("button[id^='button-']").first, settle=0.2)
    tokens = panel.locator("input[id*='output_token_count']:visible").first
    tokens.wait_for(state="visible")
    d.pause(0.6)
    d.move_to(tokens)
    d.pause(1.4)
    d.move_to(panel.locator("text=5M tokens per week split").first)
    d.pause(1.8)
    d.click(builder.side_panel.close_button, settle=0.6)

    d.caption("Results › Sources lists the inputs, with the AI's comments.", hold=0.4)
    d.click(page.locator("#btn-open-panel-result"), settle=0.2)
    page.locator("#lineChart").wait_for(state="visible")
    d.pause(1.4)
    sources = page.locator(".header-btn-result-sources-desktop")
    with page.expect_response(lambda response: "source-table" in response.url):
        d.click(sources, settle=0.2)
    table = page.locator("#source-block tbody tr")
    table.first.wait_for(state="visible")
    d.pause(1.2)
    for text in ("Initial storage need", "Sum of all data uploads and downloads by request",
                 "Output token count for claude-opus-5-5"):
        row = table.filter(has_text=text).last
        d.smooth_scroll_to(row, settle=1.2)
        d.move_to(row.locator("td").last.locator("xpath=preceding-sibling::td[1]"))
        d.pause(1.2)

    d.caption("AI translates, you proofread: a reviewable model for 0.15 g CO2-eq.", hold=3.4)
    d.caption("", hold=0.3)
    d.pause(0.6)
    return trim_start


if __name__ == "__main__":
    DESCRIPTION = serve()
    from communications.video.recorder import OUTPUT, run_video
    OUTPUT.mkdir(parents=True, exist_ok=True)
    print(run_video(NAME, demo))
