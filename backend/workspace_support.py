import json
import sqlite3
from pathlib import Path
from typing import Any, Callable

from fastapi import Request

from model_pipeline import (
    fallback_scene_analysis,
    fallback_scene_draft,
    image_to_data_url,
    parse_json_object,
    post_chat_completion,
)
from workspace_processing import get_processing_runtime, load_processing_settings
from video_pipeline import analyze_audio_segment, detect_scene_ocr, transcribe_scene_audio

SerializeProject = Callable[[sqlite3.Row, Request], dict[str, Any]]

ANALYSIS_FIELDS = [
    "visualSummary",
    "characters",
    "subject",
    "setting",
    "action",
    "composition",
    "style",
    "camera",
    "cameraMotion",
    "lighting",
    "emotion",
    "keyObjects",
    "ocrText",
    "asrText",
    "audioRhythm",
    "audioMood",
]
PROMPT_FIELDS = ANALYSIS_FIELDS + [
    "videoPrompt",
    "imagePrompt",
    "splitPrompt",
    "scenePrompt",
    "motionPrompt",
    "negativePrompt",
    "rewrittenCopy",
    "characterPrompt",
]


def has_model_config(config: dict[str, str]) -> bool:
    return bool(config.get("endpoint") and config.get("key") and config.get("model"))


def build_workspace_media_url(request: Request, project_id: str, file_name: str | None) -> str:
    if not file_name:
        return ""

    base_url = str(request.base_url).rstrip("/")
    return f"{base_url}/media/workspaces/{project_id}/{file_name}"


def format_scene_range(start: float, end: float) -> str:
    return f"{start:.1f}s - {end:.1f}s"


def serialize_draft(row: sqlite3.Row | None) -> dict[str, str] | None:
    if row is None:
        return None

    return {
        "visualSummary": row["visual_summary"],
        "characters": row["characters"],
        "subject": row["subject"],
        "setting": row["setting"],
        "action": row["action"],
        "composition": row["composition"],
        "style": row["style"],
        "camera": row["camera"],
        "cameraMotion": row["camera_motion"],
        "lighting": row["lighting"],
        "emotion": row["emotion"],
        "keyObjects": row["key_objects"],
        "ocrText": row["ocr_text"],
        "asrText": row["asr_text"],
        "audioRhythm": row["audio_rhythm"],
        "audioMood": row["audio_mood"],
        "videoPrompt": row["video_prompt"],
        "imagePrompt": row["image_prompt"],
        "splitPrompt": row["split_prompt"],
        "scenePrompt": row["scene_prompt"],
        "motionPrompt": row["motion_prompt"],
        "negativePrompt": row["negative_prompt"],
        "rewrittenCopy": row["rewritten_copy"],
        "characterPrompt": row["character_prompt"],
    }


def serialize_scene(
    request: Request,
    project_id: str,
    scene_row: sqlite3.Row,
    draft_row: sqlite3.Row | None,
    task_row: sqlite3.Row | None,
) -> dict[str, Any]:
    draft = serialize_draft(draft_row)
    status = "ready"

    if draft:
        status = "draft"

    if task_row and task_row["status"] in {"queued", "running"}:
        status = "generating"

    first_frame = build_workspace_media_url(request, project_id, scene_row["first_frame"])
    last_frame = build_workspace_media_url(request, project_id, scene_row["last_frame"])
    video_frame = build_workspace_media_url(request, project_id, scene_row["video_frame"])
    clip_video = build_workspace_media_url(request, project_id, scene_row["clip_file"])

    return {
        "id": scene_row["id"],
        "title": scene_row["title"],
        "range": format_scene_range(scene_row["start_seconds"], scene_row["end_seconds"]),
        "status": status,
        "firstFrame": first_frame,
        "lastFrame": last_frame,
        "videoFrame": video_frame,
        "clipVideo": clip_video,
        "videoPrompt": draft["videoPrompt"] if draft else "",
        "imagePrompt": draft["imagePrompt"] if draft else "",
        "splitPrompt": draft["splitPrompt"] if draft else "",
        "scenePrompt": draft["scenePrompt"] if draft else "",
        "motionPrompt": draft["motionPrompt"] if draft else "",
        "negativePrompt": draft["negativePrompt"] if draft else "",
        "ocrText": scene_row["ocr_text"],
        "asrText": scene_row["asr_text"],
        "audioRhythm": scene_row["audio_rhythm"],
        "audioMood": scene_row["audio_mood"],
        "references": [
            {"id": f"{scene_row['id']}-first", "label": "First Frame", "image": first_frame},
            {"id": f"{scene_row['id']}-last", "label": "Last Frame", "image": last_frame},
        ],
        "splitItems": [
            {"id": f"{scene_row['id']}-storyboard", "label": "Storyboard", "image": video_frame}
        ],
        "draft": draft,
    }


def serialize_task(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "sceneId": row["scene_id"],
        "provider": row["provider"],
        "status": row["status"],
        "payload": row["payload_json"],
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
    }


def load_scene_rows(connection: sqlite3.Connection, project_id: str) -> list[sqlite3.Row]:
    return connection.execute(
        """
        SELECT * FROM project_scenes
        WHERE project_id = ?
        ORDER BY scene_index ASC
        """,
        (project_id,),
    ).fetchall()


def load_draft_map(connection: sqlite3.Connection, project_id: str) -> dict[str, sqlite3.Row]:
    rows = connection.execute(
        "SELECT * FROM scene_drafts WHERE project_id = ?",
        (project_id,),
    ).fetchall()
    return {row["scene_id"]: row for row in rows}


def load_task_rows(connection: sqlite3.Connection, project_id: str) -> list[sqlite3.Row]:
    return connection.execute(
        """
        SELECT * FROM generation_tasks
        WHERE project_id = ?
        ORDER BY created_at DESC
        """,
        (project_id,),
    ).fetchall()


def build_workspace_payload(
    connection: sqlite3.Connection,
    request: Request,
    project_row: sqlite3.Row,
    serialize_project: SerializeProject,
) -> dict[str, Any]:
    scene_rows = load_scene_rows(connection, project_row["id"])
    draft_map = load_draft_map(connection, project_row["id"])
    task_rows = load_task_rows(connection, project_row["id"])
    task_map: dict[str, sqlite3.Row] = {}

    for task_row in task_rows:
        task_map.setdefault(task_row["scene_id"], task_row)

    processing_settings = load_processing_settings(connection, project_row["id"])

    return {
        "project": serialize_project(project_row, request),
        "workflow": {
            "ingestStatus": project_row["ingest_status"],
            "analysisStatus": project_row["analysis_status"],
            "generationStatus": project_row["generation_status"],
        },
        "processing": {
            **processing_settings,
            "runtime": get_processing_runtime(bool(processing_settings["preferCuda"])),
        },
        "scenes": [
            serialize_scene(
                request,
                project_row["id"],
                scene_row,
                draft_map.get(scene_row["id"]),
                task_map.get(scene_row["id"]),
            )
            for scene_row in scene_rows
        ],
        "generationTasks": [serialize_task(row) for row in task_rows],
    }


def normalize_payload(data: dict[str, Any], fallback: dict[str, str], keys: list[str]) -> dict[str, str]:
    normalized = dict(fallback)

    for key in keys:
        value = data.get(key, normalized[key])
        normalized[key] = str(value).strip() if value is not None else normalized[key]

    return normalized


def analyze_scene(
    scene_row: sqlite3.Row,
    workspace_dir: Path,
    video_path: Path,
    config: dict[str, str],
) -> dict[str, str]:
    frame_paths = [
        workspace_dir / str(scene_row["first_frame"]),
        workspace_dir / str(scene_row["video_frame"]),
        workspace_dir / str(scene_row["last_frame"]),
    ]
    processing_runtime = get_processing_runtime(True)
    ocr_text = str(scene_row["ocr_text"] or "").strip()
    asr_text = str(scene_row["asr_text"] or "").strip()
    audio = {
        "audioRhythm": str(scene_row["audio_rhythm"] or "").strip(),
        "audioMood": str(scene_row["audio_mood"] or "").strip(),
    }

    if not ocr_text:
        ocr_text = detect_scene_ocr(
            frame_paths,
            ocr_region=None,
            prefer_cuda=processing_runtime["activeDevice"] == "cuda",
        )

    if not asr_text:
        asr_text = transcribe_scene_audio(
            video_path,
            float(scene_row["start_seconds"]),
            float(scene_row["end_seconds"]),
            prefer_cuda=processing_runtime["activeDevice"] == "cuda",
        )

    if not audio["audioRhythm"] or not audio["audioMood"]:
        audio = analyze_audio_segment(
            video_path,
            float(scene_row["start_seconds"]),
            float(scene_row["end_seconds"]),
        )
    fallback = fallback_scene_analysis(
        scene_row["title"],
        scene_row["start_seconds"],
        scene_row["end_seconds"],
    )
    fallback["ocrText"] = ocr_text
    fallback["asrText"] = asr_text
    fallback["audioRhythm"] = audio["audioRhythm"]
    fallback["audioMood"] = audio["audioMood"]

    if not has_model_config(config):
        return fallback

    frame_path = workspace_dir / str(scene_row["video_frame"])

    if not frame_path.exists():
        return fallback

    try:
        content = post_chat_completion(
            config,
            [
                {
                    "role": "system",
                    "content": (
                        "Return JSON only with keys: visualSummary, characters, subject, setting, action, "
                        "composition, style, camera, cameraMotion, lighting, emotion, keyObjects, "
                        "ocrText, asrText, audioRhythm, audioMood."
                    ),
                },
                {
                    "role": "user",
                    "content": [
                        {
                            "type": "text",
                            "text": (
                                f"Analyze scene '{scene_row['title']}' from "
                                f"{scene_row['start_seconds']:.1f}s to {scene_row['end_seconds']:.1f}s."
                            ),
                        },
                        {"type": "text", "text": f"OCR: {ocr_text or 'none'}"},
                        {"type": "text", "text": f"ASR: {asr_text or 'none'}"},
                        {
                            "type": "text",
                            "text": (
                                f"Audio rhythm: {audio['audioRhythm']}. "
                                f"Audio mood: {audio['audioMood']}."
                            ),
                        },
                        {"type": "image_url", "image_url": {"url": image_to_data_url(frame_paths[0])}},
                        {"type": "image_url", "image_url": {"url": image_to_data_url(frame_path)}},
                        {"type": "image_url", "image_url": {"url": image_to_data_url(frame_paths[-1])}},
                    ],
                },
            ],
            max_tokens=500,
        )
        parsed = parse_json_object(content)
    except Exception:
        return fallback

    return normalize_payload(parsed, fallback, ANALYSIS_FIELDS)


def compose_scene_draft(
    scene_row: sqlite3.Row,
    analysis: dict[str, str],
    character_prompt: str,
    config: dict[str, str],
) -> dict[str, str]:
    fallback = {
        **analysis,
        **fallback_scene_draft(
            scene_row["title"],
            scene_row["start_seconds"],
            scene_row["end_seconds"],
            character_prompt,
        ),
    }

    if not has_model_config(config):
        return normalize_payload(fallback, fallback, PROMPT_FIELDS)

    try:
        content = post_chat_completion(
            config,
            [
                {
                    "role": "system",
                    "content": (
                        "Return JSON only with keys: visualSummary, characters, subject, setting, action, "
                        "composition, style, camera, cameraMotion, lighting, emotion, keyObjects, "
                        "ocrText, asrText, audioRhythm, audioMood, videoPrompt, imagePrompt, splitPrompt, "
                        "scenePrompt, motionPrompt, negativePrompt, rewrittenCopy, characterPrompt."
                    ),
                },
                {
                    "role": "user",
                    "content": json.dumps(
                        {
                            "sceneTitle": scene_row["title"],
                            "range": format_scene_range(scene_row["start_seconds"], scene_row["end_seconds"]),
                            "analysis": analysis,
                            "characterPrompt": character_prompt,
                            "task": "Generate replication prompts and rewritten copy while preserving the original camera rhythm.",
                        }
                    ),
                },
            ],
            max_tokens=700,
        )
        parsed = parse_json_object(content)
    except Exception:
        return normalize_payload(fallback, fallback, PROMPT_FIELDS)

    return normalize_payload(parsed, fallback, PROMPT_FIELDS)
