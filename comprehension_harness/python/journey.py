"""A design journey declared in the browser test that walks it (``comprehension_harness/stack.md`` § 4).

    @journey("Start a modeling with AI", who="…", wants="…", now="2026-01-15T10:00:00Z")
    class TestStartAModelingWithAI:
        def test_describes_a_system(self, page):        # the first case is the reference run
            …
            screen(page, "description-panel", why="…")

``journey`` is a pytest marker on a test class. Around each of its cases this plugin installs the page's
recorder (``journey_page.js``) and, after it, writes one JSON under ``<docs>/design/journeys-generated/
<journey>/cases/``: the ordered screens and, before each, what led to it: the user's actions, the ``event``
calls they fired and the ``narrate`` steps the app crossed. ``comprehension_harness/journey-render.ts`` draws
the page from those files.

The app's ``narrate`` and ``event`` calls run in the server, so a journey runs against a server of the test
process (pytest-django's ``live_server``): this plugin stands in front of the run's collector and keeps the
calls a request crosses. Which action a call answers is said by the request itself: the page numbers its
actions in a cookie, ``jt_action``, and every request carries the number of the action before it. When a
request starts is the web framework's to say, so the project says it: from the framework's own hook it calls
``request_answers(<the request's Cookie header>)``, in the thread that answers the request.

A journey's folder is rewritten from nothing by the process that runs its cases, so the cases of a journey run
in one process: under pytest-xdist with several workers they are skipped, naming the journeys' command.

``screen(page, id, why=…)`` marks a screen at the moment it is reached. The id is the literal:
``<journey>#<id>`` is the screen's address. It captures the DOM as HTML (``captures/<case>/<nn>-<id>.html``,
the stylesheet shared under ``css/``), lists the screen's controls with the role and name the accessibility
tree gives each, and closes the segment of actions and calls that led here. Reaching an id a second time in
one case is a return: the capture is compared with the first and only kept when it differs.

``screen(…, planned={"feature": …, "mockup": …, "what": …})`` says a feature changes the screen: the mockup is
an edited copy of today's capture, as a path from the root, and the feature's spec page draws the two side by
side.

``@planned_case("<feature>", "<screen id>", "<title>")`` on a test of the class with an empty body declares a
case a feature will add at a screen: one criterion of its spec, as a title. A run skips it; the feature's spec
page lists it under the screen, and the plan counts it as a case to write. Written, it keeps its title with
``@titled("<title>")`` (``declare.py``).

``@planned_screen("<feature>", "<screen id>", from_screen=…, by=…, what=…, mockup=…)`` on the class, under its
``@journey``, declares a screen a feature will add: no case reaches it yet, so there is no capture to hold its
mockup against. It is drawn after the screen it is reached from, a captured one or another planned one, with
what the user does there (``by``, as the rest of "The user …").

``seeded(page)`` ends the fixture part of a case: what was recorded so far, or is crossed by a request that started
before it, is not part of the journey. Wait for what the seed shows first.

``@narrative("<title>")`` (``declare.py``) on the journey's class, or on a class inside it, says that its cases tell a
narrative of the code too: the class's docstring is its summary, and its first case the reference one, or the one under
``@canonical``. The run's collector writes each case's story as it writes any test's, from ``seeded`` on, so the same
pages, checks and map read it. It names no ``rides_on``: a step another test's narrative tells is told there, which the
run shows. A cause no code of the app says, the case says: ``event("The user …")``, called in the case itself. Opening
the page is one, where the app has steps to tell of it: a case says it before its ``goto``, or opens on its seed.

``pause_clock(page)`` stops the page's timers; from there ``elapse(page, ms, why)`` is the only way its time
passes, and it is a cause of the journey.

A journey's page fixture is the project's: it opens its context with ``CONTEXT``, what a capture must not
vary with, and with the viewport the project draws its journeys at. The run writes down the viewport its
page has.
"""
import hashlib
import json
import os
import re
import shutil
import sys
import threading
import time
from pathlib import Path
from urllib.parse import urlsplit

import pytest

from comprehension_harness.python.collector import CONFIG_FILE, title_of
from comprehension_harness.python.declare import has_empty_body
from comprehension_harness.python.titles import slug

PAGE_SCRIPT = Path(__file__).with_name("journey_page.js")
# What a capture must not vary with, whatever the project. Its viewport is the project's to say, and the page's
# clock is pinned per journey, at its `now`.
CONTEXT = {"timezone_id": "UTC", "locale": "en-US", "color_scheme": "light", "reduced_motion": "reduce"}
# A frame of the page's faked clock, in its milliseconds.
FRAME_MS = 16
ADDRESS = re.compile(r"^[a-z][a-z0-9-]*$")
ACTION_COOKIE = re.compile(r"(?:^|; )jt_action=(\d+)")
STATE_ATTRS = re.compile(r' data-capture-(?:focus|scroll="[^"]*")')
SCROLL_ATTR = re.compile(r' data-capture-scroll="([^"]*)"')
ARIA_ENTRY = re.compile(r'^([a-z]+)(?: "((?:[^"\\]|\\.)*)")?')
STATUS = pytest.StashKey[str]()

# The request a server thread is answering: the number of the action before it, 0 before any, and when it started.
_request = threading.local()
_runs: dict = {}


def journey(name: str, *, who: str, wants: str, now: str):
    """Declares a journey on a test class: who walks it, what they want from it, and the instant (ISO) every
    case runs at. The cases are the class's tests, the first one the reference run."""
    return pytest.mark.journey(name, who=who, wants=wants, now=now)


def planned_case(feature: str, screen_id: str, title: str):
    """Declares, on a test of a journey with an empty body, a case ``feature`` will add at the screen
    ``screen_id``."""
    if not all(isinstance(name, str) and ADDRESS.match(name) for name in (feature, screen_id)):
        raise ValueError(f"@planned_case({feature!r}, {screen_id!r}, …) takes a feature folder's name, then a screen id")
    if not isinstance(title, str) or not title.strip():
        raise TypeError(f"@planned_case(…) takes the case's title, a string, not {title!r}")
    line = sys._getframe(1).f_lineno

    def declare(function):
        code = function.__code__
        if not has_empty_body(function):
            raise TypeError(f"{code.co_filename}:{code.co_firstlineno} — @planned_case stands on a test with an "
                            f"empty body; a written case carries its title with @titled(…)")
        case = pytest.mark.planned_case(feature, screen_id, title, line=line)
        return pytest.mark.skip(reason=f"planned: {feature} · {screen_id}: {title}")(case(function))

    return declare


def planned_screen(feature: str, screen_id: str, *, from_screen: str, by: str, what: str, mockup: str):
    """Declares, on the class of a journey, the screen ``screen_id`` that ``feature`` will add: reached from
    ``from_screen`` when the user does what ``by`` says."""
    if not all(isinstance(name, str) and ADDRESS.match(name) for name in (feature, screen_id, from_screen)) \
            or from_screen == screen_id:
        raise ValueError(f"@planned_screen({feature!r}, {screen_id!r}, from_screen={from_screen!r}, …) takes a feature "
                         f"folder's name, a new screen's id, then the id of the screen it is reached from")
    if not all(isinstance(text, str) and text.strip() for text in (by, what, mockup)):
        raise TypeError("@planned_screen(…) says by=<what the user does>, what=<what the screen is> and "
                        "mockup=<its page, from the root>, a string each")
    return pytest.mark.planned_screen(feature=feature, screen=screen_id, **{"from": from_screen}, by=by, what=what,
                                      mockup=mockup, line=sys._getframe(1).f_lineno)


def _path(url: str) -> str:
    parts = urlsplit(url)
    return parts.path + (f"?{parts.query}" if parts.query else "") + (f"#{parts.fragment}" if parts.fragment else "")


def _digest(text: str, length: int) -> str:
    return hashlib.sha256(text.encode()).hexdigest()[:length]


class Run:
    """One case being walked."""

    def __init__(self, meta: dict, folder: Path, case_slug: str):
        self.journey = meta
        self.dir = folder
        self.case_slug = case_slug
        # What the page said, in order: actions, navigations, time let pass.
        self.log: list[dict] = []
        # What the server crossed, each call with the number of the action its request carried.
        self.hits: list[dict] = []
        self.lock = threading.Lock()
        self.screens: list[dict] = []
        self.html: list[str] = []
        self.clock_paused = False
        # When the case said its seed was done.
        self.seeded_at: float | None = None
        # Starts over the story of a case that tells a narrative; None for a case that tells none.
        self.tells_from = None
        # A call crossed in a thread no request was announced in: where, for the error that says so.
        self.unannounced: str | None = None

    def check(self) -> None:
        if self.unannounced:
            raise RuntimeError(
                f"journey: {self.unannounced} was crossed in a thread that answers no request the journey was told "
                f"of, so the action it answers is unknown. The project calls request_answers(<Cookie header>) when "
                f"a request starts, from its web framework's hook (journey.py)")

    def drain(self, page) -> list[dict]:
        """What was recorded since the last drain, as causes: the opening, or what the page did by itself since the
        screen before, then one per action."""
        # The page's messages come in order: once these two answers are back, every action before them is in.
        page.evaluate("() => 0")
        page.evaluate("() => 0")
        entries, self.log = self.log, []
        with self.lock:
            hits, self.hits = self.hits, []
        causes: list[dict] = []
        by_action: dict[int, dict] = {}

        def cause(kind: str, url: str, **what) -> dict:
            causes.append({"kind": kind, "url": url, **what, "events": [], "steps": [], "navigations": [], "server": []})
            return causes[-1]

        # Nothing was done yet: before the first screen the app is opening, after one its page goes on.
        unprompted = "page" if self.screens else "open"
        current = None
        for entry in entries:
            if entry["kind"] == "nav":
                if entry["document"] and (current is None or current["kind"] == "page"):
                    current = cause("open", _path(entry["url"]))
                elif current is None:
                    current = cause(unprompted, _path(page.url))
                    current["navigations"].append(_path(entry["url"]))
                else:
                    current["navigations"].append(_path(entry["url"]))
            elif entry["kind"] == "action":
                current = cause("action", entry["url"], type=entry["type"], key=entry["key"], control=entry["control"],
                                on={name: entry[name] for name in ("tag", "text", "title", "ariaLabel")})
                by_action[entry["seq"]] = current
            else:
                current = cause("time", entry["url"], elapsed={"ms": entry["ms"], "why": entry["why"]})
                by_action[entry["seq"]] = current
        for hit in hits:
            answered = by_action.get(hit["seq"])
            if answered is None:
                # A request no action of this segment sent: the page's own, as it opened or by itself since.
                answered = next((each for kind in ("open", "page") for each in causes if each["kind"] == kind), None)
                if answered is None:
                    answered = {"kind": unprompted, "url": _path(page.url), "events": [], "steps": [],
                                "navigations": [], "server": []}
                    causes.insert(0, answered)
            if hit["kind"] == "event":
                answered["events"].append({"sentence": hit["sentence"], "site": hit["site"], "watch": hit["watch"]})
                continue
            same = next((step for step in answered["steps"] if step["site"]["file"] == hit["site"]["file"]
                         and step["site"]["line"] == hit["site"]["line"]), None)
            if same:
                same["count"] += 1
            else:
                answered["steps"].append({"sentence": hit["sentence"], "site": hit["site"], "count": 1})
        return causes


def _run_of(page) -> Run:
    if page not in _runs:
        raise RuntimeError("journey: screen() and its kin are called in a case of a @journey(…) class, on its page")
    return _runs[page]


def _first_aria_entry(snapshot: str) -> str | None:
    """The first entry of an aria snapshot, as written before YAML quoted it: an entry holding ``: `` is a
    quoted scalar, ``- 'button "Increase: the count"'``."""
    line = snapshot.strip().split("\n")[0]
    if not line.startswith("- "):
        return None
    entry = line[2:]
    if entry.startswith("'"):
        quoted = re.match(r"^'((?:[^']|'')*)'", entry)
        return quoted.group(1).replace("''", "'") if quoted else entry
    if entry.startswith('"'):
        quoted = re.match(r'^"((?:[^"\\]|\\.)*)"', entry)
        return json.loads(f'"{quoted.group(1)}"') if quoted else entry
    return entry


def _controls_of(page) -> list[dict]:
    controls = []
    for control in page.evaluate("() => window.__jtLib.listControls()"):
        role = name = None
        if not control["pointerOnly"]:
            try:
                snapshot = page.locator(f'[data-jt-c="{control["i"]}"]').aria_snapshot(timeout=2000)
            except Exception:  # Gone, or hidden from the tree: no control there.
                snapshot = ""
            entry = _first_aria_entry(snapshot)
            read = None if entry is None else ARIA_ENTRY.match(entry)
            # An empty snapshot is an element the tree does not hold. One that is there and cannot be read is a gap here.
            if snapshot.strip() and not read:
                raise RuntimeError(f'journey: cannot read the role of control {control["i"]} (<{control["tag"]}> '
                                   f'"{control["text"]}") from its aria snapshot: {snapshot.strip().splitlines()[0]}')
            if read:
                role = read.group(1)
                name = None if read.group(2) is None else re.sub(r"\\(.)", r"\1", read.group(2))
        controls.append({**control, "role": role, "name": name})
    page.evaluate("() => window.__jtLib.clearControlStamps()")
    return controls


def _state_of(html: str, what: str) -> str:
    """Where the focus sits (``focus``) or what is scrolled (``scroll``), as a comparable string."""
    found = []
    for index, line in enumerate(html.split("\n")):
        if what == "focus" and " data-capture-focus" in line:
            found.append(str(index))
        elif what == "scroll" and (scrolled := SCROLL_ATTR.search(line)):
            found.append(f"{index}:{scrolled.group(1)}")
    return " ".join(found)


def screen(page, id: str, *, why: str, planned: dict | None = None) -> None:
    """Marks a screen of the journey at the moment the case reaches it. Wait for what makes it reached first."""
    run = _run_of(page)
    line = sys._getframe(1).f_lineno
    if not ADDRESS.match(id):
        raise ValueError(f'journey: screen id "{id}" must be kebab-case: it is an address')
    if planned is not None and (not isinstance(planned, dict) or set(planned) != {"feature", "mockup", "what"}
                                or not all(isinstance(value, str) for value in planned.values())):
        raise ValueError(f'journey: screen "{id}" is planned with {{"feature": <its folder\'s name>, "mockup": '
                         f'<the edited capture, from the root>, "what": <what changes>}}')
    before = run.drain(page)
    run.check()
    controls = _controls_of(page)
    running = page.evaluate("() => window.__jtLib.settlePage()")
    # The page's frames are on its clock: paused, they come only when the clock is run.
    if run.clock_paused:
        page.clock.run_for(2 * FRAME_MS)
    else:
        page.evaluate("() => window.__jtLib.twoFrames()")
    captured = page.evaluate("args => window.__jtLib.capturePage(args)", {
        "address": f'{run.journey["slug"]}#{id}', "title": f'{run.journey["name"]} · {id}', "runningAnimations": running})

    css_file = f'css/app-{_digest(captured["css"], 12)}.css'
    if not (run.dir / css_file).exists():
        (run.dir / "css").mkdir(parents=True, exist_ok=True)
        (run.dir / css_file).write_text(captured["css"])
    index = len(run.screens)
    file = f"captures/{run.case_slug}/{index + 1:02d}-{id}.html"
    html = captured["html"].replace("__JOURNEY_CSS__", f"../../{css_file}")

    # A return is judged on the DOM. Where the focus sits and how far a box is scrolled are state the capture
    # writes down as attributes; they are compared apart, so "the same screen, scrolled" is not another screen.
    first_visit = next((i for i, earlier in enumerate(run.screens) if earlier["id"] == id), None)
    identical = moved = None
    if first_visit is not None:
        first = run.html[first_visit]
        identical = STATE_ATTRS.sub("", first) == STATE_ATTRS.sub("", html)
        moved = {what: _state_of(first, what) != _state_of(html, what) for what in ("focus", "scroll")}
    if identical is not True:
        (run.dir / file).parent.mkdir(parents=True, exist_ok=True)
        (run.dir / file).write_text(html)
    run.html.append(html)
    run.screens.append({
        "id": id, "why": why, "line": line, "url": captured["url"], **({"planned": planned} if planned else {}),
        "capture": None if identical is True else file, "css": css_file, "sha": _digest(html, 16),
        "bytes": len(html.encode()), "counts": captured["counts"], "returnsTo": first_visit,
        "identicalToFirstVisit": identical, "movedSinceFirstVisit": moved, "controls": controls, "before": before,
    })

    # Opt-in evidence for the capture's fidelity: the live screen and the capture opened alone, as images.
    if os.environ.get("JOURNEY_SHOTS") and identical is not True:
        shots = run.dir / "shots" / run.case_slug
        shots.mkdir(parents=True, exist_ok=True)
        base = shots / f"{index + 1:02d}-{id}"
        page.screenshot(path=f"{base}.live.png", animations="disabled", caret="hide")
        viewer = page.context.new_page()
        viewer.goto((run.dir / file).as_uri())
        # Scroll offsets are attributes in a capture; nothing in it applies them (it carries no script).
        viewer.evaluate("""() => {
            for (const el of document.querySelectorAll('[data-capture-scroll]')) {
                const [top, left] = el.getAttribute('data-capture-scroll').split(',').map(Number);
                el.scrollTop = top; el.scrollLeft = left;
            }
        }""")
        viewer.screenshot(path=f"{base}.capture.png", animations="disabled")
        viewer.close()


def seeded(page) -> None:
    """Ends the fixture part of a case: nothing recorded so far belongs to the journey, nor to a narrative it tells."""
    run = _run_of(page)
    run.drain(page)
    run.seeded_at = time.perf_counter()
    if run.tells_from is not None:
        last = next((int(cookie["value"]) for cookie in page.context.cookies() if cookie["name"] == "jt_action"), 0)
        run.tells_from(lambda: getattr(_request, "action", 0) > last)


def pause_clock(page) -> None:
    """Stops the page's timers at the journey's instant. From here its time passes only through ``elapse``."""
    run = _run_of(page)
    page.clock.pause_at(run.journey["now"])
    run.clock_paused = True


def elapse(page, ms: int, why: str) -> None:
    """Lets ``ms`` of the page's time pass on a paused clock. ``why`` says what that wait is to the user; it
    is a cause of the journey."""
    run = _run_of(page)
    if not run.clock_paused:
        raise RuntimeError("journey: elapse() needs pause_clock() first: on a running clock the time has "
                           "already passed by itself")
    # What the page sends from here on answers this wait, and what it said so far is before it.
    seq = page.evaluate("() => window.__jt.next()")
    run.log.append({"kind": "time", "seq": seq, "ms": ms, "why": why, "url": _path(page.url)})
    page.clock.run_for(ms)


def request_answers(cookie: str | None) -> None:
    """Says that this thread starts answering a request, and gives its ``Cookie`` header: the calls the thread
    crosses from here on answer the action the request carries. The project calls it from its web framework's
    hook for the start of a request."""
    found = ACTION_COOKIE.search(cookie or "")
    _request.action, _request.started = int(found.group(1)) if found else 0, time.perf_counter()


class Journeys:
    def __init__(self, config):
        self.recorder = config.pluginmanager.get_plugin("narrate-collector")
        settings = json.loads((self.recorder.root / CONFIG_FILE).read_text())
        self.out = self.recorder.root / settings["docs"] / "design" / "journeys-generated"
        # In front of the run's collector: a call a request crosses is the story's and the journey's.
        self.recorder.calls.install_collector(self.collect)
        self.started: set[str] = set()
        # The cases to write, by journey.
        self.todos: dict[str, list[dict]] = {}
        # The screens to add, by journey.
        self.new_screens: dict[str, list[dict]] = {}
        self.is_parallel = getattr(config, "workerinput", {}).get("workercount", 1) > 1
        self.command = " ".join(settings["commands"]["journeys"])

    def pytest_collection_modifyitems(self, items):
        for item in items:
            declared, case = item.get_closest_marker("journey"), item.get_closest_marker("planned_case")
            for new in item.iter_markers("planned_screen"):
                if declared is None:
                    raise pytest.UsageError(f"{item.location[0]}:{new.kwargs['line']} — @planned_screen stands on a "
                                            f"@journey(…) class")
                new_screens = self.new_screens.setdefault(slug(declared.args[0]), [])
                # The class's marker is met on each of its cases.
                if new.kwargs not in new_screens:
                    new_screens.append(new.kwargs)
            if case:
                if declared is None:
                    raise pytest.UsageError(f"{item.location[0]}:{case.kwargs['line']} — @planned_case stands on "
                                            f"a test of a @journey(…) class")
                todo = dict(zip(("feature", "screen", "title"), case.args), line=case.kwargs["line"])
                todos = self.todos.setdefault(slug(declared.args[0]), [])
                # A case collected once a browser is one case.
                if todo not in todos:
                    todos.append(todo)
            elif declared and self.is_parallel:
                item.add_marker(pytest.mark.skip(reason=f"a journey's cases run in one process, which rewrites "
                                                        f"its folder: {self.command}"))

    def collect(self, kind, sentence, watch, frame, planned_as, step=None) -> None:
        if self.recorder.is_reading or self.answers_the_seed():
            return
        self.recorder.collect(kind, sentence, watch, frame, planned_as, step)
        # In the test's own thread a call is nobody's action: the case called the code itself.
        if kind not in ("step", "event") or not _runs or threading.current_thread() is threading.main_thread():
            return
        action = getattr(_request, "action", None)
        site = self.recorder.site_of(kind, frame)
        if action is None:
            for run in list(_runs.values()):
                run.unannounced = run.unannounced or f"{site['file']}:{site['line']}"
            return
        # The watch is read for causes only: a step's watch is the narrative page's subject.
        value = self.recorder.read(watch) if kind == "event" else None
        hit = {"seq": action, "kind": kind, "sentence": sentence, "watch": value,
               "site": {"file": site["file"], "line": site["line"], "fn": site["fn"]}}
        for run in list(_runs.values()):
            with run.lock:
                run.hits.append(hit)

    @staticmethod
    def answers_the_seed() -> bool:
        """Whether this thread answers a request that started before the case said its seed was done."""
        started = getattr(_request, "started", None)
        return started is not None and any(run.seeded_at is not None and started < run.seeded_at
                                           for run in list(_runs.values()))

    def attach(self, page, item, marker) -> Run:
        name = marker.args[0]
        if page.viewport_size is None:
            raise pytest.UsageError(f'journey "{name}": its page has no fixed viewport, and a capture is drawn at '
                                    f'one: the page fixture opens its context with viewport={{"width": …, "height": …}}')
        meta = {"name": name, "slug": slug(name), **marker.kwargs, "viewport": page.viewport_size,
                "file": Path(str(item.path)).resolve().relative_to(self.recorder.root).as_posix(),
                "todos": sorted(self.todos.get(slug(name), []), key=lambda todo: todo["line"]),
                "newScreens": sorted(self.new_screens.get(slug(name), []), key=lambda new: new["line"])}
        folder = self.out / meta["slug"]
        if meta["slug"] not in self.started:
            self.started.add(meta["slug"])
            # A stale case or capture would be rendered as if this run had written it.
            for stale in ("cases", "captures", "shots"):
                shutil.rmtree(folder / stale, ignore_errors=True)
            folder.mkdir(parents=True, exist_ok=True)
            # The stylesheet folder is content-addressed and survives; the journey's own record does not.
            (folder / "journey.json").write_text(json.dumps(meta, indent=2, ensure_ascii=False) + "\n")
        run = Run(meta, folder, slug(title_of(item)))
        if item.get_closest_marker("narrative"):
            run.tells_from = self.recorder.seeded
        _runs[page] = run
        page.clock.set_fixed_time(meta["now"])
        page.expose_binding("__jtEmit", lambda source, entries: run.log.extend(entries))
        page.add_init_script(path=PAGE_SCRIPT)
        loading = False

        def requested(request):
            nonlocal loading
            if request.is_navigation_request() and request.frame == page.main_frame:
                loading = True

        def navigated(frame):
            # An address the page writes itself (`pushState`) loads no document.
            nonlocal loading
            if frame == page.main_frame:
                run.log.append({"kind": "nav", "url": frame.url, "document": loading})
                loading = False

        page.on("request", requested)
        page.on("framenavigated", navigated)
        return run

    def detach(self, page, run: Run, item) -> None:
        try:
            after = run.drain(page)
        except Exception:  # A case that failed may have left no page to ask.
            after = []
        del _runs[page]
        line = item.location[1] + 1
        record = {"journey": run.journey, "title": title_of(item), "slug": run.case_slug, "line": line,
                  "status": item.stash.get(STATUS, None), "narrate": "installed", "screens": run.screens,
                  "after": [cause for cause in after if cause["kind"] == "action"]}
        (run.dir / "cases").mkdir(parents=True, exist_ok=True)
        (run.dir / "cases" / f"{line:04d}-{run.case_slug}.json").write_text(
            json.dumps(record, indent=2, ensure_ascii=False) + "\n")
        run.check()

    @pytest.hookimpl(hookwrapper=True)
    def pytest_runtest_makereport(self, item, call):
        outcome = yield
        report = outcome.get_result()
        if report.when == "call" or (report.when == "setup" and report.outcome != "passed"):
            item.stash[STATUS] = report.outcome


@pytest.fixture(autouse=True)
def _journey_case(request):
    marker = request.node.get_closest_marker("journey")
    if marker is None:
        yield
        return
    journeys = request.config.pluginmanager.get_plugin("journeys")
    page = request.getfixturevalue("page")
    run = journeys.attach(page, request.node, marker)
    yield
    journeys.detach(page, run, request.node)


@pytest.hookimpl(trylast=True)
def pytest_configure(config):
    config.addinivalue_line("markers", "journey(name, who, wants, now): the test class walks a design journey (journey.py)")
    config.addinivalue_line("markers", "planned_case(feature, screen, title): a case to write in a journey (journey.py)")
    config.addinivalue_line("markers", "planned_screen(feature, screen, from, by, what, mockup): a screen to add to a journey (journey.py)")
    config.pluginmanager.register(Journeys(config), "journeys")
