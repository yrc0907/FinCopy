import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ProjectWorkspace } from "./project-workspace";
import type { WorkspacePayload } from "../types/workspace";
import type { SystemConfig } from "../types/settings";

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
    generationStatus: "idle",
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

describe("ProjectWorkspace ingest flow", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    workspaceApiMocks.fetchProjectWorkspace.mockResolvedValue(workspacePayload);
    workspaceApiMocks.startProjectIngest.mockResolvedValue({
      projectId: "project-1",
      status: "running",
      progress: 8,
      message: "Reading video",
    });
  });

  it("auto-ingests an uploaded video project and keeps the preparing state visible until scenes are ready", async () => {
    const idleWorkspace: WorkspacePayload = {
      ...workspacePayload,
      workflow: {
        ingestStatus: "idle",
        analysisStatus: "idle",
        generationStatus: "idle",
      },
      scenes: [],
      generationTasks: [],
    };

    workspaceApiMocks.fetchProjectWorkspace.mockResolvedValueOnce(idleWorkspace);
    workspaceApiMocks.fetchProjectWorkspace.mockResolvedValueOnce(workspacePayload);
    workspaceApiMocks.fetchProjectIngestStatus
      .mockResolvedValueOnce({
        projectId: "project-1",
        status: "running",
        progress: 54,
        message: "Extracting scenes",
      })
      .mockResolvedValue({
        projectId: "project-1",
        status: "ready",
        progress: 100,
        message: "Scenes ready",
      });

    render(
      <ProjectWorkspace
        project={workspacePayload.project}
        settings={settings}
        onBack={() => {}}
      />,
    );

    expect(await screen.findByText("Preparing scenes")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Open Scene 1" })).not.toBeInTheDocument();
    await waitFor(() => {
      expect(workspaceApiMocks.startProjectIngest).toHaveBeenCalledWith("project-1");
    });
    expect(await screen.findByText("54%")).toBeInTheDocument();
    expect(screen.getByText("Extracting scenes")).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Open Scene 1" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Workflow Scenes" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("keeps later workflow controls hidden while ingest is still preparing scenes", async () => {
    const idleWorkspace: WorkspacePayload = {
      ...workspacePayload,
      workflow: {
        ingestStatus: "idle",
        analysisStatus: "idle",
        generationStatus: "idle",
      },
      scenes: [],
      generationTasks: [],
    };
    const runningWorkspace: WorkspacePayload = {
      ...idleWorkspace,
      workflow: {
        ingestStatus: "running",
        analysisStatus: "idle",
        generationStatus: "idle",
      },
    };

    workspaceApiMocks.fetchProjectWorkspace.mockResolvedValueOnce(idleWorkspace);
    workspaceApiMocks.fetchProjectWorkspace.mockResolvedValueOnce(runningWorkspace);
    workspaceApiMocks.fetchProjectIngestStatus
      .mockResolvedValueOnce({
        projectId: "project-1",
        status: "running",
        progress: 26,
        message: "Extracting scenes",
      })
      .mockImplementation(
        () =>
          new Promise(() => {
            // Keep ingest running for this assertion window.
          }),
      );

    render(
      <ProjectWorkspace
        project={workspacePayload.project}
        settings={settings}
        onBack={() => {}}
      />,
    );

    expect(await screen.findByText("Preparing scenes")).toBeInTheDocument();
    expect(screen.queryByText("Character Prompt")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Draft$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Create Tasks/i })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Workflow Ingest" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.queryByRole("button", { name: "Open Scene 1" })).not.toBeInTheDocument();
  });
});
