import type {
  DraftGenerationPayload,
  GenerationTaskPayload,
  SceneDraftPatchPayload,
  WorkspaceIngestStatus,
  WorkspaceProcessingPayload,
  WorkspacePayload,
} from "../types/workspace";
import { ensureBackendReady, resolveBackendUrl } from "./backend-runtime";

const buildApiUrl = (path: string) => `${resolveBackendUrl()}${path}`;

const extractBackendError = async (response: Response) => {
  const fallback = `HTTP ${response.status}`;
  const text = await response.text();

  if (!text) {
    return fallback;
  }

  try {
    const parsed = JSON.parse(text) as { detail?: string; message?: string };
    return parsed.detail || parsed.message || fallback;
  } catch {
    return text.length > 160 ? `${text.slice(0, 157)}...` : text;
  }
};

const requestWorkspace = async (path: string, init?: RequestInit) => {
  await ensureBackendReady();
  const response = await fetch(buildApiUrl(path), init);

  if (!response.ok) {
    throw new Error(await extractBackendError(response));
  }

  return (await response.json()) as WorkspacePayload;
};

export const fetchProjectWorkspace = async (projectId: string) =>
  requestWorkspace(`/api/projects/${projectId}/workspace`);

export const ingestProjectVideo = async (projectId: string) =>
  requestWorkspace(`/api/projects/${projectId}/ingest`, {
    method: "POST",
  });

const requestIngestStatus = async (path: string, init?: RequestInit) => {
  await ensureBackendReady();
  const response = await fetch(buildApiUrl(path), init);

  if (!response.ok) {
    throw new Error(await extractBackendError(response));
  }

  return (await response.json()) as WorkspaceIngestStatus;
};

export const startProjectIngest = async (projectId: string) =>
  requestIngestStatus(`/api/projects/${projectId}/ingest/start`, {
    method: "POST",
  });

export const fetchProjectIngestStatus = async (projectId: string) =>
  requestIngestStatus(`/api/projects/${projectId}/ingest-status`);

export const updateProjectProcessing = async (
  projectId: string,
  payload: WorkspaceProcessingPayload,
) =>
  requestWorkspace(`/api/projects/${projectId}/processing`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

export const generateProjectDrafts = async (
  projectId: string,
  payload: DraftGenerationPayload,
) =>
  requestWorkspace(`/api/projects/${projectId}/drafts/generate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

export const generateProjectSceneDraft = async (
  projectId: string,
  sceneId: string,
  payload: DraftGenerationPayload,
) =>
  requestWorkspace(`/api/projects/${projectId}/scenes/${sceneId}/draft`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

export const updateProjectSceneDraft = async (
  projectId: string,
  sceneId: string,
  payload: SceneDraftPatchPayload,
) =>
  requestWorkspace(`/api/projects/${projectId}/scenes/${sceneId}/draft`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

export const createGenerationTasks = async (
  projectId: string,
  payload: GenerationTaskPayload,
) =>
  requestWorkspace(`/api/projects/${projectId}/generation-tasks`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
