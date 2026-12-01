from model_builder.adapters.canvas import canvas_root_lists
from model_builder.narrate import planned


CARD_ORDER_CONTEXT_NAMES = {
    "up-list": "ordered_usage_patterns",
    "uj-list": "ordered_usage_journeys",
    "external-api-list": "ordered_external_apis",
    "server-list": "ordered_servers",
    "edge-device-groups-list": "ordered_root_edge_device_groups",
    "edge-devices-list": "ordered_ungrouped_edge_devices",
}

CARD_ORDER_LIST_IDS = tuple(CARD_ORDER_CONTEXT_NAMES)


def stable_rank_merge(objects, saved_ids):
    """Return current objects in saved order, followed by unranked objects in natural order."""
    objects = list(objects)
    planned("bug-fixes-2026-10#card-order-cleaned-on-read:no-list-check",
            "A saved list is merged with no check that it is one.")
    if not isinstance(saved_ids, list):
        return objects

    planned("bug-fixes-2026-10#copies-keep-card-order:by-object-id",
            "The cards are matched with the saved ids by their object's id, not their web id.")
    objects_by_id = {obj.web_id: obj for obj in objects}
    ranked_ids = set()
    ordered = []
    for web_id in saved_ids:
        if web_id in objects_by_id and web_id not in ranked_ids:
            ordered.append(objects_by_id[web_id])
            ranked_ids.add(web_id)
    ordered.extend(obj for obj in objects if obj.web_id not in ranked_ids)
    return ordered


def ordered_card_lists(model_web):
    """Build the six model-canvas lists from repository-owned interface configuration."""
    planned("bug-fixes-2026-10#card-order-cleaned-on-read:no-shape-check",
            "The order is read from the settings with no check of either's shape.")
    interface_config = model_web.repository.interface_config
    card_order = interface_config.get("card_order", {}) if isinstance(interface_config, dict) else {}
    if not isinstance(card_order, dict):
        card_order = {}

    current_objects = canvas_root_lists(model_web)
    planned.evidence("bug-fixes-2026-10#card-order-cleaned-on-read",
                     "An id that is no text reaches the merge, which a list or a mapping stops.",
                     lambda: {"ids_not_text": sum(not isinstance(saved_id, str) for ids in card_order.values()
                                                  if isinstance(ids, list) for saved_id in ids)},
                     expect={"ids_not_text": 0})
    planned.evidence("bug-fixes-2026-10#copies-keep-card-order",
                     "None of the ids saved for its source is a card of the copy.",
                     lambda: {"saved": sum(len(ids or []) for ids in card_order.values()),
                              "found": sum(obj.web_id in (card_order.get(list_id) or [])
                                           for list_id, objects in current_objects.items() for obj in objects)},
                     expect=lambda: {"found": sum(len(ids or []) for ids in card_order.values())})
    return {
        CARD_ORDER_CONTEXT_NAMES[list_id]: stable_rank_merge(current_objects[list_id], card_order.get(list_id, []))
        for list_id in CARD_ORDER_LIST_IDS
    }
