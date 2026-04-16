import os
from pathlib import Path

from platformdirs import user_data_dir


def resolve_app_data_dir() -> Path:
    configured_path = (
        os.getenv("FINCOPY_DATA_DIR", "").strip()
        or os.getenv("FINCAP_DATA_DIR", "").strip()
    )

    if configured_path:
        return Path(configured_path)

    return Path(user_data_dir("FinCopy", "FinCopy"))


def resolve_database_path(app_data_dir: Path | None = None) -> Path:
    configured_path = (
        os.getenv("FINCOPY_DATABASE_PATH", "").strip()
        or os.getenv("FINCAP_DATABASE_PATH", "").strip()
    )

    if configured_path:
        return Path(configured_path)

    root = app_data_dir or resolve_app_data_dir()
    return root / "fincopy.sqlite3"


def resolve_videos_dir(app_data_dir: Path | None = None) -> Path:
    root = app_data_dir or resolve_app_data_dir()
    return root / "videos"
