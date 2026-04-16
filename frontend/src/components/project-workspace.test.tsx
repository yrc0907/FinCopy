import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ProjectWorkspace } from "./project-workspace";
import type { WorkspacePayload } from "../types/workspace";
import type { SystemConfig } from "../types/settings";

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
      videoPrompt: "Keep the cinematic motion and replace the subject.",
      imagePrompt: "Reference frame with the new character.",
      splitPrompt: "Split the same camera rhythm into storyboard beats.",
      references: [{ id: "scene-1-first", label: "First Frame", image: "https://example.com/first.jpg" }],
      splitItems: [{ id: "scene-1-split", label: "Storyboard" }],
      draft: {
        visualSummary: "A bright portrait scene.",
        subject: "model",
        setting: "studio",
        action: "turning",
        composition: "center frame",
        style: "cinematic",
        camera: "push in",
        videoPrompt: "Keep the cinematic motion and replace the subject.",
        imagePrompt: "Reference frame with the new character.",
        splitPrompt: "Split the same camera rhythm into storyboard beats.",
        rewrittenCopy: "New copy",
        characterPrompt: "robotics host",
      },
    },
  ],
  generationTasks: [],
  storyBeats: [
    {
      id: "beat-1",
      title: "Hospital Hook",
      startSeconds: 0,
      endSeconds: 6,
      sceneIds: ["scene-1"],
      summary: "A dramatic hospital beat with a new protagonist setup.",
      characters: "robotics host",
      setting: "studio",
      emotion: "tense",
      asrText: "Please stay with me.",
      ocrText: "Emergency",
      mergeConfidence: 0.88,
      relationType: "continuous",
    },
  ],
  story: {
    title: "Hospital Hook",
    hook: "A dramatic hospital beat with a new protagonist setup.",
    summary: "A dramatic hospital beat with a new protagonist setup.",
    beats: ["Hospital Hook"],
  },
};

const workspaceApiMocks = vi.hoisted(() => ({
  fetchProjectWorkspace: vi.fn(),
  ingestProjectVideo: vi.fn(),
  startProjectIngest: vi.fn(),
  fetchProjectIngestStatus: vi.fn(),
  generateProjectDrafts: vi.fn(),
  createGenerationTasks: vi.fn(),
}));

vi.mock("../lib/workspace", () => ({
  fetchProjectWorkspace: workspaceApiMocks.fetchProjectWorkspace,
  ingestProjectVideo: workspaceApiMocks.ingestProjectVideo,
  startProjectIngest: workspaceApiMocks.startProjectIngest,
  fetchProjectIngestStatus: workspaceApiMocks.fetchProjectIngestStatus,
  generateProjectDrafts: workspaceApiMocks.generateProjectDrafts,
  createGenerationTasks: workspaceApiMocks.createGenerationTasks,
}));

const settings: SystemConfig = {
  vlmConfigs: [{ id: 1, endpoint: "", key: "", model: "gpt-4o-mini", status: "idle" }],
  llmConfigs: [{ id: 2, endpoint: "", key: "", model: "gpt-4o-mini", status: "idle" }],
  ttsConfig: { voice: "", text: "", status: "idle" },
};

describe("ProjectWorkspace", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    workspaceApiMocks.fetchProjectWorkspace.mockResolvedValue(workspacePayload);
    workspaceApiMocks.ingestProjectVideo.mockResolvedValue(workspacePayload);
    workspaceApiMocks.startProjectIngest.mockResolvedValue({
      projectId: "project-1",
      status: "running",
      progress: 8,
      message: "Reading video",
    });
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
    workspaceApiMocks.generateProjectDrafts.mockResolvedValue(workspacePayload);
    workspaceApiMocks.createGenerationTasks.mockResolvedValue({
      ...workspacePayload,
      generationTasks: [
        {
          id: "task-1",
          sceneId: "scene-1",
          status: "queued",
          provider: "manual",
          payload: "{}",
          createdAt: 0,
          updatedAt: 0,
        },
      ],
    });
  });

  it("loads workspace scenes and triggers the replication workflow actions", async () => {
    render(
      <ProjectWorkspace
        project={{
          id: "project-1",
          name: "Luxury Brand Portrait",
          meta: "Demo Project",
          createdAt: 0,
          updatedAt: 0,
          deletedAt: null,
        }}
        settings={settings}
        onBack={() => {}}
      />,
    );

    expect(await screen.findByText("Luxury Brand Portrait")).toBeInTheDocument();
    expect(screen.getByText("Scene 1")).toBeInTheDocument();
    expect(screen.getByText("Keep the cinematic motion and replace the subject.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Ingest/i }));
    await waitFor(() => {
      expect(workspaceApiMocks.startProjectIngest).toHaveBeenCalledWith("project-1");
      expect(workspaceApiMocks.fetchProjectIngestStatus).toHaveBeenCalledWith("project-1");
      expect(workspaceApiMocks.fetchProjectWorkspace).toHaveBeenCalledTimes(2);
    });
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Draft/i })).not.toBeDisabled();
    });

    fireEvent.click(screen.getByRole("button", { name: /Draft/i }));
    await waitFor(() => {
      expect(workspaceApiMocks.generateProjectDrafts).toHaveBeenCalledWith("project-1", {
        characterPrompt: "A new protagonist with the same shot rhythm",
        vlmConfig: settings.vlmConfigs[0],
        llmConfig: settings.llmConfigs[0],
      });
    });

    fireEvent.click(screen.getByRole("button", { name: /Create Tasks/i }));
    await waitFor(() => {
      expect(workspaceApiMocks.createGenerationTasks).toHaveBeenCalledWith("project-1", {
        provider: "manual",
        sceneIds: ["scene-1"],
      });
    });
  });

  it("auto-ingests an uploaded video project and shows preparing scenes before the results arrive", async () => {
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
    const partialWorkspace: WorkspacePayload = {
      ...workspacePayload,
      workflow: {
        ingestStatus: "running",
        analysisStatus: "idle",
        generationStatus: "idle",
      },
    };

    workspaceApiMocks.fetchProjectWorkspace.mockResolvedValueOnce(idleWorkspace);
    workspaceApiMocks.fetchProjectWorkspace.mockResolvedValueOnce(partialWorkspace);
    workspaceApiMocks.fetchProjectIngestStatus
      .mockResolvedValueOnce({
        projectId: "project-1",
        status: "running",
        progress: 54,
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
        project={{
          id: "project-1",
          name: "Luxury Brand Portrait",
          meta: "Demo Project",
          createdAt: 0,
          updatedAt: 0,
          deletedAt: null,
          thumb: "https://example.com/source.mp4",
          isVideo: true,
        }}
        settings={settings}
        onBack={() => {}}
      />,
    );

    expect(await screen.findByText("Preparing scenes")).toBeInTheDocument();
    await waitFor(() => {
      expect(workspaceApiMocks.startProjectIngest).toHaveBeenCalledWith("project-1");
    });
    expect(await screen.findByText("Scene 1")).toBeInTheDocument();
    expect(await screen.findByText("54%")).toBeInTheDocument();
    expect(screen.getByText("Extracting scenes")).toBeInTheDocument();
    expect(screen.queryByText("Building the scene timeline")).not.toBeInTheDocument();
  });

  it("opens an inline scene preview player when Preview is clicked", async () => {
    render(
      <ProjectWorkspace
        project={{
          id: "project-1",
          name: "Luxury Brand Portrait",
          meta: "Demo Project",
          createdAt: 0,
          updatedAt: 0,
          deletedAt: null,
          thumb: "https://example.com/source.mp4",
          isVideo: true,
        }}
        settings={settings}
        onBack={() => {}}
      />,
    );

    expect(await screen.findByText("Scene 1")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Preview Scene 1/i }));

    const previewPlayer = await screen.findByLabelText("Scene 1 clip preview");
    expect(previewPlayer).toBeInTheDocument();
    expect(previewPlayer).toHaveAttribute("src", "https://example.com/source.mp4");
  });

  it("renders the story summary and beat cards above the scene list", async () => {
    render(
      <ProjectWorkspace
        project={{
          id: "project-1",
          name: "Luxury Brand Portrait",
          meta: "Demo Project",
          createdAt: 0,
          updatedAt: 0,
          deletedAt: null,
          thumb: "https://example.com/source.mp4",
          isVideo: true,
        }}
        settings={settings}
        onBack={() => {}}
      />,
    );

    expect(await screen.findByRole("heading", { name: "Hospital Hook", level: 2 })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Hospital Hook", level: 3 })).toBeInTheDocument();
    expect(
      screen.getAllByText("A dramatic hospital beat with a new protagonist setup.").length,
    ).toBeGreaterThan(1);
    expect(screen.getByText("Please stay with me.")).toBeInTheDocument();
  });
});
