import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ProjectWorkspace } from "./project-workspace";
import { ProjectWorkspaceProcessingPanel } from "./project-workspace-processing-panel";
import type { SystemConfig } from "../types/settings";
import type { WorkspacePayload } from "../types/workspace";

const workspacePayload = {
  project: {
    id: "project-1",
    name: "Luxury Brand Portrait",
    meta: "Demo Project",
    createdAt: 0,
    updatedAt: 0,
    deletedAt: null,
    thumb: "https://example.com/source.mp4",
    isVideo: true,
  },
  workflow: {
    ingestStatus: "ready",
    analysisStatus: "idle",
    generationStatus: "idle",
  },
  processing: {
    ocrEnabled: false,
    asrEnabled: false,
    preferCuda: true,
    ocrRegion: {
      x: 0.16,
      y: 0.76,
      width: 0.68,
      height: 0.14,
    },
    runtime: {
      cudaAvailable: false,
      activeDevice: "cpu",
      warning: "CUDA unavailable. Falling back to CPU.",
      ocrEngine: "easyocr",
      asrEngine: "openai-whisper",
    },
  },
  scenes: [
    {
      id: "scene-1",
      title: "Scene 1",
      range: "0.0s - 6.0s",
      status: "ready",
      firstFrame: "https://example.com/first.jpg",
      lastFrame: "https://example.com/last.jpg",
      videoFrame: "https://example.com/mid.jpg",
      clipVideo: "https://example.com/scene-1-clip.mp4",
      videoPrompt: "",
      imagePrompt: "",
      splitPrompt: "",
      scenePrompt: "",
      motionPrompt: "",
      negativePrompt: "",
      ocrText: "",
      asrText: "",
      audioRhythm: "steady",
      audioMood: "warm",
      references: [],
      splitItems: [],
      draft: null,
    },
  ],
  generationTasks: [],
} as unknown as WorkspacePayload;

const workspaceApiMocks = vi.hoisted(() => ({
  fetchProjectWorkspace: vi.fn(),
  ingestProjectVideo: vi.fn(),
  startProjectIngest: vi.fn(),
  fetchProjectIngestStatus: vi.fn(),
  generateProjectDrafts: vi.fn(),
  generateProjectSceneDraft: vi.fn(),
  updateProjectSceneDraft: vi.fn(),
  createGenerationTasks: vi.fn(),
  updateProjectProcessing: vi.fn(),
}));

vi.mock("../lib/workspace", () => ({
  fetchProjectWorkspace: workspaceApiMocks.fetchProjectWorkspace,
  ingestProjectVideo: workspaceApiMocks.ingestProjectVideo,
  startProjectIngest: workspaceApiMocks.startProjectIngest,
  fetchProjectIngestStatus: workspaceApiMocks.fetchProjectIngestStatus,
  generateProjectDrafts: workspaceApiMocks.generateProjectDrafts,
  generateProjectSceneDraft: workspaceApiMocks.generateProjectSceneDraft,
  updateProjectSceneDraft: workspaceApiMocks.updateProjectSceneDraft,
  createGenerationTasks: workspaceApiMocks.createGenerationTasks,
  updateProjectProcessing: workspaceApiMocks.updateProjectProcessing,
}));

const settings: SystemConfig = {
  vlmConfigs: [{ id: 1, endpoint: "", key: "", model: "gpt-4o-mini", status: "idle" }],
  llmConfigs: [{ id: 2, endpoint: "", key: "", model: "gpt-4o-mini", status: "idle" }],
  ttsConfig: { voice: "", text: "", status: "idle" },
};

describe("ProjectWorkspace processing", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    workspaceApiMocks.fetchProjectWorkspace.mockResolvedValue(workspacePayload);
    workspaceApiMocks.updateProjectProcessing.mockResolvedValue({
      ...workspacePayload,
      processing: {
        ...workspacePayload.processing,
        ocrEnabled: true,
        asrEnabled: true,
      },
    });
    workspaceApiMocks.startProjectIngest.mockResolvedValue({
      projectId: "project-1",
      status: "running",
      progress: 18,
      message: "Detecting shots",
      error: "",
    });
    workspaceApiMocks.fetchProjectIngestStatus.mockResolvedValue({
      projectId: "project-1",
      status: "ready",
      progress: 100,
      message: "Scenes ready",
      error: "",
    });
  });

  it("applies project processing settings and reruns ingest", async () => {
    render(
      <ProjectWorkspace
        project={workspacePayload.project}
        settings={settings}
        onBack={() => {}}
      />,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Workflow OCR / ASR" }));

    const ocrButton = await screen.findByRole("button", { name: "OCR" });
    screen.getByRole("button", { name: "ASR" });
    expect(screen.getByRole("button", { name: "CUDA" })).toBeInTheDocument();
    expect(ocrButton).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Apply OCR ASR/i }));

    await waitFor(() => {
      expect(workspaceApiMocks.updateProjectProcessing).toHaveBeenCalledWith("project-1", {
        ocrEnabled: false,
        asrEnabled: false,
        preferCuda: true,
        ocrRegion: {
          x: 0.16,
          y: 0.76,
          width: 0.68,
          height: 0.14,
        },
      });
    });

    await waitFor(() => {
      expect(workspaceApiMocks.startProjectIngest).toHaveBeenCalledWith("project-1");
    });
  });

  it("keeps the OCR panel content compact instead of stretching a full-width preview area", () => {
    const onApply = vi.fn().mockResolvedValue(undefined);

    render(
      <ProjectWorkspaceProcessingPanel
        processing={workspacePayload.processing}
        sourceVideo={workspacePayload.project.thumb ?? ""}
        onApply={onApply}
      />,
    );

    expect(screen.getByTestId("processing-panel-shell")).toHaveClass("mx-auto");
    expect(screen.getByTestId("processing-panel-shell")).toHaveClass("max-w-[1040px]");
    expect(screen.getByTestId("processing-preview-rail")).toHaveClass("lg:max-w-[320px]");
  });
});
