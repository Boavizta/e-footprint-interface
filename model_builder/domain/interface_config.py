"""Normalize repository-owned interface settings independently of version migrations."""

from model_builder.domain.services.simplified_inputs import normalize_definition
from model_builder.narrate import planned


def normalize_interface_config(config: dict) -> dict:
    """Add optional definition defaults on every read, including current-version files."""
    config = dict(config)
    config["simplified_inputs"] = normalize_definition(config.get("simplified_inputs"))
    planned("bug-fixes-2026-10#card-order-cleaned-on-read:cleaned-on-read",
            "A card order, where there is one, is replaced by what `_clean_card_order` keeps of it.")
    return config


def _clean_card_order(card_order) -> dict:
    planned("bug-fixes-2026-10#card-order-cleaned-on-read:clean",
            "Keeps a mapping's lists, and their text ids; an order that is no mapping becomes an empty one.")
    raise NotImplementedError("planned: bug-fixes-2026-10#card-order-cleaned-on-read")
