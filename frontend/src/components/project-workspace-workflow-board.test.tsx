import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ProjectWorkspace } from "./project-workspace";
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
    analysisStatus: "ready",
    generationStatus: "ready",
  },
  processing: {
    ocrEnabled: true,
    asrEnabled: false,
    preferCuda: true,
    ocrRegion: {
      x: 0.16,
      y: 0.76,
      width: 0.68,
      height: 0.14,
    },
    runtime: {
      cudaAvailable: true,
      activeDevice: "cuda",
      warning: "",
      ocrEngine: "easyocr",
      asrEngine: "openai-whisper",
    },
  },
  scenes: [
    {
      id: "scene-1",
      title: "Scene 1",
      range: "0.0s - 6.0s",
      status: "draft",
      firstFrame: "https://example.com/scene-1-first.jpg",
      lastFrame: "https://example.com/scene-1-last.jpg",
      videoFrame: "https://example.com/scene-1-middle.jpg",
      clipVideo: "https://example.com/scene-1-clip.mp4",
      videoPrompt: "Video prompt 1",
      imagePrompt: "Image prompt 1",
      splitPrompt: "Split prompt 1",
      scenePrompt: "Scene prompt 1",
      motionPrompt: "Motion prompt 1",
      negativePrompt: "Negative prompt 1",
      ocrText: "OCR text 1",
      asrText: "ASR text 1",
      audioRhythm: "steady",
      audioMood: "warm",
      references: [],
      splitItems: [],
      draft: {
        visualSummary: "Visual summary 1",
        characters: "robotics host",
        subject: "host",
        setting: "studio",
        action: "turning",
        composition: "center frame",
        style: "cinematic",
        camera: "push in",
        cameraMotion: "slow push in",
        lighting: "soft key light",
        emotion: "focused",
        keyObjects: "glass table",
        ocrText: "OCR text 1",
        asrText: "ASR text 1",
        audioRhythm: "steady",
        audioMood: "warm",
        videoPrompt: "Video prompt 1",
        imagePrompt: "Image prompt 1",
        splitPrompt: "Split prompt 1",
        scenePrompt: "Scene prompt 1",
        motionPrompt: "Motion prompt 1",
        negativePrompt: "Negative prompt 1",
        rewrittenCopy: "Rewritten copy 1",
        characterPrompt: "robotics host",
      },
    },
    {
      id: "scene-2",
      title: "Scene 2",
      range: "6.0s - 12.0s",
      status: "ready",
      firstFrame: "https://example.com/scene-2-first.jpg",
      lastFrame: "https://example.com/scene-2-last.jpg",
      videoFrame: "https://example.com/scene-2-middle.jpg",
      clipVideo: "https://example.com/scene-2-clip.mp4",
      videoPrompt: "Video prompt 2",
      imagePrompt: "Image prompt 2",
      splitPrompt: "Split prompt 2",
      scenePrompt: "Scene prompt 2",
      motionPrompt: "Motion prompt 2",
      negativePrompt: "Negative prompt 2",
      ocrText: "OCR text 2",
      asrText: "ASR text 2",
      audioRhythm: "punchy",
      audioMood: "bright",
      references: [],
      splitItems: [],
      draft: {
        visualSummary: "Visual summary 2",
        characters: "new lead",
        subject: "lead",
        setting: "street",
        action: "walking",
        composition: "low angle",
        style: "commercial",
        camera: "tracking",
        cameraMotion: "left to right",
        lighting: "daylight",
        emotion: "curious",
        keyObjects: "bag, storefront",
        ocrText: "OCR text 2",
        asrText: "ASR text 2",
        audioRhythm: "punchy",
        audioMood: "bright",
        videoPrompt: "Video prompt 2",
        imagePrompt: "Image prompt 2",
        splitPrompt: "Split prompt 2",
        scenePrompt: "Scene prompt 2",
        motionPrompt: "Motion prompt 2",
        negativePrompt: "Negative prompt 2",
        rewrittenCopy: "Rewritten copy 2",
        characterPrompt: "new lead",
      },
    },
  ],
  generationTasks: [
    {
      id: "task-1",
      sceneId: "scene-1",
      provider: "manual",
      status: "queued",
      payload: JSON.stringify({
        scenePrompt: "Scene prompt 1",
        characterPrompt: "robotics host",
        rewrittenCopy: "Rewritten copy 1",
      }),
      createdAt: 0,
      updatedAt: 0,
    },
  ],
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

describe("ProjectWorkspace workflow board", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    workspaceApiMocks.fetchProjectWorkspace.mockResolvedValue(workspacePayload);
  });

  it("shows a workflow rail and lets users switch the active workspace stage", async () => {
    render(
      <ProjectWorkspace
        project={workspacePayload.project}
        settings={settings}
        onBack={() => {}}
      />,
    );

    expect(await screen.findByRole("button", { name: "Workflow Scenes" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByText("Scene Explorer")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Workflow Draft" }));
    expect(screen.getByRole("button", { name: "Workflow Draft" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByText("Draft Workspace")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Workflow Tasks" }));
    expect(screen.getByText("Task Board")).toBeInTheDocument();
  });

  it("keeps a selected-scene detail rail and updates it when another scene is opened", async () => {
    render(
      <ProjectWorkspace
        project={workspacePayload.project}
        settings={settings}
        onBack={() => {}}
      />,
    );

    expect(await screen.findByLabelText("Scene detail panel")).toHaveTextContent("Scene 1");
    expect(screen.getByLabelText("Scene detail preview")).toHaveAttribute(
      "src",
      "https://example.com/scene-1-clip.mp4",
    );

    fireEvent.click(screen.getByRole("button", { name: "Open Scene 2" }));

    expect(screen.getByLabelText("Scene detail panel")).toHaveTextContent("Scene 2");
    expect(screen.getByLabelText("Scene detail panel")).toHaveTextContent("Rewritten copy 2");
    expect(screen.getByLabelText("Scene detail preview")).toHaveAttribute(
      "src",
      "https://example.com/scene-2-clip.mp4",
    );
  });
});
