"""The journey helper of the Python stack: what `journey.py` writes for a browser test that walks screens.

A small project, a WSGI app served by a thread of its test process, is run by its own pytest process, as a
journey run is, and its journey folder is read back.
"""
import json
import os
import subprocess
import sys
import textwrap

import pytest

from comprehension_harness.python.tests.conftest import REFERENCE_CALLS, ROOT

pytest.importorskip("playwright", reason="a project that has no browser test draws no journey")

SITE = '''
    from shop.narrate import event, narrate

    PAGE = b"""<!doctype html><html><head><title>Basket</title><style>button { color: rgb(1, 2, 3); }</style></head>
    <body><h1>Basket</h1><p id="count">0</p>
    <button id="add" onclick="fetch('/add').then(r => r.text()).then(t => { document.getElementById('count').textContent = t })">Add: one article</button>
    <input id="note" value="">
    <div id="tall" style="height: 100px; overflow: auto"><p style="height: 400px">Terms</p></div>
    </body></html>"""
    articles = []


    def app(environ, start_response):
        if environ["PATH_INFO"] == "/add":
            event("The customer adds an article.", lambda: {"before": len(articles)})
            add()
            start_response("200 OK", [("Content-Type", "text/plain")])
            return [str(len(articles)).encode()]
        if environ["PATH_INFO"] != "/":
            start_response("404 Not Found", [])
            return [b""]
        opened()
        start_response("200 OK", [("Content-Type", "text/html; charset=utf-8")])
        return [PAGE]


    def opened():
        narrate("The basket **opens empty**.", step="basket:opens")
        articles.clear()


    def add():
        for _ in range(2):
            narrate("The basket **counts one more**.")
        articles.append("article")
'''
CONFTEST = '''
    import threading
    from wsgiref.simple_server import WSGIRequestHandler, make_server

    import pytest
    from playwright.sync_api import sync_playwright

    from comprehension_harness.python.journey import CONTEXT, request_answers
    from shop.site import app

    pytest_plugins = ["comprehension_harness.python.collector", "comprehension_harness.python.journey"]


    class Quiet(WSGIRequestHandler):
        def log_message(self, *arguments):
            pass


    def announced(environ, start_response):
        ANNOUNCE
        return app(environ, start_response)


    @pytest.fixture(scope="session")
    def site():
        server = make_server("127.0.0.1", 0, announced, handler_class=Quiet)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        yield f"http://127.0.0.1:{server.server_port}"
        server.shutdown()


    @pytest.fixture
    def page():
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            yield browser.new_context(**CONTEXT, viewport={"width": 390, "height": 844}).new_page()
            browser.close()
'''
JOURNEY = '''
    from playwright.sync_api import expect

    from comprehension_harness.python.declare import titled
    from comprehension_harness.python.journey import journey, planned_case, planned_screen, screen, seeded

    FEATURE = "gift-cards"


    @journey("Fill a basket", who="A customer", wants="Their articles in the basket", now="2026-01-15T10:00:00Z")
    @planned_screen(FEATURE, "card-typed", from_screen="basket", by="types a card number",
                    what="The balance is shown.", mockup="docs/card-typed.html")
    class TestFillABasket:
        @titled("adds an article")
        def test_adds_an_article(self, page, site):
            page.goto(f"{site}/")
            screen(page, "basket", why="The basket opens empty.")

            page.locator("#add").click()
            expect(page.locator("#count")).to_have_text("1")
            screen(page, "basket", why="The article is counted.")

            page.locator("#note").fill("for a friend")
            page.locator("#tall").evaluate("box => { box.scrollTop = 30 }")
            screen(page, "basket", why="A note is typed, the terms scrolled.")
            screen(page, "basket", why="Nothing happened since.")

        def test_looks_only(self, page, site):
            page.goto(f"{site}/")
            page.locator("#add").click()
            expect(page.locator("#count")).to_have_text("1")
            seeded(page)
            screen(page, "basket", why="What came before was the seed.")
            page.locator("#add").click()
            expect(page.locator("#count")).to_have_text("2")

        @planned_case(FEATURE, "basket", "a gift card shows its balance")
        def test_gift_card(self):
            """To write."""
'''
PROJECT = {
    "comprehension.config.json": json.dumps({"cache": "cache", "docs": "docs", "stack": {"calls": "shop.narrate"},
                                             "commands": {"journeys": ["pytest", "checks"]}}),
    "shop/narrate.py": REFERENCE_CALLS.read_text(),
    "pytest.ini": "[pytest]\n",
    "shop/site.py": SITE,
    "conftest.py": CONFTEST.replace("ANNOUNCE", 'request_answers(environ.get("HTTP_COOKIE"))'),
    "checks/test_basket.py": JOURNEY,
}
FOLDER = "docs/design/journeys-generated/fill-a-basket"


def run_journeys(root, *options) -> subprocess.CompletedProcess:
    environment = {**os.environ, "PYTHONPATH": str(ROOT)}
    command = [sys.executable, "-m", "pytest", "checks", "-q", "-p", "no:django", "-p", "no:cacheprovider", "-rs",
               *options]
    return subprocess.run(command, cwd=root, env=environment, capture_output=True, text=True)


def cases_of(root) -> list[dict]:
    return [json.loads(file.read_text()) for file in sorted((root / FOLDER / "cases").iterdir())]


@pytest.fixture(scope="module")
def walked(tmp_path_factory):
    """The project, run once."""
    root = tmp_path_factory.mktemp("shop")
    for file, text in PROJECT.items():
        (root / file).parent.mkdir(parents=True, exist_ok=True)
        (root / file).write_text(textwrap.dedent(text).lstrip("\n"))
    done = run_journeys(root)
    assert done.returncode == 0 and "2 passed, 1 skipped" in done.stdout, done.stdout + done.stderr
    return root


def test_a_journey_is_its_declaration_with_its_pages_viewport_and_a_case_a_file_named_by_its_line(walked):
    declared = json.loads((walked / FOLDER / "journey.json").read_text())

    assert declared == {
        "name": "Fill a basket", "slug": "fill-a-basket", "who": "A customer", "wants": "Their articles in the basket",
        "now": "2026-01-15T10:00:00Z", "viewport": {"width": 390, "height": 844}, "file": "checks/test_basket.py",
        "todos": [{"feature": "gift-cards", "screen": "basket", "title": "a gift card shows its balance", "line": 36}],
        "newScreens": [{"feature": "gift-cards", "screen": "card-typed", "from": "basket", "by": "types a card number",
                        "what": "The balance is shown.", "mockup": "docs/card-typed.html", "line": 10}]}
    assert [file.name for file in sorted((walked / FOLDER / "cases").iterdir())] == [
        "0013-adds-an-article.json", "0027-test-looks-only.json"]
    first, second = cases_of(walked)
    assert (first["title"], first["line"], first["status"], first["journey"]) == ("adds an article", 13, "passed", declared)
    assert second["title"] == "test_looks_only"


def test_a_call_the_server_crossed_is_filed_under_the_action_that_sent_its_request(walked):
    opened, added, *_ = cases_of(walked)[0]["screens"]

    [opening] = opened["before"]
    assert (opening["kind"], opening["url"], opening["events"]) == ("open", "/", [])
    assert opening["steps"] == [{"sentence": "The basket **opens empty**.", "count": 1,
                                 "site": {"file": "shop/site.py", "line": 27, "fn": "opened"}}]
    [click] = added["before"]
    assert (click["kind"], click["type"], click["url"]) == ("action", "click", "/")
    # The action names the control it landed on, as the screen before it listed it.
    button = opened["controls"][click["control"]]
    assert (button["tag"], button["role"], button["name"]) == ("button", "button", "Add: one article")
    assert click["events"] == [{"sentence": "The customer adds an article.", "watch": {"before": 0},
                                "site": {"file": "shop/site.py", "line": 14, "fn": "app"}}]
    # A step crossed twice is one step, counted.
    assert click["steps"] == [{"sentence": "The basket **counts one more**.", "count": 2,
                               "site": {"file": "shop/site.py", "line": 33, "fn": "add"}}]


def test_a_screen_is_captured_one_tag_a_line_with_its_stylesheet_apart(walked):
    opened = cases_of(walked)[0]["screens"][0]
    capture = (walked / FOLDER / opened["capture"]).read_text()

    assert opened["capture"] == "captures/adds-an-article/01-basket.html"
    assert '<html data-journey-screen="fill-a-basket#basket"\n>' in capture
    assert '<p id="count"\n>0</p\n>' in capture and "<script" not in capture and "<style" not in capture
    assert f'<link rel="stylesheet" href="../../{opened["css"]}"\n>' in capture
    assert "button { color: rgb(1, 2, 3); }" in (walked / FOLDER / opened["css"]).read_text()
    assert opened["counts"]["elements"] == capture.count("\n><") + 1 - capture.count("\n></")


def test_a_screen_is_at_the_line_of_its_own_call_not_its_cases(walked):
    case = cases_of(walked)[0]

    assert case["line"] == 13
    assert [screen["line"] for screen in case["screens"]] == [16, 20, 24, 25]


def test_a_return_is_compared_with_the_first_visit_and_kept_only_when_it_differs(walked):
    opened, added, moved, same = cases_of(walked)[0]["screens"]

    assert (opened["returnsTo"], opened["identicalToFirstVisit"], opened["movedSinceFirstVisit"]) == (None, None, None)
    assert (added["returnsTo"], added["identicalToFirstVisit"]) == (0, False)
    assert added["capture"] == "captures/adds-an-article/02-basket.html"
    # What a field holds is the DOM's; where the focus sits and how far a box is scrolled are told apart.
    capture = (walked / FOLDER / moved["capture"]).read_text()
    assert 'value="for a friend" data-capture-focus' in capture and 'data-capture-scroll="30,0"' in capture
    assert moved["movedSinceFirstVisit"] == {"focus": True, "scroll": True}
    assert (same["returnsTo"], same["identicalToFirstVisit"], same["capture"]) == (0, False, "captures/adds-an-article/04-basket.html")


def test_what_came_before_seeded_is_not_the_journey_and_what_follows_the_last_screen_is_kept(walked):
    case = cases_of(walked)[1]

    [only] = case["screens"]
    assert only["before"] == []
    [click] = case["after"]
    assert (click["kind"], click["on"]["text"]) == ("action", "Add: one article")


def test_two_runs_of_an_unchanged_project_write_the_same_captures(walked):
    before = [screen["sha"] for case in cases_of(walked) for screen in case["screens"]]
    (walked / FOLDER / "cases" / "9999-stale.json").write_text("{}")

    assert run_journeys(walked).returncode == 0

    assert [screen["sha"] for case in cases_of(walked) for screen in case["screens"]] == before
    assert len(cases_of(walked)) == 2


def test_the_cases_of_a_parallel_run_are_skipped_and_the_folder_left_as_it_was(walked):
    pytest.importorskip("xdist", reason="a project that does not run its tests in parallel has no such run")
    before = cases_of(walked)

    done = run_journeys(walked, "-n", "2")

    assert done.returncode == 0 and "3 skipped" in done.stdout, done.stdout + done.stderr
    assert "a journey's cases run in one process, which rewrites its folder: pytest checks" in done.stdout
    assert cases_of(walked) == before


def test_a_server_that_does_not_announce_its_requests_fails_the_case_saying_so(project):
    root = project({**PROJECT, "conftest.py": CONFTEST.replace("ANNOUNCE", "pass")})

    done = run_journeys(root)

    assert done.returncode == 1
    assert ("journey: shop/site.py:27 was crossed in a thread that answers no request the journey was told of"
            in done.stdout)


@pytest.mark.parametrize("declaration, said", [
    ('@journey("A", who="a", wants="b", now="2026-01-15T10:00:00Z")\nclass TestA:\n    def test_x(self, page, site):\n'
     '        screen(page, "Basket", why="…")\n', 'screen id "Basket" must be kebab-case'),
    ('@journey("A", who="a", wants="b", now="2026-01-15T10:00:00Z")\nclass TestA:\n    def test_x(self, page, site):\n'
     '        page.goto(site)\n        screen(page, "a", why="…", planned={"feature": "f"})\n',
     'screen "a" is planned with {"feature"'),
    ('def test_x(page):\n    screen(page, "basket", why="…")\n', "are called in a case of a @journey(…) class"),
    ('@planned_case("gift-cards", "basket", "a title")\ndef test_x():\n    pass\n',
     "checks/test_bad.py:4 — @planned_case stands on a test of a @journey(…) class"),
    ('@planned_case("gift-cards", "basket", "a title")\ndef test_x():\n    assert True\n',
     "checks/test_bad.py:4 — @planned_case stands on a test with an empty body"),
    ('@planned_screen("gift-cards", "typed", from_screen="basket", by="types", what="w", mockup="m")\ndef test_x():\n'
     '    pass\n', "checks/test_bad.py:4 — @planned_screen stands on a @journey(…) class"),
    ('@planned_screen("gift-cards", "typed", from_screen="typed", by="types", what="w", mockup="m")\ndef test_x():\n'
     '    pass\n', "then the id of the screen it is reached from"),
    ('@planned_case("Gift cards", "basket", "a title")\ndef test_x():\n    pass\n',
     "takes a feature folder's name, then a screen id"),
])
def test_a_declaration_or_a_call_that_does_not_have_the_shape_fails_the_run(project, declaration, said):
    imports = "from comprehension_harness.python.journey import journey, planned_case, planned_screen, screen\n\n\n"
    root = project({**PROJECT, "checks/test_basket.py": "", "checks/test_bad.py": imports + declaration})

    done = run_journeys(root)

    assert done.returncode != 0 and said in done.stdout + done.stderr, done.stdout + done.stderr


TOLD_SITE = '''
    from shop.narrate import event, narrate, section

    PAGE = b"""<!doctype html><html><head><title>Stock</title></head><body><p id="left">?</p>
    <button id="ask" onclick="fetch('/ask').then(r => r.text()).then(t => { left.textContent = t })">Ask</button>
    </body></html>"""


    def app(environ, start_response):
        start_response("200 OK", [("Content-Type", "text/html; charset=utf-8")])
        if environ["PATH_INFO"] == "/ask":
            event("The customer checks the stock.", lambda: {"asked": counted(1)})
            return [str(stock()).encode()]
        opened(environ["PATH_INFO"])
        return [PAGE]


    def opened(path):
        if path == "/":
            greeted(path)
            narrate("The basket **opens**.")


    def greeted(path):
        return 1 if is_full(path) else 0


    def is_full(path):
        return True if path else False


    def counted(n):
        return n if n else 0


    def stock():
        is_full("/")
        section("The answer is shown")
        for left in (3,):
            narrate("The stock line **says what is left**.", lambda: {"left": left})
        return thanked(left)


    def thanked(left):
        return left if left else 0
'''
TOLD_JOURNEY = '''
    from playwright.sync_api import expect

    from comprehension_harness.python.declare import narrative, titled
    from comprehension_harness.python.journey import journey, screen, seeded
    from shop.narrate import event


    @journey("Check the stock", who="A customer", wants="What is left", now="2026-01-15T10:00:00Z")
    class TestCheckTheStock:
        def test_looks_only(self, page, site):
            page.goto(f"{site}/")
            screen(page, "basket", why="No narrative is told.")

        @narrative("The customer checks the stock")
        class TestTold:
            """The answer is what the server holds."""

            @titled("asks from the start")
            def test_asks(self, page, site):
                page.goto(f"{site}/")
                self.ask(page)

            def test_asks_from_a_seed(self, page, site):
                page.goto(f"{site}/")
                seeded(page)
                self.ask(page)

            def test_comes_back(self, page, site):
                page.goto(f"{site}/")
                seeded(page)
                event("The customer opens the basket again.")
                page.goto(f"{site}/")
                screen(page, "basket", why="It opens as it was.")

            def ask(self, page):
                page.locator("#ask").click()
                expect(page.locator("#left")).to_have_text("3")
                screen(page, "stock", why="What is left is shown.")
'''


def test_a_journey_tells_a_narrative_from_its_seed_on_and_says_which_functions_the_server_ran(project):
    settings = {"cache": "cache", "docs": "docs", "stack": {"calls": "shop.narrate"},
                "source": {"app": ["shop/"]}, "tests": {"roots": ["checks/"]}, "commands": {"journeys": ["pytest"]}}
    root = project({**PROJECT, "comprehension.config.json": json.dumps(settings), "shop/site.py": TOLD_SITE,
                    "checks/test_basket.py": TOLD_JOURNEY})

    done = run_journeys(root)

    assert done.returncode == 0 and "4 passed" in done.stdout, done.stdout + done.stderr
    plain, *told = json.loads((root / "cache/stories/checks__test_basket.py.json").read_text())
    assert (plain["narrative"], "entered" in plain) == (None, False)
    assert [(story["test"], story["narrative"]) for story in told] == [
        (title, {"title": "The customer checks the stock"})
        for title in ("asks from the start", "test_asks_from_a_seed", "test_comes_back")]
    opens, asks = ("step", "The basket **opens**."), ("event", "The customer checks the stock.")
    answers = [("section", "The answer is shown"), ("step", "The stock line **says what is left**.")]
    assert [[(hit["kind"], hit["sentence"]) for hit in story["hits"]] for story in told] == [
        [opens, asks, *answers], [asks, *answers], [("event", "The customer opens the basket again."), opens]]
    assert told[0]["hits"][3]["watch"] == {"left": 3}

    def ran(story):
        return [(row["fn"], row["complexity"], row.get("tells", False)) for row in story["entered"]]

    # `greeted` ran before the first call, a watch alone ran `counted`, and `thanked` ran after the last call.
    assert ran(told[0]) == [("opened", 1, True), ("app", 1, True), ("stock", 1, True), ("is_full", 1, False)]
    # The seed ran `is_full`, and the click again; what only the page's opening runs is the app starting.
    assert ran(told[1]) == [("app", 1, True), ("stock", 1, True), ("is_full", 1, False)]
    assert ran(told[2]) == [("opened", 1, True)]


SEARCH_SITE = '''
    from shop.narrate import event, narrate

    PAGE = b"""<!doctype html><html><head><title>Search</title></head><body><p id="found"></p>
    <input id="search" placeholder="Search an article" oninput="ask('/typed')" onchange="ask('/left')">
    <button id="go" onclick="ask('/clicked')">Go</button>
    <script>
      let answers = 0
      const ask = (path) => fetch(path).then(() => { document.getElementById('found').textContent = ++answers })
    </script></body></html>"""


    def app(environ, start_response):
        path = environ["PATH_INFO"]
        if path in ("/", "/again"):
            narrate("The search **opens**.")
            start_response("200 OK", [("Content-Type", "text/html; charset=utf-8")])
            return [PAGE]
        if path == "/typed":
            narrate("The search **answers the text**.")
        elif path == "/left":
            narrate("The search **is kept**.")
        elif path == "/clicked":
            narrate("The search **is run**.")
        elif path == "/late":
            event("A new article arrives.")
        start_response("200 OK" if path != "/favicon.ico" else "404 Not Found", [("Content-Type", "text/plain")])
        return [b""]
'''
SEARCH_JOURNEY = '''
    from playwright.sync_api import expect

    from comprehension_harness.python.journey import journey, screen


    @journey("Fill a basket", who="A customer", wants="An article", now="2026-01-15T10:00:00Z")
    class TestSearch:
        def test_types(self, page, site):
            page.goto(f"{site}/")
            screen(page, "search", why="The search is empty.")

            page.locator("#search").press_sequentially("tea")
            expect(page.locator("#found")).to_have_text("3")
            page.locator("#go").click()
            expect(page.locator("#found")).to_have_text("5")
            screen(page, "found", why="The text is searched, then run.")

            page.locator("#search").press_sequentially("s")
            expect(page.locator("#found")).to_have_text("6")
            screen(page, "typed", why="One more letter, the field not left yet.")
            page.locator("#search").blur()
            expect(page.locator("#found")).to_have_text("7")
            screen(page, "left", why="The field is left.")

        def test_waits(self, page, site):
            page.goto(f"{site}/")
            screen(page, "search", why="The search is empty.")

            page.evaluate("ask('/late')")
            expect(page.locator("#found")).to_have_text("1")
            screen(page, "arrived", why="An article arrives by itself.")

            page.evaluate("history.pushState({}, '', '/kept')")
            screen(page, "kept", why="The page writes its address.")

            page.goto(f"{site}/again")
            screen(page, "again", why="The case opens the search again.")
'''


@pytest.fixture(scope="module")
def searched(tmp_path_factory):
    """The cases of a page that asks its server while the user types, and with no action of theirs, run once."""
    root = tmp_path_factory.mktemp("search")
    for file, text in {**PROJECT, "shop/site.py": SEARCH_SITE, "checks/test_basket.py": SEARCH_JOURNEY}.items():
        (root / file).parent.mkdir(parents=True, exist_ok=True)
        (root / file).write_text(textwrap.dedent(text).lstrip("\n"))
    done = run_journeys(root)
    assert done.returncode == 0 and "2 passed" in done.stdout, done.stdout + done.stderr
    return cases_of(root)


def test_a_text_is_one_action_heard_at_its_first_key_and_holds_what_the_server_did_of_it(searched):
    _, found, typed, left = searched[0]["screens"]

    def told(screen):
        return [(cause["kind"], cause["type"], [(step["sentence"], step["count"]) for step in cause["steps"]])
                for cause in screen["before"]]

    # The field left by the click is the end of the typing: what its `change` asked is the typing's too.
    assert told(found) == [
        ("action", "input", [("The search **answers the text**.", 3), ("The search **is kept**.", 1)]),
        ("action", "click", [("The search **is run**.", 1)])]
    assert told(typed) == [("action", "input", [("The search **answers the text**.", 1)])]
    # Left on a later screen than the one it was typed on, the field says so.
    assert told(left) == [("action", "change", [("The search **is kept**.", 1)])]


def test_what_the_page_does_with_no_action_is_told_apart_from_an_opening(searched):
    opened, arrived, kept, again = searched[1]["screens"]

    assert [cause["kind"] for cause in opened["before"]] == ["open"]
    [late] = arrived["before"]
    assert (late["kind"], [event["sentence"] for event in late["events"]]) == ("page", ["A new article arrives."])
    [written] = kept["before"]
    assert (written["kind"], written["navigations"]) == ("page", ["/kept"])
    [reopened] = again["before"]
    assert (reopened["kind"], reopened["url"]) == ("open", "/again")
    assert [step["sentence"] for step in reopened["steps"]] == ["The search **opens**."]


def test_a_control_keeps_its_placeholder(searched):
    field, button = searched[0]["screens"][0]["controls"]

    assert (field["placeholder"], field["name"]) == ("Search an article", "Search an article")
    assert button["placeholder"] is None
