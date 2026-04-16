import json
import sqlite3
import time
from pathlib import Path
from typing import Any, Callable
from uuid import uuid4

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

from story_pipeline import build_story_summary, merge_scenes_into_beats
from workspace_ingest import (
    IngestJobStore,
    build_ingest_status_payload,
    run_project_ingest,
)
from workspace_support import (
    analyze_scene,
    build_workspace_payload,
    compose_scene_draft,
    load_scene_rows,
)

GetDbConnection = Callable[[], sqlite3.Connection]
FetchProjectOr404 = Callable[[sqlite3.Connection, str], sqlite3.Row]
SerializeProject = Callable[[sqlite3.Row, Request], dict[str, Any]]


class ModelConfigPayload(BaseModel):
    endpoint: str = ""
    key: str = ""
    model: str = ""


class DraftGenerationRequest(BaseModel):
    characterPrompt: str = Field(default="A new protagonist with the same shot rhythm", min_length=1)
    vlmConfig: ModelConfigPayload
    llmConfig: ModelConfigPayload


class GenerationTaskRequest(BaseModel):
    sceneIds: list[str] = Field(default_factory=list)
    provider: str = Field(default="manual", min_length=1, max_length=50)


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


def init_workspace_database(connection: sqlite3.Connection) -> None:
    ensure_column(connection, "projects", "ingest_status", "TEXT NOT NULL DEFAULT 'idle'")
    ensure_column(connection, "projects", "analysis_status", "TEXT NOT NULL DEFAULT 'idle'")
    ensure_column(connection, "projects", "generation_status", "TEXT NOT NULL DEFAULT 'idle'")

    connection.execute(
        """
        CREATE TABLE IF NOT EXISTS project_scenes (
            id TEXT PRIMARY KEY,
            project_id TEXT NOT NULL,
            scene_index INTEGER NOT NULL,
            title TEXT NOT NULL,
            start_seconds REAL NOT NULL,
            end_seconds REAL NOT NULL,
            first_frame TEXT,
            last_frame TEXT,
            video_frame TEXT,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL
        )
        """
    )
    connection.execute(
        """
        CREATE TABLE IF NOT EXISTS scene_drafts (
            id TEXT PRIMARY KEY,
            scene_id TEXT NOT NULL UNIQUE,
            project_id TEXT NOT NULL,
            visual_summary TEXT NOT NULL,
            characters TEXT NOT NULL DEFAULT '',
            subject TEXT NOT NULL,
            setting TEXT NOT NULL,
            action TEXT NOT NULL,
            composition TEXT NOT NULL,
            style TEXT NOT NULL,
            camera TEXT NOT NULL,
            camera_motion TEXT NOT NULL DEFAULT '',
            emotion TEXT NOT NULL DEFAULT '',
            key_objects TEXT NOT NULL DEFAULT '',
            ocr_text TEXT NOT NULL DEFAULT '',
            asr_text TEXT NOT NULL DEFAULT '',
            audio_rhythm TEXT NOT NULL DEFAULT '',
            audio_mood TEXT NOT NULL DEFAULT '',
            video_prompt TEXT NOT NULL,
            image_prompt TEXT NOT NULL,
            split_prompt TEXT NOT NULL,
            rewritten_copy TEXT NOT NULL,
            character_prompt TEXT NOT NULL,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL
        )
        """
    )
    ensure_column(connection, "scene_drafts", "characters", "TEXT NOT NULL DEFAULT ''")
    ensure_column(connection, "scene_drafts", "camera_motion", "TEXT NOT NULL DEFAULT ''")
    ensure_column(connection, "scene_drafts", "emotion", "TEXT NOT NULL DEFAULT ''")
    ensure_column(connection, "scene_drafts", "key_objects", "TEXT NOT NULL DEFAULT ''")
    ensure_column(connection, "scene_drafts", "ocr_text", "TEXT NOT NULL DEFAULT ''")
    ensure_column(connection, "scene_drafts", "asr_text", "TEXT NOT NULL DEFAULT ''")
    ensure_column(connection, "scene_drafts", "audio_rhythm", "TEXT NOT NULL DEFAULT ''")
    ensure_column(connection, "scene_drafts", "audio_mood", "TEXT NOT NULL DEFAULT ''")
    connection.execute(
        """
        CREATE TABLE IF NOT EXISTS generation_tasks (
            id TEXT PRIMARY KEY,
            project_id TEXT NOT NULL,
            scene_id TEXT NOT NULL,
            provider TEXT NOT NULL,
            status TEXT NOT NULL,
            payload_json TEXT NOT NULL,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL
        )
        """
    )
    connection.execute(
        """
        CREATE TABLE IF NOT EXISTS story_beats (
            id TEXT PRIMARY KEY,
            project_id TEXT NOT NULL,
            beat_index INTEGER NOT NULL,
            title TEXT NOT NULL,
            start_seconds REAL NOT NULL,
            end_seconds REAL NOT NULL,
            scene_ids_json TEXT NOT NULL,
            summary TEXT NOT NULL,
            characters TEXT NOT NULL,
            setting TEXT NOT NULL,
            emotion TEXT NOT NULL,
            asr_text TEXT NOT NULL,
            ocr_text TEXT NOT NULL,
            merge_confidence REAL NOT NULL,
            relation_type TEXT NOT NULL,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL
        )
        """
    )
    connection.execute(
        """
        CREATE TABLE IF NOT EXISTS project_stories (
            project_id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            hook TEXT NOT NULL,
            summary TEXT NOT NULL,
            beats_json TEXT NOT NULL,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL
        )
        """
    )


def persist_story_outputs(
    connection: sqlite3.Connection,
    project_id: str,
    beats: list[dict[str, Any]],
    story: dict[str, Any],
    now: int,
) -> None:
    connection.execute("DELETE FROM story_beats WHERE project_id = ?", (project_id,))
    connection.execute("DELETE FROM project_stories WHERE project_id = ?", (project_id,))

    for beat_index, beat in enumerate(beats, start=1):
        connection.execute(
            """
            INSERT INTO story_beats (
                id, project_id, beat_index, title, start_seconds, end_seconds,
                scene_ids_json, summary, characters, setting, emotion, asr_text,
                ocr_text, merge_confidence, relation_type, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                beat["id"],
                project_id,
                beat_index,
                beat["title"],
                beat["startSeconds"],
                beat["endSeconds"],
                json.dumps(beat["sceneIds"]),
                beat["summary"],
                beat["characters"],
                beat["setting"],
                beat["emotion"],
                beat["asrText"],
                beat["ocrText"],
                beat["mergeConfidence"],
                beat["relationType"],
                now,
                now,
            ),
        )

    connection.execute(
        """
        INSERT INTO project_stories (
            project_id, title, hook, summary, beats_json, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        (
            project_id,
            story["title"],
            story["hook"],
            story["summary"],
            json.dumps(story["beats"]),
            now,
            now,
        ),
    )


def create_workspace_router(
    get_db_connection: GetDbConnection,
    fetch_project_or_404: FetchProjectOr404,
    serialize_project: SerializeProject,
    videos_dir: Path,
) -> APIRouter:
    router = APIRouter()
    ingest_jobs = IngestJobStore()

    @router.get("/api/projects/{project_id}/workspace")
    async def get_project_workspace(project_id: str, request: Request) -> dict[str, Any]:
        connection = get_db_connection()

        try:
            project_row = fetch_project_or_404(connection, project_id)
            return build_workspace_payload(connection, request, project_row, serialize_project)
        finally:
            connection.close()

    @router.post("/api/projects/{project_id}/ingest")
    async def ingest_project_video(project_id: str, request: Request) -> dict[str, Any]:
        run_project_ingest(
            get_db_connection,
            fetch_project_or_404,
            videos_dir,
            project_id,
        )
        connection = get_db_connection()

        try:
            project_row = fetch_project_or_404(connection, project_id)
            return build_workspace_payload(connection, request, project_row, serialize_project)
        finally:
            connection.close()

    @router.post("/api/projects/{project_id}/ingest/start", status_code=202)
    async def start_project_ingest(project_id: str) -> dict[str, str | int]:
        return ingest_jobs.start(
            project_id,
            lambda progress_callback: run_project_ingest(
                get_db_connection,
                fetch_project_or_404,
                videos_dir,
                project_id,
                progress_callback,
            ),
        )

    @router.get("/api/projects/{project_id}/ingest-status")
    async def get_project_ingest_status(project_id: str) -> dict[str, str | int]:
        job = ingest_jobs.get(project_id)

        if job:
            return job

        return build_ingest_status_payload(
            get_db_connection,
            fetch_project_or_404,
            project_id,
        )

    @router.post("/api/projects/{project_id}/drafts/generate")
    async def generate_project_drafts(
        project_id: str,
        payload: DraftGenerationRequest,
        request: Request,
    ) -> dict[str, Any]:
        connection = get_db_connection()

        try:
            project_row = fetch_project_or_404(connection, project_id)
            scene_rows = load_scene_rows(connection, project_id)

            if not scene_rows:
                raise HTTPException(status_code=400, detail="Please ingest the project before generating drafts.")

            workspace_dir = videos_dir / "workspaces" / project_id
            video_path = videos_dir / str(project_row["stored_file_name"])
            connection.execute("DELETE FROM scene_drafts WHERE project_id = ?", (project_id,))
            connection.execute("DELETE FROM story_beats WHERE project_id = ?", (project_id,))
            connection.execute("DELETE FROM project_stories WHERE project_id = ?", (project_id,))
            now = int(time.time() * 1000)
            beat_inputs: list[dict[str, Any]] = []

            for scene_row in scene_rows:
                analysis = analyze_scene(
                    scene_row,
                    workspace_dir,
                    video_path,
                    payload.vlmConfig.model_dump(),
                )
                draft = compose_scene_draft(
                    scene_row,
                    analysis,
                    payload.characterPrompt,
                    payload.llmConfig.model_dump(),
                )
                connection.execute(
                    """
                    INSERT INTO scene_drafts (
                        id, scene_id, project_id, visual_summary, characters, subject, setting, action,
                        composition, style, camera, camera_motion, emotion, key_objects, ocr_text,
                        asr_text, audio_rhythm, audio_mood, video_prompt, image_prompt, split_prompt,
                        rewritten_copy, character_prompt, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        str(uuid4()),
                        scene_row["id"],
                        project_id,
                        draft["visualSummary"],
                        draft["characters"],
                        draft["subject"],
                        draft["setting"],
                        draft["action"],
                        draft["composition"],
                        draft["style"],
                        draft["camera"],
                        draft["cameraMotion"],
                        draft["emotion"],
                        draft["keyObjects"],
                        draft["ocrText"],
                        draft["asrText"],
                        draft["audioRhythm"],
                        draft["audioMood"],
                        draft["videoPrompt"],
                        draft["imagePrompt"],
                        draft["splitPrompt"],
                        draft["rewrittenCopy"],
                        draft["characterPrompt"],
                        now,
                        now,
                    ),
                )
                beat_inputs.append(
                    {
                        "id": scene_row["id"],
                        "startSeconds": float(scene_row["start_seconds"]),
                        "endSeconds": float(scene_row["end_seconds"]),
                        "analysis": {
                            "characters": draft["characters"],
                            "setting": draft["setting"],
                            "action": draft["action"],
                            "emotion": draft["emotion"],
                            "asrText": draft["asrText"],
                            "ocrText": draft["ocrText"],
                            "audioRhythm": draft["audioRhythm"],
                            "audioMood": draft["audioMood"],
                        },
                    }
                )

            beats = merge_scenes_into_beats(beat_inputs, payload.llmConfig.model_dump())
            story = build_story_summary(beats)
            persist_story_outputs(connection, project_id, beats, story, now)

            connection.execute(
                "UPDATE projects SET analysis_status = 'ready', updated_at = ? WHERE id = ?",
                (now, project_id),
            )
            connection.commit()
            project_row = fetch_project_or_404(connection, project_id)
            return build_workspace_payload(connection, request, project_row, serialize_project)
        finally:
            connection.close()

    @router.post("/api/projects/{project_id}/generation-tasks")
    async def create_project_generation_tasks(
        project_id: str,
        payload: GenerationTaskRequest,
        request: Request,
    ) -> dict[str, Any]:
        connection = get_db_connection()

        try:
            project_row = fetch_project_or_404(connection, project_id)
            scene_rows = load_scene_rows(connection, project_id)
            scene_ids = payload.sceneIds or [row["id"] for row in scene_rows]

            if not scene_ids:
                raise HTTPException(status_code=400, detail="No scenes available for task creation.")

            placeholders = ", ".join("?" for _ in scene_ids)
            draft_rows = connection.execute(
                f"""
                SELECT * FROM scene_drafts
                WHERE project_id = ? AND scene_id IN ({placeholders})
                """,
                [project_id, *scene_ids],
            ).fetchall()
            draft_map = {row["scene_id"]: row for row in draft_rows}

            if len(draft_map) != len(scene_ids):
                raise HTTPException(status_code=400, detail="Every selected scene needs a generated draft.")

            now = int(time.time() * 1000)

            for scene_id in scene_ids:
                draft_row = draft_map[scene_id]
                payload_json = json.dumps(
                    {
                        "visualSummary": draft_row["visual_summary"],
                        "videoPrompt": draft_row["video_prompt"],
                        "imagePrompt": draft_row["image_prompt"],
                        "splitPrompt": draft_row["split_prompt"],
                        "rewrittenCopy": draft_row["rewritten_copy"],
                        "characterPrompt": draft_row["character_prompt"],
                        "characters": draft_row["characters"],
                        "ocrText": draft_row["ocr_text"],
                        "asrText": draft_row["asr_text"],
                        "audioRhythm": draft_row["audio_rhythm"],
                        "audioMood": draft_row["audio_mood"],
                    }
                )
                connection.execute(
                    "DELETE FROM generation_tasks WHERE project_id = ? AND scene_id = ?",
                    (project_id, scene_id),
                )
                connection.execute(
                    """
                    INSERT INTO generation_tasks (
                        id, project_id, scene_id, provider, status, payload_json, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        str(uuid4()),
                        project_id,
                        scene_id,
                        payload.provider,
                        "queued",
                        payload_json,
                        now,
                        now,
                    ),
                )

            connection.execute(
                "UPDATE projects SET generation_status = 'queued', updated_at = ? WHERE id = ?",
                (now, project_id),
            )
            connection.commit()
            project_row = fetch_project_or_404(connection, project_id)
            return build_workspace_payload(connection, request, project_row, serialize_project)
        finally:
            connection.close()

    return router
