import json
import sqlite3
from pathlib import Path
from uuid import uuid4

from workspace_support import (
    analyze_scene,
    compose_scene_draft,
    serialize_draft,
)

SCENE_DRAFT_PATCH_COLUMNS = {
    "videoPrompt": "video_prompt",
    "imagePrompt": "image_prompt",
    "splitPrompt": "split_prompt",
    "scenePrompt": "scene_prompt",
    "motionPrompt": "motion_prompt",
    "negativePrompt": "negative_prompt",
    "rewrittenCopy": "rewritten_copy",
    "characterPrompt": "character_prompt",
}
GENERATION_TASK_PAYLOAD_FIELDS = [
    "visualSummary",
    "videoPrompt",
    "imagePrompt",
    "splitPrompt",
    "scenePrompt",
    "motionPrompt",
    "negativePrompt",
    "rewrittenCopy",
    "characterPrompt",
    "characters",
    "ocrText",
    "asrText",
    "audioRhythm",
    "audioMood",
]


def persist_scene_draft(
    connection: sqlite3.Connection,
    project_id: str,
    scene_row: sqlite3.Row,
    draft: dict[str, str],
    now: int,
) -> None:
    connection.execute(
        "DELETE FROM scene_drafts WHERE project_id = ? AND scene_id = ?",
        (project_id, scene_row["id"]),
    )
    connection.execute(
        """
        INSERT INTO scene_drafts (
            id, scene_id, project_id, visual_summary, characters, subject, setting, action,
            composition, style, camera, camera_motion, lighting, emotion, key_objects,
            ocr_text, asr_text, audio_rhythm, audio_mood, video_prompt, image_prompt,
            split_prompt, scene_prompt, motion_prompt, negative_prompt, rewritten_copy,
            character_prompt, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
            draft["lighting"],
            draft["emotion"],
            draft["keyObjects"],
            draft["ocrText"],
            draft["asrText"],
            draft["audioRhythm"],
            draft["audioMood"],
            draft["videoPrompt"],
            draft["imagePrompt"],
            draft["splitPrompt"],
            draft["scenePrompt"],
            draft["motionPrompt"],
            draft["negativePrompt"],
            draft["rewrittenCopy"],
            draft["characterPrompt"],
            now,
            now,
        ),
    )


def load_scene_draft(
    connection: sqlite3.Connection,
    project_id: str,
    scene_id: str,
) -> dict[str, str] | None:
    row = connection.execute(
        """
        SELECT * FROM scene_drafts
        WHERE project_id = ? AND scene_id = ?
        """,
        (project_id, scene_id),
    ).fetchone()
    return serialize_draft(row)


def build_generation_task_payload_json(draft: dict[str, str]) -> str:
    return json.dumps({field: draft[field] for field in GENERATION_TASK_PAYLOAD_FIELDS})


def update_scene_draft_fields(
    connection: sqlite3.Connection,
    project_id: str,
    scene_id: str,
    updates: dict[str, str],
    now: int,
) -> dict[str, str] | None:
    normalized_updates = {
        SCENE_DRAFT_PATCH_COLUMNS[key]: str(value).strip()
        for key, value in updates.items()
        if key in SCENE_DRAFT_PATCH_COLUMNS
    }

    if not normalized_updates:
        return load_scene_draft(connection, project_id, scene_id)

    assignments = ", ".join(f"{column} = ?" for column in normalized_updates)
    connection.execute(
        f"""
        UPDATE scene_drafts
        SET {assignments}, updated_at = ?
        WHERE project_id = ? AND scene_id = ?
        """,
        (*normalized_updates.values(), now, project_id, scene_id),
    )
    return load_scene_draft(connection, project_id, scene_id)


def sync_generation_task_payload(
    connection: sqlite3.Connection,
    project_id: str,
    scene_id: str,
    draft: dict[str, str],
    now: int,
) -> None:
    connection.execute(
        """
        UPDATE generation_tasks
        SET payload_json = ?, updated_at = ?
        WHERE project_id = ? AND scene_id = ?
        """,
        (build_generation_task_payload_json(draft), now, project_id, scene_id),
    )


def generate_and_persist_scene_draft(
    connection: sqlite3.Connection,
    project_id: str,
    scene_row: sqlite3.Row,
    workspace_dir: Path,
    video_path: Path,
    character_prompt: str,
    vlm_config: dict[str, str],
    llm_config: dict[str, str],
    now: int,
) -> dict[str, str]:
    analysis = analyze_scene(scene_row, workspace_dir, video_path, vlm_config)
    draft = compose_scene_draft(scene_row, analysis, character_prompt, llm_config)
    persist_scene_draft(connection, project_id, scene_row, draft, now)
    return draft
