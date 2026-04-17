import sqlite3
import time
from pathlib import Path
from threading import Lock, Thread
from typing import Callable

from fastapi import HTTPException

import workspace_processing
from video_pipeline import (
    analyze_audio_segment,
    build_scene_frame_set,
    detect_scene_ocr,
    detect_shot_intervals,
    probe_video,
    transcribe_scene_audio,
)

GetDbConnection = Callable[[], sqlite3.Connection]
FetchProjectOr404 = Callable[[sqlite3.Connection, str], sqlite3.Row]
ProgressCallback = Callable[[int, str], None]


def build_ingest_status_payload(
    get_db_connection: GetDbConnection,
    fetch_project_or_404: FetchProjectOr404,
    project_id: str,
) -> dict[str, str | int]:
    connection = get_db_connection()

    try:
        project_row = fetch_project_or_404(connection, project_id)
        scene_count = connection.execute(
            "SELECT COUNT(*) FROM project_scenes WHERE project_id = ?",
            (project_id,),
        ).fetchone()[0]
    finally:
        connection.close()

    status = str(project_row["ingest_status"] or "idle")

    if status == "ready" and scene_count > 0:
        return {
            "projectId": project_id,
            "status": "ready",
            "progress": 100,
            "message": "Scenes ready",
            "error": "",
        }

    if status == "failed":
        return {
            "projectId": project_id,
            "status": "failed",
            "progress": 0,
            "message": "Ingest failed",
            "error": "",
        }

    if status == "running":
        return {
            "projectId": project_id,
            "status": "running",
            "progress": 4,
            "message": "Preparing scenes",
            "error": "",
        }

    return {
        "projectId": project_id,
        "status": "idle",
        "progress": 0,
        "message": "Ready",
        "error": "",
    }


def run_project_ingest(
    get_db_connection: GetDbConnection,
    fetch_project_or_404: FetchProjectOr404,
    videos_dir: Path,
    project_id: str,
    progress_callback: ProgressCallback | None = None,
) -> None:
    connection = get_db_connection()

    try:
        project_row = fetch_project_or_404(connection, project_id)

        if not project_row["stored_file_name"]:
            raise HTTPException(status_code=400, detail="Project has no source video.")

        video_path = videos_dir / str(project_row["stored_file_name"])

        if not video_path.exists():
            raise HTTPException(status_code=404, detail="Source video file not found.")

        now = int(time.time() * 1000)
        connection.execute(
            """
            UPDATE projects
            SET ingest_status = 'running', analysis_status = 'idle',
                generation_status = 'idle', updated_at = ?
            WHERE id = ?
            """,
            (now, project_id),
        )
        connection.commit()
        progress_callback and progress_callback(8, "Reading video")

        metadata = probe_video(video_path)
        progress_callback and progress_callback(18, "Detecting shots")
        intervals = detect_shot_intervals(video_path)
        processing_settings = workspace_processing.load_processing_settings(connection, project_id)
        processing_runtime = workspace_processing.get_processing_runtime(
            bool(processing_settings["preferCuda"])
        )
        use_cuda = processing_runtime["activeDevice"] == "cuda"
        workspace_dir = videos_dir / "workspaces" / project_id
        workspace_dir.mkdir(parents=True, exist_ok=True)

        connection.execute("DELETE FROM generation_tasks WHERE project_id = ?", (project_id,))
        connection.execute("DELETE FROM scene_drafts WHERE project_id = ?", (project_id,))
        connection.execute("DELETE FROM project_scenes WHERE project_id = ?", (project_id,))
        connection.commit()

        total_intervals = max(1, len(intervals))
        progress_callback and progress_callback(26, "Extracting scenes")

        for index, (start, end) in enumerate(intervals, start=1):
            frames = build_scene_frame_set(video_path, workspace_dir, index, start, end)
            frame_paths = [
                workspace_dir / frames["firstFrame"],
                workspace_dir / frames["videoFrame"],
                workspace_dir / frames["lastFrame"],
            ]
            ocr_text = ""
            asr_text = ""
            audio = analyze_audio_segment(video_path, start, end)

            if processing_settings["ocrEnabled"]:
                progress = min(82, 26 + round(((index - 0.66) / total_intervals) * 56))
                progress_callback and progress_callback(progress, f"OCR scene {index}/{total_intervals}")
                ocr_text = detect_scene_ocr(
                    frame_paths,
                    ocr_region=processing_settings["ocrRegion"],
                    prefer_cuda=use_cuda,
                )

            if processing_settings["asrEnabled"]:
                progress = min(92, 26 + round(((index - 0.22) / total_intervals) * 64))
                progress_callback and progress_callback(progress, f"ASR scene {index}/{total_intervals}")
                asr_text = transcribe_scene_audio(
                    video_path,
                    start,
                    end,
                    prefer_cuda=use_cuda,
                )

            connection.execute(
                """
                INSERT INTO project_scenes (
                    id, project_id, scene_index, title, start_seconds, end_seconds,
                    first_frame, last_frame, video_frame, clip_file,
                    ocr_text, asr_text, audio_rhythm, audio_mood, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    f"{project_id}-scene-{index}",
                    project_id,
                    index,
                    f"Scene {index}",
                    start,
                    end,
                    frames["firstFrame"],
                    frames["lastFrame"],
                    frames["videoFrame"],
                    frames.get("clipFile", ""),
                    ocr_text,
                    asr_text,
                    audio["audioRhythm"],
                    audio["audioMood"],
                    now,
                    now,
                ),
            )
            connection.commit()

            progress = min(94, 26 + round((index / total_intervals) * 68))
            progress_callback and progress_callback(progress, f"Extracting scene {index}/{total_intervals}")

        now = int(time.time() * 1000)
        connection.execute(
            """
            UPDATE projects
            SET meta = ?, ingest_status = 'ready', analysis_status = 'idle',
                generation_status = 'idle', updated_at = ?
            WHERE id = ?
            """,
            (
                f"{int(metadata['width'])}x{int(metadata['height'])} | {float(metadata['frameRate']):.1f}fps",
                now,
                project_id,
            ),
        )
        connection.commit()
        progress_callback and progress_callback(100, "Scenes ready")
    except Exception:
        connection.rollback()
        connection.execute(
            "UPDATE projects SET ingest_status = 'failed', updated_at = ? WHERE id = ?",
            (int(time.time() * 1000), project_id),
        )
        connection.commit()
        raise
    finally:
        connection.close()


class IngestJobStore:
    def __init__(self) -> None:
        self._jobs: dict[str, dict[str, str | int]] = {}
        self._lock = Lock()

    def get(self, project_id: str) -> dict[str, str | int] | None:
        with self._lock:
            job = self._jobs.get(project_id)
            return dict(job) if job else None

    def start(
        self,
        project_id: str,
        runner: Callable[[ProgressCallback], None],
    ) -> dict[str, str | int]:
        with self._lock:
            existing = self._jobs.get(project_id)

            if existing and existing["status"] == "running":
                return dict(existing)

            self._jobs[project_id] = {
                "projectId": project_id,
                "status": "running",
                "progress": 2,
                "message": "Queued",
                "error": "",
            }

        def update(progress: int, message: str) -> None:
            with self._lock:
                self._jobs[project_id] = {
                    "projectId": project_id,
                    "status": "running" if progress < 100 else "ready",
                    "progress": max(0, min(100, int(progress))),
                    "message": message,
                    "error": "",
                }

        def execute() -> None:
            try:
                runner(update)
                update(100, "Scenes ready")
            except Exception as error:
                message = getattr(error, "detail", None) or str(error) or "Ingest failed."
                with self._lock:
                    self._jobs[project_id] = {
                        "projectId": project_id,
                        "status": "failed",
                        "progress": 0,
                        "message": "Ingest failed",
                        "error": message,
                    }

        Thread(target=execute, daemon=True).start()
        return self.get(project_id) or {
            "projectId": project_id,
            "status": "running",
            "progress": 2,
            "message": "Queued",
            "error": "",
        }
