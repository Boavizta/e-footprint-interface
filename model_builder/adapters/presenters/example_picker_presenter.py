"""Present catalogue descriptions and documentation links for the picker."""
from django.conf import settings
from efootprint.utils.placeholder_resolver import resolve_placeholders

from model_builder.adapters.ai_provider import is_available
from model_builder.adapters.ui_config import CLASS_UI_CONFIG
from model_builder.domain.services import build_example_catalog
from model_builder.narrate import built

_TEXT_HANDLERS = {
    "class": lambda name: CLASS_UI_CONFIG.get(name, {}).get("label", name),
}


def _doc_url(doc_path: str) -> str:
    slug = doc_path[:-len(".md")] if doc_path.endswith(".md") else doc_path
    return f"{settings.MKDOCS_BASE_URL.rstrip('/')}/{slug}/"


def build_picker_groups() -> list[dict]:
    """Picker view model: ordered groups of cards ready for the template."""
    groups = []
    for group in build_example_catalog():
        entries = []
        for entry in group.entries:
            built("library-owned-examples#packaged-scenarios:card-metadata")
            entries.append({
                "id": entry.id,
                "name": entry.name,
                "description": resolve_placeholders(entry.description, _TEXT_HANDLERS),
                "icon": entry.icon,
                "category": entry.category,
                "guides": [{"name": guide.name, "doc_url": _doc_url(guide.doc_path)}
                           for guide in entry.related_guides],
            })
        if group.id == "scratch" and is_available():
            entries.append({"id": "ai", "name": "Start from prompt (Beta)",
                            "description": "Describe your system and review an AI-generated starting modeling.",
                            "icon": "✦", "category": "ai", "guides": []})
        groups.append({"id": group.id, "title": group.title, "entries": entries})
    return groups
