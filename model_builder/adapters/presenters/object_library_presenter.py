"""The Object library panel's view model: the library's file, then its servers and edge devices by kind."""
from typing import Any, Dict, Optional, Tuple

from model_builder.narrate import planned


def library_panel_context(object_library: Optional[Tuple[str, Dict[str, Any]]]) -> dict:
    """The panel's context for a slot's library, or for no library."""
    planned("object-library-picking#library-panel:context",
            "Gives the file name, then servers and edge devices, each kind counted, entries by name with their "
            "values, parts and sources.")
    raise NotImplementedError("planned: object-library-picking#library-panel")
