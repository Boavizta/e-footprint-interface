"""Registry of introductory modeling examples owned by the interface.

These are ready-to-mutate example {class:System}s shown in the first-run example
picker. Interface-owned serialized snapshots live next to this file as
``<id>.json`` and are (re)generated from the Python scenario constructors in
``scripts/intro_example_scenarios/`` via ``scripts/build_intro_examples.py``.
The e-commerce snapshot is library-owned and referenced from
``efootprint.modeling_examples`` so docs and interface cannot drift.

``IntroExample`` mirrors the library's ``HowToExample`` so the catalog service
can merge both into a single picker. ``showcased_concepts`` are display-only
metadata tokens: each is either a ``{class:X}`` token (resolved against the
efootprint class set, just like the SSOT placeholder handlers) or a key of the
closed ``CONCEPTS`` mapping below, for concepts that map to no single class.
"""
from dataclasses import dataclass
from pathlib import Path

from efootprint.all_classes_in_order import ALL_EFOOTPRINT_CLASSES_DICT
from efootprint.modeling_examples import get_introductory_example

HERE = Path(__file__).parent
CATEGORY = "introductory"


@dataclass(frozen=True)
class Concept:
    """A picker concept chip that maps to no single efootprint class."""
    label: str
    help_class: str | None = None  # optional {class:X} to open in the help drawer


# Closed set of concept tokens. Tokens that *do* map to a class are written as
# ``{class:X}`` in ``showcased_concepts`` instead of being listed here.
CONCEPTS: dict[str, Concept] = {
    "web_service": Concept("Web service"),
    "database": Concept("Database", help_class="Storage"),
    "llm_inference": Concept("LLM inference"),
    "edge_computing": Concept("Edge computing"),
    "connected_sensors": Concept("Connected sensors", help_class="EdgeComputer"),
    "sensor_uploads": Concept("Sensor uploads", help_class="RecurrentServerNeed"),
    "analysis_dashboard": Concept("Analysis dashboard"),
}

_CLASS_TOKEN_PREFIX = "{class:"
_CLASS_TOKEN_SUFFIX = "}"


@dataclass(frozen=True)
class IntroExample:
    id: str
    name: str
    description: str
    icon: str
    showcased_concepts: tuple[str, ...]
    json_path: Path
    category: str = CATEGORY


def resolve_concept_token(token: str) -> str:
    """Validate a ``showcased_concepts`` token and return its resolved value.

    Returns the bare class name for a ``{class:X}`` token and the concept label
    for a ``CONCEPTS`` key. This is domain-level validation, not display: the
    human-facing chip label (the class UI label, mirroring the help-drawer links)
    is resolved in the presentation layer, which alone owns ``CLASS_UI_CONFIG``.
    Raises ``ValueError`` for an unknown class or concept key, so the registry
    consistency test fails loudly on drift.
    """
    if token.startswith(_CLASS_TOKEN_PREFIX) and token.endswith(_CLASS_TOKEN_SUFFIX):
        class_name = token[len(_CLASS_TOKEN_PREFIX):-len(_CLASS_TOKEN_SUFFIX)]
        if class_name not in ALL_EFOOTPRINT_CLASSES_DICT:
            raise ValueError(f"Unknown class in showcased_concepts token: {token!r}")
        return class_name
    concept = CONCEPTS.get(token)
    if concept is None:
        raise ValueError(f"Unknown showcased_concepts token: {token!r}")
    return concept.label


# @planned.remove library-owned-examples#packaged-scenarios Retire this registry, its snapshots and authoring scripts in favor of the library catalogue.
INTRO_EXAMPLES: tuple[IntroExample, ...] = (
    IntroExample(
        id="ecommerce",
        name="Classical e-commerce",
        description="A shopping journey served by a web application server calling a database server.",
        icon="🛒",
        showcased_concepts=("web_service", "{class:BoaviztaCloudServer}", "database"),
        json_path=get_introductory_example("ecommerce").json_path,
    ),
    IntroExample(
        id="ai_chatbot",
        name="AI chatbot",
        description="A chatbot served by a web app that routes simple and complex prompts to small and large LLM APIs.",
        icon="🤖",
        showcased_concepts=("web_service", "llm_inference", "{class:ExternalAPI}", "{class:BoaviztaCloudServer}"),
        json_path=HERE / "ai_chatbot.json",
    ),
    IntroExample(
        id="genai_video",
        name="GenAI marketing video",
        description="A marketing team produces a short social-media video with generative-AI video "
                    "providers: writing prompts, exploring drafts, generating final clips, editing "
                    "locally, and publishing to a CDN. No web service of their own.",
        icon="🎬",
        showcased_concepts=("{class:EcoLogitsVideoGenExternalAPI}", "llm_inference", "{class:BoaviztaCloudServer}"),
        json_path=HERE / "genai_video.json",
    ),
    IntroExample(
        id="iot_industrial",
        name="Industrial IoT",
        description="Factory sensors send readings to a server, and analysts use a dashboard to review "
                    "that server data.",
        icon="📟",
        showcased_concepts=("connected_sensors", "sensor_uploads", "analysis_dashboard", "{class:BoaviztaCloudServer}"),
        json_path=HERE / "iot_industrial.json",
    ),
)
