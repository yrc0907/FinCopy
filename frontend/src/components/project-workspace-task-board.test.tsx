import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ProjectWorkspace } from "./project-workspace";
import type { WorkspacePayload } from "../types/workspace";
import type { SystemConfig } from "../types/settings";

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

const workspacePayload: WorkspacePayload = {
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
    generationStatus: "queued",
  },
  processing: {
    ocrEnabled: false,
    asrEnabled: false,
    preferCuda: true,
    ocrRegion: { x: 0.16, y: 0.76, width: 0.68, height: 0.14 },
    runtime: {
      cudaAvailable: false,
      activeDevice: "cpu",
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
      firstFrame: "https://example.com/first.jpg",
      lastFrame: "https://example.com/last.jpg",
      videoFrame: "https://example.com/mid.jpg",
      clipVideo: "https://example.com/scene-1-clip.mp4",
      videoPrompt: "Keep the cinematic motion and replace the subject.",
      imagePrompt: "Reference frame with the new character.",
      splitPrompt: "Split the same camera rhythm into storyboard beats.",
      scenePrompt: "clean white studio, glossy floor, product ad mood",
      motionPrompt: "slow push in with subtle rightward drift",
      negativePrompt: "no blur, no extra limbs, no text artifacts",
      ocrText: "Limited drop",
      asrText: "Look at this finish.",
      audioRhythm: "steady",
      audioMood: "polished",
      references: [],
      splitItems: [],
      draft: {
        visualSummary: "A bright portrait scene.",
        characters: "robotics host",
        subject: "model",
        setting: "studio",
        action: "turning",
        composition: "center frame",
        style: "cinematic",
        camera: "push in",
        cameraMotion: "slow push in",
        lighting: "soft key light",
        emotion: "focused",
        keyObjects: "glass table, spotlight",
        ocrText: "Limited drop",
        asrText: "Look at this finish.",
        audioRhythm: "steady",
        audioMood: "polished",
        videoPrompt: "Keep the cinematic motion and replace the subject.",
        imagePrompt: "Reference frame with the new character.",
        splitPrompt: "Split the same camera rhythm into storyboard beats.",
        scenePrompt: "clean white studio, glossy floor, product ad mood",
        motionPrompt: "slow push in with subtle rightward drift",
        negativePrompt: "no blur, no extra limbs, no text artifacts",
        rewrittenCopy: "New copy",
        characterPrompt: "robotics host",
      },
    },
  ],
  generationTasks: [
    {
      id: "task-1",
      sceneId: "scene-1",
      status: "queued",
      provider: "manual",
      payload: JSON.stringify({
        imagePrompt: "Reference frame with the new character.",
        videoPrompt: "Keep the cinematic motion and replace the subject.",
        scenePrompt: "clean white studio, glossy floor, product ad mood",
        motionPrompt: "slow push in with subtle rightward drift",
        negativePrompt: "no blur, no extra limbs, no text artifacts",
        characterPrompt: "robotics host",
        rewrittenCopy: "New copy",
      }),
      createdAt: 0,
      updatedAt: 0,
    },
  ],
};

describe("ProjectWorkspaceTaskBoard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    workspaceApiMocks.fetchProjectWorkspace.mockResolvedValue(workspacePayload);
  });

  it("renders a task board with task payload details for existing scene tasks", async () => {
    render(
      <ProjectWorkspace
        project={workspacePayload.project}
        settings={settings}
        onBack={() => {}}
      />,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Workflow Tasks" }));

    expect(await screen.findByRole("heading", { name: "Task Board", level: 2 })).toBeInTheDocument();

    const taskBoard = screen.getByLabelText("Task Board");
    expect(within(taskBoard).getByText("Scene 1")).toBeInTheDocument();
    expect(within(taskBoard).getByText("manual")).toBeInTheDocument();
    expect(within(taskBoard).getByText("queued")).toBeInTheDocument();
    expect(
      within(taskBoard).getAllByText("clean white studio, glossy floor, product ad mood").length,
    ).toBeGreaterThan(0);
    expect(within(taskBoard).getByText("robotics host")).toBeInTheDocument();
  });

  it("shows the image-to-video prompt pack for each task", async () => {
    render(
      <ProjectWorkspace
        project={workspacePayload.project}
        settings={settings}
        onBack={() => {}}
      />,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Workflow Tasks" }));

    const taskBoard = await screen.findByLabelText("Task Board");
    expect(within(taskBoard).getByText("Image to Video")).toBeInTheDocument();
    expect(within(taskBoard).getByText("Reference frame with the new character.")).toBeInTheDocument();
    expect(within(taskBoard).getByText("Keep the cinematic motion and replace the subject.")).toBeInTheDocument();
    expect(within(taskBoard).getByText("slow push in with subtle rightward drift")).toBeInTheDocument();
    expect(within(taskBoard).getByText("no blur, no extra limbs, no text artifacts")).toBeInTheDocument();
    expect(within(taskBoard).getByRole("button", { name: /Copy I2V Pack/i })).toBeInTheDocument();
  });
});
