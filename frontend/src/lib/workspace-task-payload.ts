import type { GenerationTask } from "../types/workspace";

export type WorkspaceTaskPayloadPreview = {
  videoPrompt?: string;
  imagePrompt?: string;
  scenePrompt?: string;
  motionPrompt?: string;
  negativePrompt?: string;
  characterPrompt?: string;
  rewrittenCopy?: string;
};

export const parseWorkspaceTaskPayload = (
  payload: string,
): WorkspaceTaskPayloadPreview | null => {
  try {
    return JSON.parse(payload) as WorkspaceTaskPayloadPreview;
  } catch {
    return null;
  }
};

export const getWorkspaceTaskSyncLabel = (task: GenerationTask) =>
  task.updatedAt > task.createdAt ? "Synced" : "Queued";

export const buildWorkspaceI2vPackText = (payload: WorkspaceTaskPayloadPreview) =>
  [
    ["Image Prompt", payload.imagePrompt ?? ""],
    ["Video Prompt", payload.videoPrompt ?? ""],
    ["Scene Prompt", payload.scenePrompt ?? ""],
    ["Motion Prompt", payload.motionPrompt ?? ""],
    ["Negative Prompt", payload.negativePrompt ?? ""],
  ]
    .filter(([, value]) => value.trim())
    .map(([label, value]) => `${label}: ${value}`)
    .join("\n\n");
