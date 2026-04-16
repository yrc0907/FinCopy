import os

import uvicorn
from app import app


def build_uvicorn_config() -> dict[str, object]:
    reload_enabled = os.getenv("FINCAP_BACKEND_RELOAD", "0") == "1"
    return {
        "app": "app:app" if reload_enabled else app,
        "host": os.getenv("FINCAP_BACKEND_HOST", "127.0.0.1"),
        "port": int(os.getenv("FINCAP_BACKEND_PORT", "8765")),
        "reload": reload_enabled,
    }


if __name__ == "__main__":
    uvicorn.run(**build_uvicorn_config())
