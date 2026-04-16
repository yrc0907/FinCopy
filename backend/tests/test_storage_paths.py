import importlib
import sys
from pathlib import Path

import platformdirs


BACKEND_ROOT = Path(__file__).resolve().parents[1]


def load_app_module(monkeypatch, tmp_path: Path):
    monkeypatch.delenv("FINCOPY_DATA_DIR", raising=False)
    monkeypatch.delenv("FINCOPY_DATABASE_PATH", raising=False)
    monkeypatch.delenv("FINCAP_DATA_DIR", raising=False)
    monkeypatch.setattr(
        platformdirs,
        "user_data_dir",
        lambda appname, appauthor: str(tmp_path / f"{appname}-{appauthor}"),
    )

    if str(BACKEND_ROOT) not in sys.path:
        sys.path.insert(0, str(BACKEND_ROOT))

    for module_name in ["app", "storage_paths", "workspace_api"]:
        sys.modules.pop(module_name, None)

    return importlib.import_module("app")


def test_default_storage_uses_fincopy_specific_paths(monkeypatch, tmp_path):
    app_module = load_app_module(monkeypatch, tmp_path)

    assert app_module.APP_DATA_DIR == tmp_path / "FinCopy-FinCopy"
    assert app_module.DATABASE_PATH == app_module.APP_DATA_DIR / "fincopy.sqlite3"
