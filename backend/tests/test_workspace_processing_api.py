import importlib
import sys
import time
from pathlib import Path

from fastapi.testclient import TestClient


BACKEND_ROOT = Path(__file__).resolve().parents[1]


def load_test_app(monkeypatch, tmp_path):
    monkeypatch.setenv("FINCOPY_DATA_DIR", str(tmp_path))

    if str(BACKEND_ROOT) not in sys.path:
        sys.path.insert(0, str(BACKEND_ROOT))

    for module_name in [
        "app",
        "workspace_api",
        "workspace_ingest",
        "workspace_support",
        "workspace_processing",
        "workspace_processing_router",
    ]:
        sys.modules.pop(module_name, None)

    app_module = importlib.import_module("app")
    app_module.init_database()
    return app_module


def create_project(app_module, project_id="project-video"):
    now = int(time.time() * 1000)
    video_path = app_module.VIDEOS_DIR / "source.mp4"
    video_path.write_bytes(b"video")

    connection = app_module.get_db_connection()
    try:
        connection.execute(
            """
            INSERT INTO projects (
                id, name, meta, created_at, updated_at, deleted_at, thumb, is_video, stored_file_name
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                project_id,
                "Source Video",
                "Video | 1.0MB",
                now,
                now,
                None,
                None,
                1,
                video_path.name,
            ),
        )
        connection.commit()
    finally:
        connection.close()

    return project_id


def test_workspace_payload_includes_default_processing_settings(monkeypatch, tmp_path):
    app_module = load_test_app(monkeypatch, tmp_path)
    workspace_support = importlib.import_module("workspace_support")
    project_id = create_project(app_module)

    monkeypatch.setattr(
        workspace_support,
        "get_processing_runtime",
        lambda prefer_cuda: {
            "cudaAvailable": False,
            "activeDevice": "cpu",
            "warning": "CUDA unavailable. Falling back to CPU.",
            "ocrEngine": "easyocr",
            "asrEngine": "openai-whisper",
        },
    )

    client = TestClient(app_module.app)
    response = client.get(f"/api/projects/{project_id}/workspace")

    assert response.status_code == 200
    payload = response.json()
    assert payload["processing"]["ocrEnabled"] is False
    assert payload["processing"]["asrEnabled"] is False
    assert payload["processing"]["preferCuda"] is True
    assert payload["processing"]["ocrRegion"] == {
        "x": 0.16,
        "y": 0.76,
        "width": 0.68,
        "height": 0.14,
    }
    assert payload["processing"]["runtime"]["activeDevice"] == "cpu"
    assert "CUDA unavailable" in payload["processing"]["runtime"]["warning"]


def test_patch_processing_settings_persists_project_level_ocr_region(monkeypatch, tmp_path):
    app_module = load_test_app(monkeypatch, tmp_path)
    workspace_processing = importlib.import_module("workspace_processing")
    workspace_support = importlib.import_module("workspace_support")
    project_id = create_project(app_module)

    runtime_payload = {
        "cudaAvailable": True,
        "activeDevice": "cuda",
        "warning": "",
        "ocrEngine": "easyocr",
        "asrEngine": "openai-whisper",
    }
    monkeypatch.setattr(workspace_processing, "get_processing_runtime", lambda prefer_cuda: runtime_payload)
    monkeypatch.setattr(workspace_support, "get_processing_runtime", lambda prefer_cuda: runtime_payload)

    client = TestClient(app_module.app)
    response = client.patch(
        f"/api/projects/{project_id}/processing",
        json={
            "ocrEnabled": True,
            "asrEnabled": True,
            "preferCuda": True,
            "ocrRegion": {
                "x": 0.12,
                "y": 0.72,
                "width": 0.74,
                "height": 0.16,
            },
        },
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["processing"]["ocrEnabled"] is True
    assert payload["processing"]["asrEnabled"] is True
    assert payload["processing"]["ocrRegion"] == {
        "x": 0.12,
        "y": 0.72,
        "width": 0.74,
        "height": 0.16,
    }
    assert payload["processing"]["runtime"]["activeDevice"] == "cuda"


def test_ingest_persists_scene_ocr_asr_and_cuda_warning(monkeypatch, tmp_path):
    app_module = load_test_app(monkeypatch, tmp_path)
    workspace_ingest = importlib.import_module("workspace_ingest")
    workspace_processing = importlib.import_module("workspace_processing")
    workspace_support = importlib.import_module("workspace_support")
    project_id = create_project(app_module)

    runtime_payload = {
        "cudaAvailable": False,
        "activeDevice": "cpu",
        "warning": "CUDA unavailable. Falling back to CPU.",
        "ocrEngine": "easyocr",
        "asrEngine": "openai-whisper",
    }
    monkeypatch.setattr(workspace_processing, "get_processing_runtime", lambda prefer_cuda: runtime_payload)
    monkeypatch.setattr(workspace_support, "get_processing_runtime", lambda prefer_cuda: runtime_payload)
    monkeypatch.setattr(
        workspace_ingest,
        "probe_video",
        lambda _path: {"duration": 4, "width": 1080, "height": 1920, "frameRate": 30},
    )
    monkeypatch.setattr(
        workspace_ingest,
        "detect_shot_intervals",
        lambda _path: [(0.0, 4.0)],
    )
    monkeypatch.setattr(
        workspace_ingest,
        "build_scene_frame_set",
        lambda *_args: {
            "firstFrame": "scene-001-first.jpg",
            "lastFrame": "scene-001-last.jpg",
            "videoFrame": "scene-001-mid.jpg",
            "clipFile": "scene-001-clip.mp4",
        },
    )
    monkeypatch.setattr(workspace_ingest, "detect_scene_ocr", lambda *_args, **_kwargs: "subtitle line")
    monkeypatch.setattr(
        workspace_ingest,
        "transcribe_scene_audio",
        lambda *_args, **_kwargs: "spoken line",
    )
    monkeypatch.setattr(
        workspace_ingest,
        "analyze_audio_segment",
        lambda *_args, **_kwargs: {"audioRhythm": "steady", "audioMood": "warm"},
    )

    client = TestClient(app_module.app)
    patch_response = client.patch(
        f"/api/projects/{project_id}/processing",
        json={
            "ocrEnabled": True,
            "asrEnabled": True,
            "preferCuda": True,
            "ocrRegion": {
                "x": 0.1,
                "y": 0.7,
                "width": 0.8,
                "height": 0.18,
            },
        },
    )
    assert patch_response.status_code == 200

    response = client.post(f"/api/projects/{project_id}/ingest")

    assert response.status_code == 200
    scene = response.json()["scenes"][0]
    assert scene["ocrText"] == "subtitle line"
    assert scene["asrText"] == "spoken line"
    assert scene["audioRhythm"] == "steady"
    assert scene["audioMood"] == "warm"
    assert response.json()["processing"]["runtime"]["activeDevice"] == "cpu"
    assert "CUDA unavailable" in response.json()["processing"]["runtime"]["warning"]
