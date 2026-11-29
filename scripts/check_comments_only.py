#!/usr/bin/env python3
"""Whether the Python files differ from a commit by their comments and docstrings alone.

    python3 scripts/check_comments_only.py                          # every file that differs from HEAD, untracked too
    python3 scripts/check_comments_only.py --from <commit> <file>…

A file is read as it stands on disk, staged or not. Each gets a verdict, with the first difference when it has
more, and the command then exits with 1. A file that is new, gone, of another mode or that cannot be read has more.

Two versions are compared line by line, as written, once the comments, the docstrings and the blank lines are
set aside. So a line may move up or down, and its indentation, its spacing or where it is broken may not change.
A docstring is the first statement of a module, a class or a function, when it is a string. It can be added,
reworded or deleted, unless it is the whole body of its class or function: it can then only be reworded, since
the ``pass`` Python needs in its place is code. Any other string is code, those of a ``narrate`` call included.

What a tool reads is code too, and stays as written:

- a comment that holds a directive (``TOOL_COMMENT``), whole; a shebang and an encoding line;
- a ``# @planned`` comment, with the comment lines right under it, which continue it, and the blank line that
  would part it from what it stands on (``comprehension_harness/plan.ts``);
- a test whose ``@titled`` or ``@reproduces`` title carries a plan's tag, from its ``def`` down: an approval can
  hold a hash of those lines (``body_hash`` of ``comprehension_harness/python/titles.py``);
- the lines from the ``def`` of a planned shell to its first statement: the source index gives them as its
  signature;
- the docstring of a class under ``@narrative``, whose first paragraph is the summary of its page. That of a class
  under ``@journey`` is held too, and no tool reads it today;
- every docstring of a file that reads ``__doc__``, as a script does for its help.

Python only: a template, a script or a stylesheet is not read. Standard library only.
"""
import argparse
import ast
import io
import os
import re
import subprocess
import sys
import tokenize
from itertools import zip_longest
from pathlib import Path

TOOL_COMMENT = re.compile(r"#\s*(?:type:|(?:noqa|pragma|pylint|fmt|isort|ruff|flake8|mypy|pyright|nosec)\b)", re.I)
ENCODING = re.compile(r"[ \t\f]*#.*?coding[:=]")
PLANNED_COMMENT = re.compile(r"(?:^|\s)#\s*@planned\b")
TAGGED_TITLE = re.compile(r"\b(?:titled|reproduces)\(['\"][a-z0-9-]+#[a-z0-9-]+:")
SHELL = re.compile(r"raise NotImplementedError\(['\"]planned: ")
DECLARATION = re.compile(r"\b(?:narrative|journey)\b")
FUNCTIONS = (ast.FunctionDef, ast.AsyncFunctionDef)
ABSENT = "000000"


def rows_of(node) -> range:
    return range(node.lineno, node.end_lineno + 1)


def rows_a_tool_reads(tree: ast.Module, lines: list[str]) -> set[int]:
    """The lines that stay as written, comments, docstrings and blank lines included."""
    rows = set()
    for row, line in enumerate(lines, start=1):
        if (row == 1 and line.startswith("#!")) or (row <= 2 and ENCODING.match(line)):
            rows.add(row)
        if PLANNED_COMMENT.search(line):
            rows.add(row)
            while row < len(lines) and lines[row].lstrip().startswith("#"):
                row += 1
                rows.add(row)
            if row < len(lines) and not lines[row].strip():
                rows.add(row + 1)
    reads_docstrings = any("__doc__" in (getattr(node, "id", None), getattr(node, "attr", None))
                           for node in ast.walk(tree))
    for node in ast.walk(tree):
        decorators = [ast.unparse(decorator).split("(")[0] for decorator in getattr(node, "decorator_list", [])]
        declares = isinstance(node, ast.ClassDef) and any(map(DECLARATION.search, decorators))
        if docstring_of(node) and (reads_docstrings or declares):
            rows.update(rows_of(node.body[0]))
        if isinstance(node, FUNCTIONS):
            if any(TAGGED_TITLE.search(ast.unparse(decorator)) for decorator in node.decorator_list):
                rows.update(rows_of(node))
            if any(SHELL.match(ast.unparse(statement)) for statement in node.body):
                rows.update(range(node.lineno, node.body[0].lineno))
    return rows


def docstring_of(node) -> ast.Expr | None:
    has_docstring = isinstance(node, (ast.Module, ast.ClassDef, *FUNCTIONS)) and \
        ast.get_docstring(node, clean=False) is not None
    return node.body[0] if has_docstring else None


def code_lines(text: str) -> list[tuple[int, str]]:
    """The code of a file: each line that holds some, with its number."""
    tree, lines = ast.parse(text), text.split("\n")
    tokens = list(tokenize.generate_tokens(io.StringIO(text).readline))
    as_written = rows_a_tool_reads(tree, lines)

    def position(row: int, offset: int) -> tuple[int, int]:
        # `ast` counts a column in bytes, `tokenize` in characters.
        return row, len(lines[row - 1].encode()[:offset].decode())

    docstrings = []
    for node in ast.walk(tree):
        docstring = docstring_of(node)
        if docstring and as_written.isdisjoint(rows_of(docstring)):
            docstrings.append((position(docstring.lineno, docstring.col_offset),
                               position(docstring.end_lineno, docstring.end_col_offset)))

    # A line that ends inside a string is content up to its last space, and a blank one is content too.
    opened = []
    for token in tokens:
        kind = tokenize.tok_name[token.type]
        if kind.endswith("STRING_START"):
            opened.append(token.start[0])
        elif kind.endswith("STRING_END"):
            as_written.update(range(opened.pop(), token.end[0]))
        elif kind == "STRING" and not any(start <= token.start < end for start, end in docstrings):
            as_written.update(range(token.start[0], token.end[0]))

    for token in tokens:
        row, column = token.start
        if token.type == tokenize.COMMENT and row not in as_written and not TOOL_COMMENT.search(token.string):
            lines[row - 1] = lines[row - 1][:column]
    for (row, column), (end_row, end_column) in docstrings:
        lines[row - 1] = lines[row - 1][:column] + lines[end_row - 1][end_column:]
        lines[row:end_row] = [""] * (end_row - row)

    code = []
    for row, line in enumerate(lines, start=1):
        line = line if row in as_written else line.rstrip()
        # A blank line after a backslash ends a statement.
        if line or row in as_written or (code and code[-1][1].endswith("\\")):
            code.append((row, line))
    return code


def read(data: bytes) -> list[tuple[int, str]]:
    if b"\r" in data:
        raise ValueError("it holds a carriage return, which this check does not compare")
    return code_lines(data.decode())


def difference(before: bytes, after: bytes) -> str | None:
    """The first difference between two versions of a file that is more than comments and docstrings."""
    try:
        pairs = zip_longest(read(before), read(after), fillvalue=(None, None))
    except (SyntaxError, ValueError, tokenize.TokenError) as error:
        return f"cannot be read: {error}"
    for (old_row, old), (new_row, new) in pairs:
        if old != new:
            said = [f"    {sign} {'end of file' if row is None else f'{row}: {line}'}"
                    for sign, row, line in (("-", old_row, old), ("+", new_row, new))]
            return "\n".join(["first difference:", *said])
    return None


def git(*arguments: str, cwd: Path | None = None) -> bytes:
    return subprocess.run(["git", *arguments], cwd=cwd, check=True, stdout=subprocess.PIPE).stdout


def listed(output: bytes) -> list[str]:
    return os.fsdecode(output).split("\0")[:-1]


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Whether the Python files differ from a commit by their comments and docstrings alone.")
    parser.add_argument("--from", dest="commit", default="HEAD", help="the commit to compare with, HEAD by default")
    parser.add_argument("files", nargs="*", help="the files to compare, by default every .py file that differs")
    asked = parser.parse_args()

    try:
        root = Path(os.fsdecode(git("rev-parse", "--show-toplevel")).removesuffix("\n"))
        commit = git("rev-parse", "--verify", f"{asked.commit}^{{commit}}").decode().strip()
        files = [Path(file).resolve().relative_to(root.resolve()).as_posix() for file in asked.files]
    except (subprocess.CalledProcessError, ValueError) as error:
        parser.error(str(error))
    if not all(file.endswith(".py") for file in files):
        parser.error("it compares Python files alone")

    where = ["--", *(f":(literal){file}" for file in files)] if files else ["--", "*.py"]
    modes = {file: (ABSENT, "untracked") for file in
             listed(git("ls-files", "--others", "--exclude-standard", "-z", *where, cwd=root))}
    raw = listed(git("diff", "--raw", "--no-renames", "-z", commit, *where, cwd=root))
    modes.update({file: tuple(entry[1:].split()[:2]) for entry, file in zip(raw[::2], raw[1::2])})
    unknown = set(files) - set(modes) - set(listed(git("ls-files", "-z", *where, cwd=root)))
    if unknown:
        parser.error(f"git knows no such file, or ignores it: {', '.join(sorted(unknown))}")

    has_more = False
    for file in sorted(set(files) | set(modes)):
        before, after = modes.get(file, (None, None))
        if before is None:
            print(f"unchanged      {file}")
            continue
        if before == after:
            more = difference(git("cat-file", "blob", f"{commit}:{file}", cwd=root), (root / file).read_bytes())
        else:
            more = "is new" if before == ABSENT else "is gone" if after == ABSENT else f"mode {before}, now {after}"
        has_more = has_more or more is not None
        print(f"comments only  {file}" if more is None else f"MORE           {file} — {more}")
    if not files and not modes:
        print(f"no Python file differs from {asked.commit}")
    return int(has_more)


if __name__ == "__main__":
    sys.exit(main())
