import importlib
import json
import sys
import time
from threading import Event
from pathlib import Path

from fastapi.testclient import TestClient


BACKEND_ROOT = Path(__file__).resolve().parents[1]


def load_test_app(monkeypatch, tmp_path):
    monkeypatch.setenv("FINCOPY_DATA_DIR", str(tmp_path))

    if str(BACKEND_ROOT) not in sys.path:
        sys.path.insert(0, str(BACKEND_ROOT))

    for module_name in ["app", "workspace_api", "workspace_ingest"]:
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


def test_ingest_project_video_creates_workspace_scenes(monkeypatch, tmp_path):
    app_module = load_test_app(monkeypatch, tmp_path)
    workspace_ingest = importlib.import_module("workspace_ingest")
    project_id = create_project(app_module)

    monkeypatch.setattr(
        workspace_ingest,
        "probe_video",
        lambda _path: {"duration": 12, "width": 1080, "height": 1920, "frameRate": 30},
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
    monkeypatch.setattr(
        workspace_ingest,
        "detect_shot_intervals",
        lambda _path: [(0.0, 6.0), (6.0, 12.0)],
    )

    client = TestClient(app_module.app)
    response = client.post(f"/api/projects/{project_id}/ingest")

    assert response.status_code == 200
    payload = response.json()
    assert payload["project"]["id"] == project_id
    assert len(payload["scenes"]) == 2
    assert payload["scenes"][0]["title"] == "Scene 1"
    assert payload["scenes"][0]["status"] == "ready"
    assert "/media/workspaces/project-video/scene-001-first.jpg" in payload["scenes"][0]["firstFrame"]
    assert "/media/workspaces/project-video/scene-001-clip.mp4" in payload["scenes"][0]["clipVideo"]
    assert "storyBeats" not in payload
    assert "story" not in payload


def test_ingest_uses_detected_shot_intervals(monkeypatch, tmp_path):
    app_module = load_test_app(monkeypatch, tmp_path)
    workspace_ingest = importlib.import_module("workspace_ingest")
    project_id = create_project(app_module)

    monkeypatch.setattr(
        workspace_ingest,
        "probe_video",
        lambda _path: {"duration": 5, "width": 1080, "height": 1920, "frameRate": 30},
    )
    monkeypatch.setattr(
        workspace_ingest,
        "detect_shot_intervals",
        lambda _path: [(0.0, 1.2), (1.2, 2.8), (2.8, 5.0)],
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

    client = TestClient(app_module.app)
    response = client.post(f"/api/projects/{project_id}/ingest")

    assert response.status_code == 200
    payload = response.json()
    assert [scene["range"] for scene in payload["scenes"]] == [
        "0.0s - 1.2s",
        "1.2s - 2.8s",
        "2.8s - 5.0s",
    ]


def test_generate_drafts_and_generation_tasks(monkeypatch, tmp_path):
    app_module = load_test_app(monkeypatch, tmp_path)
    workspace_ingest = importlib.import_module("workspace_ingest")
    project_id = create_project(app_module)

    monkeypatch.setattr(
        workspace_ingest,
        "probe_video",
        lambda _path: {"duration": 4, "width": 1080, "height": 1920, "frameRate": 30},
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
    monkeypatch.setattr(
        workspace_ingest,
        "detect_shot_intervals",
        lambda _path: [(0.0, 4.0)],
    )

    client = TestClient(app_module.app)
    assert client.post(f"/api/projects/{project_id}/ingest").status_code == 200

    draft_response = client.post(
        f"/api/projects/{project_id}/drafts/generate",
        json={
            "characterPrompt": "a cinematic robotics host",
            "vlmConfig": {"endpoint": "", "key": "", "model": ""},
            "llmConfig": {"endpoint": "", "key": "", "model": ""},
        },
    )

    assert draft_response.status_code == 200
    scene = draft_response.json()["scenes"][0]
    assert scene["draft"]["characterPrompt"] == "a cinematic robotics host"
    assert "a cinematic robotics host" in scene["draft"]["videoPrompt"]
    assert "characters" in scene["draft"]
    assert "ocrText" in scene["draft"]
    assert "asrText" in scene["draft"]
    assert "audioRhythm" in scene["draft"]
    assert scene["draft"]["lighting"] == "soft studio key light"
    assert scene["draft"]["scenePrompt"] == "preserve the original setting, props, and commercial atmosphere"
    assert (
        scene["draft"]["motionPrompt"]
        == "preserve the original camera rhythm with smooth cinematic movement"
    )
    assert (
        scene["draft"]["negativePrompt"]
        == "no distorted anatomy, no extra limbs, no blurry details, no broken text"
    )
    assert "storyBeats" not in draft_response.json()
    assert "story" not in draft_response.json()

    task_response = client.post(
        f"/api/projects/{project_id}/generation-tasks",
        json={"sceneIds": [scene["id"]], "provider": "manual"},
    )

    assert task_response.status_code == 200
    tasks = task_response.json()["generationTasks"]
    assert len(tasks) == 1
    assert tasks[0]["provider"] == "manual"
    task_payload = json.loads(tasks[0]["payload"])
    assert task_payload["videoPrompt"] == scene["draft"]["videoPrompt"]
    assert task_payload["scenePrompt"] == scene["draft"]["scenePrompt"]
    assert task_payload["motionPrompt"] == scene["draft"]["motionPrompt"]
    assert task_payload["negativePrompt"] == scene["draft"]["negativePrompt"]


def test_generate_single_scene_draft_updates_only_target_scene(monkeypatch, tmp_path):
    app_module = load_test_app(monkeypatch, tmp_path)
    workspace_ingest = importlib.import_module("workspace_ingest")
    project_id = create_project(app_module)

    monkeypatch.setattr(
        workspace_ingest,
        "probe_video",
        lambda _path: {"duration": 8, "width": 1080, "height": 1920, "frameRate": 30},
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
    monkeypatch.setattr(
        workspace_ingest,
        "detect_shot_intervals",
        lambda _path: [(0.0, 4.0), (4.0, 8.0)],
    )

    client = TestClient(app_module.app)
    assert client.post(f"/api/projects/{project_id}/ingest").status_code == 200

    full_draft_response = client.post(
        f"/api/projects/{project_id}/drafts/generate",
        json={
            "characterPrompt": "initial host",
            "vlmConfig": {"endpoint": "", "key": "", "model": ""},
            "llmConfig": {"endpoint": "", "key": "", "model": ""},
        },
    )

    assert full_draft_response.status_code == 200
    scenes = full_draft_response.json()["scenes"]
    target_scene_id = scenes[0]["id"]
    other_scene_id = scenes[1]["id"]

    rerun_response = client.post(
        f"/api/projects/{project_id}/scenes/{target_scene_id}/draft",
        json={
            "characterPrompt": "alternate hero",
            "vlmConfig": {"endpoint": "", "key": "", "model": ""},
            "llmConfig": {"endpoint": "", "key": "", "model": ""},
        },
    )

    assert rerun_response.status_code == 200
    refreshed_scenes = {scene["id"]: scene for scene in rerun_response.json()["scenes"]}
    assert refreshed_scenes[target_scene_id]["draft"]["characterPrompt"] == "alternate hero"
    assert "alternate hero" in refreshed_scenes[target_scene_id]["draft"]["videoPrompt"]
    assert refreshed_scenes[other_scene_id]["draft"]["characterPrompt"] == "initial host"
    assert "initial host" in refreshed_scenes[other_scene_id]["draft"]["videoPrompt"]
    assert "storyBeats" not in rerun_response.json()
    assert "story" not in rerun_response.json()


def test_patch_single_scene_draft_persists_prompt_edits(monkeypatch, tmp_path):
    app_module = load_test_app(monkeypatch, tmp_path)
    workspace_ingest = importlib.import_module("workspace_ingest")
    project_id = create_project(app_module)

    monkeypatch.setattr(
        workspace_ingest,
        "probe_video",
        lambda _path: {"duration": 4, "width": 1080, "height": 1920, "frameRate": 30},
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
    monkeypatch.setattr(
        workspace_ingest,
        "detect_shot_intervals",
        lambda _path: [(0.0, 4.0)],
    )

    client = TestClient(app_module.app)
    assert client.post(f"/api/projects/{project_id}/ingest").status_code == 200

    draft_response = client.post(
        f"/api/projects/{project_id}/drafts/generate",
        json={
            "characterPrompt": "initial host",
            "vlmConfig": {"endpoint": "", "key": "", "model": ""},
            "llmConfig": {"endpoint": "", "key": "", "model": ""},
        },
    )
    assert draft_response.status_code == 200
    scene = draft_response.json()["scenes"][0]

    task_response = client.post(
        f"/api/projects/{project_id}/generation-tasks",
        json={"sceneIds": [scene["id"]], "provider": "manual"},
    )
    assert task_response.status_code == 200

    patch_response = client.patch(
        f"/api/projects/{project_id}/scenes/{scene['id']}/draft",
        json={
            "scenePrompt": "updated scene prompt",
            "characterPrompt": "edited lead",
            "rewrittenCopy": "edited copy",
        },
    )

    assert patch_response.status_code == 200
    patched_scene = patch_response.json()["scenes"][0]
    assert patched_scene["draft"]["scenePrompt"] == "updated scene prompt"
    assert patched_scene["draft"]["characterPrompt"] == "edited lead"
    assert patched_scene["draft"]["rewrittenCopy"] == "edited copy"

    task_payload = json.loads(patch_response.json()["generationTasks"][0]["payload"])
    assert task_payload["scenePrompt"] == "updated scene prompt"
    assert task_payload["characterPrompt"] == "edited lead"
    assert task_payload["rewrittenCopy"] == "edited copy"


def test_workspace_payload_omits_story_data(monkeypatch, tmp_path):
    app_module = load_test_app(monkeypatch, tmp_path)
    project_id = create_project(app_module)

    client = TestClient(app_module.app)
    response = client.get(f"/api/projects/{project_id}/workspace")

    assert response.status_code == 200
    payload = response.json()
    assert "storyBeats" not in payload
    assert "story" not in payload


def test_ingest_status_reports_background_progress(monkeypatch, tmp_path):
    app_module = load_test_app(monkeypatch, tmp_path)
    workspace_api = importlib.import_module("workspace_api")
    project_id = create_project(app_module)
    started = Event()
    release = Event()

    def fake_run_project_ingest(
        _get_db_connection,
        _fetch_project_or_404,
        _videos_dir,
        target_project_id,
        progress_callback,
    ):
        assert target_project_id == project_id
        progress_callback(12, "Reading video")
        started.set()
        assert release.wait(2)
        progress_callback(100, "Scenes ready")

    monkeypatch.setattr(workspace_api, "run_project_ingest", fake_run_project_ingest)

    client = TestClient(app_module.app)
    start_response = client.post(f"/api/projects/{project_id}/ingest/start")

    assert start_response.status_code == 202
    assert start_response.json()["status"] == "running"
    assert started.wait(1)

    status_response = client.get(f"/api/projects/{project_id}/ingest-status")
    assert status_response.status_code == 200
    assert status_response.json()["status"] == "running"
    assert status_response.json()["progress"] == 12
    assert status_response.json()["message"] == "Reading video"

    release.set()

    ready_response = client.get(f"/api/projects/{project_id}/ingest-status")
    assert ready_response.status_code == 200
    assert ready_response.json()["status"] == "ready"
    assert ready_response.json()["progress"] == 100
