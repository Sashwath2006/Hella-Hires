import json
from typing import Optional
from .hellahire_schemas import DAR3
from .hellahire_config import AUTOSAVE_PATH

# ==============================
# ---------- UTIL --------------
# ==============================

def autosave_dar(dar: DAR3) -> None:
    try:
        AUTOSAVE_PATH.write_text(dar.model_dump_json(indent=2), encoding="utf-8")
    except Exception:
        pass

def try_recover() -> Optional[DAR3]:
    if AUTOSAVE_PATH.exists():
        try:
            data = json.loads(AUTOSAVE_PATH.read_text(encoding="utf-8"))
            return DAR3(**data)
        except Exception:
            return None
    return None