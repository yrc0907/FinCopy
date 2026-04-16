import type { ProjectItem } from "./project";
import type { ModelConfig } from "./settings";

export type WorkspaceSceneStatus = "ready" | "draft" | "generating";

export type WorkspaceReference = {
  id: string;
  label: string;
  image?: string;
};

export type WorkspaceSplitItem = {
  id: string;
  label: string;
  image?: string;
};

export type WorkspaceDraft = {
  visualSummary: string;
  characters?: string;
  subject: string;
  setting: string;
  action: string;
  composition: string;
  style: string;
  camera: string;
  cameraMotion?: string;
  emotion?: string;
  keyObjects?: string;
  ocrText?: string;
  asrText?: string;
  audioRhythm?: string;
  audioMood?: string;
  videoPrompt: string;
  imagePrompt: string;
  splitPrompt: string;
  rewrittenCopy: string;
  characterPrompt: string;
};

export type WorkspaceScene = {
  id: string;
  title: string;
  range: string;
  status: WorkspaceSceneStatus;
  firstFrame: string;
  lastFrame: string;
  videoFrame: string;
  videoPrompt: string;
  imagePrompt: string;
  splitPrompt: string;
  references: WorkspaceReference[];
  splitItems: WorkspaceSplitItem[];
  draft: WorkspaceDraft | null;
};

export type WorkspaceWorkflow = {
  ingestStatus: string;
  analysisStatus: string;
  generationStatus: string;
};

export type GenerationTask = {
  id: string;
  sceneId: string;
  provider: string;
  status: string;
  payload: string;
  createdAt: number;
  updatedAt: number;
};

export type StoryBeat = {
  id: string;
  title: string;
  startSeconds: number;
  endSeconds: number;
  sceneIds: string[];
  summary: string;
  characters: string;
  setting: string;
  emotion: string;
  asrText: string;
  ocrText: string;
  mergeConfidence: number;
  relationType: string;
};

export type StorySummary = {
  title: string;
  hook: string;
  summary: string;
  beats: string[];
};

export type WorkspacePayload = {
  project: ProjectItem;
  workflow: WorkspaceWorkflow;
  scenes: WorkspaceScene[];
  generationTasks: GenerationTask[];
  storyBeats: StoryBeat[];
  story: StorySummary;
};

export type WorkspaceIngestStatus = {
  projectId: string;
  status: string;
  progress: number;
  message: string;
  error: string;
};

export type DraftGenerationPayload = {
  characterPrompt: string;
  vlmConfig: ModelConfig;
  llmConfig: ModelConfig;
};

export type GenerationTaskPayload = {
  sceneIds: string[];
  provider: string;
};
