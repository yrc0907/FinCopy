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

export type WorkspaceRegion = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type WorkspaceProcessingRuntime = {
  cudaAvailable: boolean;
  activeDevice: string;
  warning: string;
  ocrEngine: string;
  asrEngine: string;
};

export type WorkspaceProcessing = {
  ocrEnabled: boolean;
  asrEnabled: boolean;
  preferCuda: boolean;
  ocrRegion: WorkspaceRegion;
  runtime: WorkspaceProcessingRuntime;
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
  lighting?: string;
  emotion?: string;
  keyObjects?: string;
  ocrText?: string;
  asrText?: string;
  audioRhythm?: string;
  audioMood?: string;
  videoPrompt: string;
  imagePrompt: string;
  splitPrompt: string;
  scenePrompt: string;
  motionPrompt: string;
  negativePrompt: string;
  rewrittenCopy: string;
  characterPrompt: string;
};

export type SceneDraftPatchPayload = Partial<
  Pick<
    WorkspaceDraft,
    | "videoPrompt"
    | "imagePrompt"
    | "splitPrompt"
    | "scenePrompt"
    | "motionPrompt"
    | "negativePrompt"
    | "rewrittenCopy"
    | "characterPrompt"
  >
>;

export type WorkspaceScene = {
  id: string;
  title: string;
  range: string;
  status: WorkspaceSceneStatus;
  firstFrame: string;
  lastFrame: string;
  videoFrame: string;
  clipVideo: string;
  videoPrompt: string;
  imagePrompt: string;
  splitPrompt: string;
  scenePrompt: string;
  motionPrompt: string;
  negativePrompt: string;
  ocrText: string;
  asrText: string;
  audioRhythm: string;
  audioMood: string;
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

export type WorkspacePayload = {
  project: ProjectItem;
  workflow: WorkspaceWorkflow;
  processing: WorkspaceProcessing;
  scenes: WorkspaceScene[];
  generationTasks: GenerationTask[];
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

export type WorkspaceProcessingPayload = Omit<WorkspaceProcessing, "runtime">;
