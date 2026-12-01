"""What opening a file does when the card order saved in it is malformed."""
import json

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile

from comprehension_harness.python.declare import reproduces

MALFORMED_ORDERS = {
    "no mapping": [], "nothing": None, "a text for a list": {"uj-list": "x"}, "nothing for a list": {"uj-list": None},
    "a number for an id": {"uj-list": [1]}, "a list for an id": {"uj-list": [["x"]]},
    "a mapping for an id": {"uj-list": [{}]},
}


@reproduces("bug-fixes-2026-10#card-order-cleaned-on-read: a file whose saved card order is malformed opens, and its "
            "page reloads")
@pytest.mark.django_db
def test_a_file_whose_saved_card_order_is_malformed_opens(client, minimal_system_data):
    seen = {}
    for name, card_order in MALFORMED_ORDERS.items():
        session = client.__class__(raise_request_exception=False)
        document = {**minimal_system_data, "interface_config": {"card_order": card_order}}
        file = SimpleUploadedFile("model.e-f.json", json.dumps(document).encode())
        opened = session.post("/model_builder/upload-json/", {"import-json-input": file}, follow=True)
        seen[name] = [opened.status_code, session.get("/model_builder/").status_code]

    assert seen == {name: [200, 200] for name in MALFORMED_ORDERS}
