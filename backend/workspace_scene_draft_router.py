import sqlite3
import time
from typing import Any, Callable

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, ConfigDict

from workspace_draft_service import sync_generation_task_payload, update_scene_draft_fields
from workspace_support import build_workspace_payload, load_scene_rows

GetDbConnection = Callable[[], sqlite3.Connection]
FetchProjectOr404 = Callable[[sqlite3.Connection, str], sqlite3.Row]
SerializeProject = Callable[[sqlite3.Row, Request], dict[str, Any]]


class SceneDraftPatchRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    videoPrompt: str | None = None
    imagePrompt: str | None = None
    splitPrompt: str | None = None
    scenePrompt: str | None = None
    motionPrompt: str | None = None
    negativePrompt: str | None = None
    rewrittenCopy: str | None = None
    characterPrompt: str | None = None


def create_workspace_scene_draft_router(
    get_db_connection: GetDbConnection,
    fetch_project_or_404: FetchProjectOr404,
    serialize_project: SerializeProject,
) -> APIRouter:
    router = APIRouter()

    @router.patch("/api/projects/{project_id}/scenes/{scene_id}/draft")
    async def patch_project_scene_draft(
        project_id: str,
        scene_id: str,
        payload: SceneDraftPatchRequest,
        request: Request,
    ) -> dict[str, Any]:
        connection = get_db_connection()

        try:
            project_row = fetch_project_or_404(connection, project_id)
            scene_rows = load_scene_rows(connection, project_id)

            if not scene_rows:
                raise HTTPException(status_code=400, detail="Please ingest the project before editing prompts.")

            if not any(scene_row["id"] == scene_id for scene_row in scene_rows):
                raise HTTPException(status_code=404, detail="Scene not found.")

            updates = payload.model_dump(exclude_none=True)

            if not updates:
                raise HTTPException(status_code=400, detail="No draft fields provided.")

            now = int(time.time() * 1000)
            draft = update_scene_draft_fields(connection, project_id, scene_id, updates, now)

            if draft is None:
                raise HTTPException(
                    status_code=400,
                    detail="Please generate a scene draft before editing prompt fields.",
                )

            sync_generation_task_payload(connection, project_id, scene_id, draft, now)
            connection.execute(
                "UPDATE projects SET updated_at = ? WHERE id = ?",
                (now, project_id),
            )
            connection.commit()
            project_row = fetch_project_or_404(connection, project_id)
            return build_workspace_payload(connection, request, project_row, serialize_project)
        finally:
            connection.close()

    return router
