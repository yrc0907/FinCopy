import sqlite3
import time
from pathlib import Path
from typing import Any, Callable

from fastapi import APIRouter, Request
from pydantic import BaseModel

from workspace_processing import upsert_processing_settings
from workspace_support import build_workspace_payload

GetDbConnection = Callable[[], sqlite3.Connection]
FetchProjectOr404 = Callable[[sqlite3.Connection, str], sqlite3.Row]
SerializeProject = Callable[[sqlite3.Row, Request], dict[str, Any]]


class OcrRegionPayload(BaseModel):
    x: float
    y: float
    width: float
    height: float


class ProcessingSettingsPayload(BaseModel):
    ocrEnabled: bool = False
    asrEnabled: bool = False
    preferCuda: bool = True
    ocrRegion: OcrRegionPayload


def create_workspace_processing_router(
    get_db_connection: GetDbConnection,
    fetch_project_or_404: FetchProjectOr404,
    serialize_project: SerializeProject,
    _videos_dir: Path,
) -> APIRouter:
    router = APIRouter()

    @router.patch("/api/projects/{project_id}/processing")
    async def patch_project_processing(
        project_id: str,
        payload: ProcessingSettingsPayload,
        request: Request,
    ) -> dict[str, Any]:
        connection = get_db_connection()

        try:
            project_row = fetch_project_or_404(connection, project_id)
            upsert_processing_settings(
                connection,
                project_id,
                payload.model_dump(),
                int(time.time() * 1000),
            )
            connection.commit()
            project_row = fetch_project_or_404(connection, project_id)
            return build_workspace_payload(connection, request, project_row, serialize_project)
        finally:
            connection.close()

    return router
