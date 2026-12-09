"""The comments-only check (`scripts/check_comments_only.py`): what it sets aside, and what it holds as code."""
import subprocess
import sys
from pathlib import Path
from textwrap import dedent

import pytest

from scripts.check_comments_only import difference

SCRIPT = Path(__file__).parents[2] / "scripts/check_comments_only.py"


def compared(before: str, after: str) -> str | None:
    return difference(dedent(before).encode(), dedent(after).encode())


FUNCTION = '''\
    def total(rows):
        """Adds the rows up."""
        # Rows without an amount count for nothing.
        kept = [row for row in rows if row]  # none is dropped twice

        return sum(kept)
    '''


@pytest.mark.parametrize("after", [
    FUNCTION.replace("Rows without", "Empty rows without"),
    FUNCTION.replace("  # none is dropped twice", ""),
    FUNCTION.replace("        # Rows without an amount count for nothing.\n", ""),
    FUNCTION.replace("return", "# The sum.\n\n        # Over two paragraphs.\n        return"),
    FUNCTION.replace("\n\n", "\n"),
    "# Sums.\n\n" + dedent(FUNCTION),
    FUNCTION.replace("Adds the rows up.", "Adds.\n\n        The rows, é included.\n        "),
    FUNCTION.replace('        """Adds the rows up."""\n', ""),
    '    """Sums."""\n' + FUNCTION,
])
def test_comments_docstrings_and_blank_lines_are_set_aside(after):
    assert compared(FUNCTION, after) is None
    assert compared(after, FUNCTION) is None


@pytest.mark.parametrize("before, after", [
    ("x = 1", "x = 2"),
    ("x = 1", "x  =  1"),
    ("x = [1, 2]", "x = [1,\n     2]"),
    ("x = [1,\n     2]", "x = [1,\n  2]"),
    ("if a:\n    b()\nc()", "if a:\n    b()\n    c()"),
    ("if a:\n    b()", "if a:\n  b()"),
    ("if a:\n    b()", "if a:\n\tb()"),
    ("a()\nb()", "b()\na()"),
    ("a()", "a()\nb()"),
    ("x = 1 \\\n\n-y", "x = 1 \\\n-y"),  # the blank line ended the statement
])
def test_code_its_indentation_and_its_spacing_are_compared(before, after):
    assert "first difference" in compared(before, after)
    assert "first difference" in compared(after, before)


@pytest.mark.parametrize("before, after", [
    ('x = "# one"', 'x = "# two"'),
    ('x = f"""{y}\n\n# one"""', 'x = f"""{y}\n# one"""'),
    ('x = f"""{y}\n# one"""', 'x = f"""{y}\n# two"""'),
    ('x = """a\n\nb"""', 'x = """a\nb"""'),
    ('x = """a \nb"""', 'x = """a\nb"""'),
    ('x = 1\n"""A string that is no docstring."""', 'x = 1\n"""Another."""'),
    ('def f():\n    """One."""\n    "Two."\n    g()', 'def f():\n    "Two."\n    g()'),
    ('"""One."""; x = """a\n\nb"""', '"""One."""; x = """a\nb"""'),
    ('def f():\n    narrate("One.")', 'def f():\n    narrate("Two.")'),
    ('def f():\n    event("One "\n          "two.")', 'def f():\n    event("One "\n          "three.")'),
    ('planned("a#b:c", "One.")', 'planned("a#b:c", "Two.")'),
    ('planned.evidence("a#b", "One.")', 'planned.evidence("a#b", "Two.")'),
    ('built("a#b:c")', 'built("a#b:d")'),
])
def test_a_string_that_is_no_docstring_is_code(before, after):
    assert "first difference" in compared(before, after)


def test_a_docstring_that_is_a_whole_body_can_only_be_reworded():
    alone = 'class Refused(Exception):\n    """One."""\n'
    assert compared(alone, 'class Refused(Exception):\n    """Two.\n\n    More."""  # why\n') is None
    assert "first difference" in compared(alone, "class Refused(Exception):\n    pass\n")
    assert "first difference" in compared("def f():\n    pass\n", 'def f():\n    """One."""\n')
    assert "cannot be read" in compared(alone, "class Refused(Exception):\n")
    # With a statement beside it, or in a module, which can be empty, it is no body of its own.
    assert compared('def f():\n    """One."""\n    pass\n', "def f():\n    pass\n") is None
    assert compared('"""One."""\n', "") is None


def test_a_docstring_in_parentheses_goes_whole():
    in_two = 'def f(é="é"):\n    ("One "  # a first part\n     "two.")\n    g()\n'
    assert compared(in_two, 'def f(é="é"):\n    g()\n') is None


def test_a_directive_after_a_docstring_stays_when_the_docstring_is_reworded():
    assert compared('"""Été."""  # noqa: D400\n', '"""Summer.\n"""  # noqa: D400\n') is None
    assert "first difference" in compared('"""Été."""  # noqa: D400\n', '"""Été."""\n')


@pytest.mark.parametrize("directive", [
    "# type: ignore[attr-defined]", "# noqa: E402", "#noqa", "# pragma: no cover - a wrapper", "# PRAGMA: NO COVER",
    "# pylint: disable=C0114", "# fmt: off", "# isort: skip", "# ruff: noqa", "# a reason  # noqa: E731",
])
def test_a_comment_that_holds_a_directive_is_code(directive):
    for line in (f"x = 1  {directive}\n", f"{directive}\nx = 1\n"):
        assert "first difference" in compared(line, "x = 1\n")
        assert "first difference" in compared("x = 1\n", line)
        assert "first difference" in compared(line, line.replace(directive, f"{directive} more"))


def test_a_shebang_and_an_encoding_line_are_code_where_python_reads_them():
    head = "#!/usr/bin/env python3\n# -*- coding: utf-8 -*-\nx = 1\n"
    assert "first difference" in compared(head, head.replace("python3", "python"))
    assert "first difference" in compared(head, head.replace("utf-8", "ascii"))
    assert "first difference" in compared(head, "\n" + head)
    # Lower down it is a comment like another, and becomes an encoding line when the lines above it go.
    assert compared("\n\n# coding: one\n", "\n\n# coding: two\n") is None
    assert "first difference" in compared("\n\n# coding: one\n", "# coding: one\n")


# A string a line: the harness reads a line that opens with such a comment as a plan's, even inside a string.
PLANNED = ("import shop\n\n"
           "# The cases of a card.\n"
           "# @planned gift-cards#card the case covers\n"
           "# a card already spent\n\n"
           "# Another comment.\n"
           "def test_card():  # spent\n"
           "    assert shop.card()\n")


def test_a_planned_comment_is_code_with_the_lines_that_continue_it():
    for old, new in [("the case covers", "the case holds"), ("already spent", "never spent"),
                     ("@planned gift", "@planned.remove gift"), ("# a card already spent\n", ""),
                     ("already spent\n", "already spent\n# and refunded\n"), ("spent\n\n", "spent\n")]:
        assert "first difference" in compared(PLANNED, PLANNED.replace(old, new)), new
    for old, new in [("The cases", "Cases"), ("Another comment", "More"), ("  # spent", "")]:
        assert compared(PLANNED, PLANNED.replace(old, new)) is None, new
    # It stands on the line right below it, and a blank line between the two parts them.
    standing = "# @planned gift-cards#card the case covers a spent card\ndef test_card():\n    assert shop.card()\n"
    assert "first difference" in compared(standing, standing.replace("\ndef", "\n\ndef"))
    in_a_docstring = '"""Cards.\n\n# @planned gift-cards#card the case covers a spent card\n"""\n'
    assert "first difference" in compared(in_a_docstring, in_a_docstring.replace("a spent", "another"))


@pytest.mark.parametrize("title, is_read", [
    ('titled("gift-cards#card: "\n        "a card is spent once")', True),
    ('reproduces("gift-cards#card: a card is spent once [spent-once]")', True),
    ('titled("a card is spent once")', False),
])
def test_a_test_titled_by_a_plan_is_code_from_its_def_down(title, is_read):
    test = f'@{title}\n# Two visits.\ndef test_card():\n    """Spends it."""\n\n    # The first.\n    assert spend()\n'
    for old, new in [("Spends it.", "Spends."), ("The first", "One"), ("\n\n", "\n")]:
        assert (compared(test, test.replace(old, new)) is not None) is is_read, new
    assert compared(test, test.replace("Two visits", "Visits")) is None


def test_the_signature_of_a_planned_shell_is_code():
    shell = ('def spend(\n    card,  # the card\n):\n    # Once.\n    planned("gift-cards#card:spend", "Spends it.")\n'
             '    # Later.\n    raise NotImplementedError("planned: gift-cards#card")\n')
    assert "first difference" in compared(shell, shell.replace("the card", "a card"))
    assert "first difference" in compared(shell, shell.replace("    # Once.\n", ""))
    assert compared(shell, shell.replace("    # Later.\n", "")) is None
    written = shell.replace("planned: ", "")
    assert compared(written, written.replace("the card", "a card")) is None


@pytest.mark.parametrize("decorator, is_read", [
    ('@narrative("A card is spent")', True), ('@narrative("A card is spent", rides_on=("A card is bought",))', True),
    ('@journey("Spend a card", who="a buyer")', True), ("@dataclass", False), ('@labelled("a narrative")', False),
])
def test_the_docstring_of_a_narrative_or_journey_class_is_code(decorator, is_read):
    declared = f'{decorator}\nclass TestCard:\n    """A card is spent."""\n    # Once.\n    def test_one(self):\n' \
               f'        """One."""\n        assert spend()\n'
    assert (compared(declared, declared.replace("is spent.", "goes.")) is not None) is is_read
    assert compared(declared, declared.replace("Once", "Twice").replace("One", "Two")) is None


@pytest.mark.parametrize("reader", ["print(__doc__)", "print(total.__doc__)"])
def test_the_docstrings_of_a_file_that_reads_doc_are_code(reader):
    text = dedent(FUNCTION) + reader + "\n"
    assert "first difference" in compared(text, text.replace("Adds the", "Sums the"))
    assert compared(text, text.replace("Rows without", "Those without")) is None


def test_the_first_difference_names_both_lines():
    assert compared("# One.\nx = 1\ny = 1\n", "x = 1\ny =  1\n") == "first difference:\n    - 3: y = 1\n    + 2: y =  1"
    assert compared("x = 1\n", "x = 1\ny = 1\n") == "first difference:\n    - end of file\n    + 2: y = 1"


@pytest.mark.parametrize("data", [b"x = (\n", b"x = 1\r\n", b"x = '\xff'\n", b"\xef\xbb\xbfx = 1\n"])
def test_a_file_that_cannot_be_read_has_more(data):
    assert "cannot be read" in difference(b"x = 1\n", data)
    assert "cannot be read" in difference(data, b"x = 1\n")


@pytest.fixture
def repository(tmp_path):
    def git(*arguments: str) -> None:
        subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@example.org", "-c", "core.hooksPath=/dev/null",
                        "-c", "commit.gpgsign=false", *arguments], cwd=tmp_path, check=True, capture_output=True)

    git("init", "-q")
    (tmp_path / "shop").mkdir()
    (tmp_path / "shop/été.py").write_text("# One.\nx = 1\n")
    (tmp_path / "cart.py").write_text("# One.\ny = 1\n")
    (tmp_path / "page.html").write_text("<p>\n")
    (tmp_path / ".gitignore").write_text("ignored.py\n")
    git("add", ".")
    git("commit", "-q", "-m", "start")
    return tmp_path, git


def run(folder: Path, *arguments: str) -> tuple[int, list[str]]:
    done = subprocess.run([sys.executable, str(SCRIPT), *arguments], cwd=folder, capture_output=True, text=True,
                          encoding="utf-8")
    return done.returncode, (done.stdout or done.stderr).splitlines()


def test_every_python_file_that_differs_is_compared(repository):
    root, git = repository
    assert run(root) == (0, ["no Python file differs from HEAD"])

    (root / "shop/été.py").write_text("# Two.\nx = 1\n")
    (root / "page.html").write_text("<div>\n")
    (root / "ignored.py").write_text("z = 1\n")
    git("add", "page.html")
    assert run(root / "shop") == (0, ["comments only  shop/été.py"])

    (root / "cart.py").write_text("y = 2\n")
    git("add", "cart.py")
    (root / "shop/new.py").write_text("# One.\n")
    assert run(root) == (1, ["MORE           cart.py — first difference:", "    - 2: y = 1", "    + 1: y = 2",
                             "MORE           shop/new.py — is new", "comments only  shop/été.py"])


def test_a_file_moved_gone_or_of_another_mode_has_more(repository):
    root, git = repository
    git("mv", "cart.py", "basket.py")
    assert run(root) == (1, ["MORE           basket.py — is new", "MORE           cart.py — is gone"])
    git("mv", "basket.py", "cart.py")
    (root / "cart.py").unlink()
    (root / "shop/été.py").chmod(0o755)
    assert run(root) == (1, ["MORE           cart.py — is gone", "MORE           shop/été.py — mode 100644, now 100755"])


def test_named_files_alone_are_compared_from_the_folder_the_command_runs_in(repository):
    root, _ = repository
    (root / "cart.py").write_text("y = 2\n")
    assert run(root / "shop", "été.py") == (0, ["unchanged      shop/été.py"])
    assert run(root / "shop", "../cart.py")[0] == 1


def test_from_names_the_commit_to_compare_with(repository):
    root, git = repository
    (root / "cart.py").write_text("y = 2\n")
    git("commit", "-q", "-a", "-m", "code")
    (root / "cart.py").write_text("# Two.\ny = 2\n")
    assert run(root) == (0, ["comments only  cart.py"])
    assert run(root, "--from", "HEAD~1")[0] == 1


@pytest.mark.parametrize("arguments, said", [
    (["page.html"], "Python files alone"), (["absent.py"], "git knows no such file"),
    (["ignored.py"], "or ignores it"), (["--from", "no-such-commit"], "no-such-commit"),
])
def test_what_cannot_be_compared_is_refused(repository, arguments, said):
    root, _ = repository
    (root / "ignored.py").write_text("z = 1\n")
    code, lines = run(root, *arguments)
    assert code == 2 and said in "\n".join(lines)
