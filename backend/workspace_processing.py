import json
import sqlite3
from typing import Any


DEFAULT_OCR_REGION = {
    "x": 0.16,
    "y": 0.76,
    "width": 0.68,
    "height": 0.14,
}


def ensure_column(
    connection: sqlite3.Connection,
    table_name: str,
    column_name: str,
    definition: str,
) -> None:
    columns = connection.execute(f"PRAGMA table_info({table_name})").fetchall()
    existing = {row[1] for row in columns}

    if column_name not in existing:
        connection.execute(f"ALTER TABLE {table_name} ADD COLUMN {column_name} {definition}")


def init_workspace_processing_database(connection: sqlite3.Connection) -> None:
    connection.execute(
        """
        CREATE TABLE IF NOT EXISTS project_processing_settings (
            project_id TEXT PRIMARY KEY,
            ocr_enabled INTEGER NOT NULL DEFAULT 0,
            asr_enabled INTEGER NOT NULL DEFAULT 0,
            prefer_cuda INTEGER NOT NULL DEFAULT 1,
            ocr_region_json TEXT NOT NULL,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL
        )
        """
    )
    ensure_column(connection, "project_scenes", "ocr_text", "TEXT NOT NULL DEFAULT ''")
    ensure_column(connection, "project_scenes", "asr_text", "TEXT NOT NULL DEFAULT ''")
    ensure_column(connection, "project_scenes", "audio_rhythm", "TEXT NOT NULL DEFAULT ''")
    ensure_column(connection, "project_scenes", "audio_mood", "TEXT NOT NULL DEFAULT ''")


def normalize_ocr_region(region: dict[str, Any] | None) -> dict[str, float]:
    if not isinstance(region, dict):
        return dict(DEFAULT_OCR_REGION)

    try:
        x = float(region.get("x", DEFAULT_OCR_REGION["x"]))
        y = float(region.get("y", DEFAULT_OCR_REGION["y"]))
        width = float(region.get("width", DEFAULT_OCR_REGION["width"]))
        height = float(region.get("height", DEFAULT_OCR_REGION["height"]))
    except (TypeError, ValueError):
        return dict(DEFAULT_OCR_REGION)

    x = min(max(0.0, x), 0.98)
    y = min(max(0.0, y), 0.98)
    width = min(max(0.02, width), 1.0 - x)
    height = min(max(0.02, height), 1.0 - y)

    return {
        "x": round(x, 4),
        "y": round(y, 4),
        "width": round(width, 4),
        "height": round(height, 4),
    }


def build_default_processing_settings() -> dict[str, Any]:
    return {
        "ocrEnabled": False,
        "asrEnabled": False,
        "preferCuda": True,
        "ocrRegion": dict(DEFAULT_OCR_REGION),
    }


def load_processing_settings(connection: sqlite3.Connection, project_id: str) -> dict[str, Any]:
    row = connection.execute(
        """
        SELECT *
        FROM project_processing_settings
        WHERE project_id = ?
        """,
        (project_id,),
    ).fetchone()

    if row is None:
        return build_default_processing_settings()

    try:
        ocr_region = normalize_ocr_region(json.loads(row["ocr_region_json"]))
    except json.JSONDecodeError:
        ocr_region = dict(DEFAULT_OCR_REGION)

    return {
        "ocrEnabled": bool(row["ocr_enabled"]),
        "asrEnabled": bool(row["asr_enabled"]),
        "preferCuda": bool(row["prefer_cuda"]),
        "ocrRegion": ocr_region,
    }


def upsert_processing_settings(
    connection: sqlite3.Connection,
    project_id: str,
    payload: dict[str, Any],
    now: int,
) -> dict[str, Any]:
    defaults = build_default_processing_settings()
    settings = {
        "ocrEnabled": bool(payload.get("ocrEnabled", defaults["ocrEnabled"])),
        "asrEnabled": bool(payload.get("asrEnabled", defaults["asrEnabled"])),
        "preferCuda": bool(payload.get("preferCuda", defaults["preferCuda"])),
        "ocrRegion": normalize_ocr_region(payload.get("ocrRegion")),
    }
    existing = connection.execute(
        "SELECT project_id FROM project_processing_settings WHERE project_id = ?",
        (project_id,),
    ).fetchone()

    if existing is None:
        connection.execute(
            """
            INSERT INTO project_processing_settings (
                project_id, ocr_enabled, asr_enabled, prefer_cuda, ocr_region_json, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                project_id,
                int(settings["ocrEnabled"]),
                int(settings["asrEnabled"]),
                int(settings["preferCuda"]),
                json.dumps(settings["ocrRegion"]),
                now,
                now,
            ),
        )
    else:
        connection.execute(
            """
            UPDATE project_processing_settings
            SET ocr_enabled = ?, asr_enabled = ?, prefer_cuda = ?, ocr_region_json = ?, updated_at = ?
            WHERE project_id = ?
            """,
            (
                int(settings["ocrEnabled"]),
                int(settings["asrEnabled"]),
                int(settings["preferCuda"]),
                json.dumps(settings["ocrRegion"]),
                now,
                project_id,
            ),
        )

    return settings


def get_processing_runtime(prefer_cuda: bool) -> dict[str, Any]:
    cuda_available = False

    try:
        import torch

        cuda_available = bool(torch.cuda.is_available())
    except Exception:
        cuda_available = False

    active_device = "cuda" if prefer_cuda and cuda_available else "cpu"
    warning = ""

    if prefer_cuda and not cuda_available:
        warning = "CUDA unavailable. Falling back to CPU."

    return {
        "cudaAvailable": cuda_available,
        "activeDevice": active_device,
        "warning": warning,
        "ocrEngine": "easyocr",
        "asrEngine": "openai-whisper",
    }


def build_processing_payload(connection: sqlite3.Connection, project_id: str) -> dict[str, Any]:
    settings = load_processing_settings(connection, project_id)
    return {
        **settings,
        "runtime": get_processing_runtime(bool(settings["preferCuda"])),
    }
