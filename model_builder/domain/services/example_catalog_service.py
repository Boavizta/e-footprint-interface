"""Build picker groups and resolve scenario JSON from the e-footprint catalogue."""
import json
from dataclasses import dataclass
from pathlib import Path

from efootprint.modeling_examples import (
    get_example as get_how_to_example,
    get_introductory_example,
    list_how_to_examples,
    list_how_to_guides,
    list_introductory_examples,
)

from model_builder.narrate import built

SCRATCH_ID = "scratch"
UPLOAD_ID = "upload"

# The "Start from scratch" baseline — a truly empty named System.
DEFAULT_SYSTEM_DATA_PATH = Path(__file__).resolve().parents[1] / "reference_data" / "default_system_data.json"


@dataclass(frozen=True)
class CatalogGuide:
    """A tutorial or how-to that walks through an example's scenario."""
    name: str
    doc_path: str  # e.g. "database_modeling.md"; resolved to an mkdocs URL in the presenter


@dataclass(frozen=True)
class CatalogEntry:
    id: str
    name: str
    description: str
    category: str
    icon: str | None = None  # Starting actions only.
    related_guides: tuple[CatalogGuide, ...] = ()


@dataclass(frozen=True)
class CatalogGroup:
    id: str
    title: str
    entries: tuple[CatalogEntry, ...] = ()


def _guides_by_example_id() -> dict[str, tuple[CatalogGuide, ...]]:
    """Group the library's how-to guides by the example id each one walks through."""
    guides: dict[str, tuple[CatalogGuide, ...]] = {}
    for guide in list_how_to_guides():
        if guide.example_id is not None:
            guides[guide.example_id] = guides.get(guide.example_id, ()) + (
                CatalogGuide(guide.name, guide.doc_path),)
    return guides


def build_example_catalog() -> tuple[CatalogGroup, ...]:
    """Ordered picker groups: starting actions, then one merged examples group.

    Each example card carries the documentation that uses its scenario.
    """
    guides = _guides_by_example_id()
    built("library-owned-examples#packaged-scenarios:registry-order")
    built("library-owned-examples#documentation-links:attach-links")
    introductory = tuple(
        CatalogEntry(example.id, example.name, example.description, example.category,
                     related_guides=((CatalogGuide("Tutorial", example.doc_path),) if example.doc_path else ())
                     + guides.get(example.id, ()))
        for example in list_introductory_examples()
    )
    how_to = tuple(
        CatalogEntry(t.id, t.name, t.description, t.category, related_guides=guides.get(t.id, ()))
        for t in list_how_to_examples()
    )
    scratch = (
        CatalogEntry(SCRATCH_ID, "Start from scratch",
                     "An empty model. We'll show you where to begin.", "scratch", icon="+"),
        CatalogEntry(UPLOAD_ID, "Load a json file",
                     "Open an existing model exported as .e-f.json.", "upload", icon="↥"),
    )
    built("library-owned-examples#picker-layout:start-first")
    return (
        CatalogGroup("scratch", "Start your own model", scratch),
        CatalogGroup("examples", "Examples", introductory + how_to),
    )


def get_example_system_data(example_id: str) -> dict:
    """Resolve a picker ``example_id`` to its raw serialized ``System`` dict.

    Raises ``KeyError`` for an unknown id so the adapter can map it to a 404.
    """
    if example_id == SCRATCH_ID:
        json_path = DEFAULT_SYSTEM_DATA_PATH
    else:
        built("library-owned-examples#packaged-scenarios:resolve-data")
        try:
            example = get_introductory_example(example_id)
        except KeyError:
            example = get_how_to_example(example_id)
        json_path = example.json_path

    with open(json_path, "r") as file:
        return json.load(file)
