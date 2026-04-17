import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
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
      references: [{ id: "scene-1-first", label: "First Frame", image: "https://example.com/first.jpg" }],
      splitItems: [{ id: "scene-1-split", label: "Storyboard" }],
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

describe("ProjectWorkspace", () => {
  beforeEach(() => {
    vi.resetAllMocks();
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
    workspaceApiMocks.generateProjectSceneDraft.mockResolvedValue({
      ...workspacePayload,
      scenes: [
        {
          ...workspacePayload.scenes[0],
          draft: {
            ...workspacePayload.scenes[0].draft!,
            characterPrompt: "alternate lead",
            rewrittenCopy: "Alt copy",
            videoPrompt: "Rebuild the same luxury ad rhythm with an alternate lead.",
          },
          videoPrompt: "Rebuild the same luxury ad rhythm with an alternate lead.",
        },
      ],
    });
    workspaceApiMocks.updateProjectSceneDraft.mockResolvedValue({
      ...workspacePayload,
      scenes: [
        {
          ...workspacePayload.scenes[0],
          draft: {
            ...workspacePayload.scenes[0].draft!,
            scenePrompt: "updated scene prompt",
          },
          scenePrompt: "updated scene prompt",
        },
      ],
    });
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
      expect(screen.getByRole("button", { name: /^Draft$/i })).not.toBeDisabled();
    });

    fireEvent.click(screen.getByRole("button", { name: /^Draft$/i }));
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
    expect(previewPlayer).toHaveAttribute("src", "https://example.com/scene-1-clip.mp4");
  });

  it("renders the structured analysis and prompt pack fields for each scene", async () => {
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
    expect(screen.getByText("Lighting")).toBeInTheDocument();
    expect(screen.getByText("soft key light")).toBeInTheDocument();
    expect(screen.getByText("Scene Prompt")).toBeInTheDocument();
    expect(screen.getByText("clean white studio, glossy floor, product ad mood")).toBeInTheDocument();
    expect(screen.getByText("Motion Prompt")).toBeInTheDocument();
    expect(screen.getByText("slow push in with subtle rightward drift")).toBeInTheDocument();
    expect(screen.getByText("Negative Prompt")).toBeInTheDocument();
    expect(screen.getByText("no blur, no extra limbs, no text artifacts")).toBeInTheDocument();
  });

  it("lets users edit and save a scene prompt inside the prompt pack", async () => {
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

    fireEvent.click(screen.getByRole("button", { name: /Edit Scene Prompt/i }));
    fireEvent.change(screen.getByRole("textbox", { name: /Scene Prompt Editor/i }), {
      target: { value: "updated scene prompt" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Save Scene Prompt/i }));

    await waitFor(() => {
      expect(workspaceApiMocks.updateProjectSceneDraft).toHaveBeenCalledWith("project-1", "scene-1", {
        scenePrompt: "updated scene prompt",
      });
    });

    expect(await screen.findByText("updated scene prompt")).toBeInTheDocument();
  });

  it("shows synced task payload content after a prompt edit updates an existing task", async () => {
    const taskWorkspace: WorkspacePayload = {
      ...workspacePayload,
      generationTasks: [
        {
          id: "task-1",
          sceneId: "scene-1",
          status: "queued",
          provider: "manual",
          payload: JSON.stringify({
            scenePrompt: "clean white studio, glossy floor, product ad mood",
            characterPrompt: "robotics host",
            rewrittenCopy: "New copy",
          }),
          createdAt: 0,
          updatedAt: 0,
        },
      ],
    };

    workspaceApiMocks.fetchProjectWorkspace.mockResolvedValue(taskWorkspace);
    workspaceApiMocks.updateProjectSceneDraft.mockResolvedValue({
      ...taskWorkspace,
      scenes: [
        {
          ...taskWorkspace.scenes[0],
          draft: {
            ...taskWorkspace.scenes[0].draft!,
            scenePrompt: "updated scene prompt",
          },
          scenePrompt: "updated scene prompt",
        },
      ],
      generationTasks: [
        {
          ...taskWorkspace.generationTasks[0],
          payload: JSON.stringify({
            scenePrompt: "updated scene prompt",
            characterPrompt: "robotics host",
            rewrittenCopy: "New copy",
          }),
          updatedAt: 10,
        },
      ],
    });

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

    const taskPayload = await screen.findByLabelText("Scene 1 task payload");
    expect(
      within(taskPayload).getAllByText("clean white studio, glossy floor, product ad mood").length,
    ).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: /Edit Scene Prompt/i }));
    fireEvent.change(screen.getByRole("textbox", { name: /Scene Prompt Editor/i }), {
      target: { value: "updated scene prompt" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Save Scene Prompt/i }));

    await waitFor(() => {
      expect(
        within(screen.getByLabelText("Scene 1 task payload")).getAllByText("updated scene prompt").length,
      ).toBeGreaterThan(0);
    });
  });

  it("redrafts a single scene and refreshes the prompt pack in place", async () => {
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

    fireEvent.click(screen.getByRole("button", { name: /Redraft Scene 1/i }));

    await waitFor(() => {
      expect(workspaceApiMocks.generateProjectSceneDraft).toHaveBeenCalledWith("project-1", "scene-1", {
        characterPrompt: "robotics host",
        vlmConfig: settings.vlmConfigs[0],
        llmConfig: settings.llmConfigs[0],
      });
    });

    expect(await screen.findByText("alternate lead")).toBeInTheDocument();
    expect(screen.getAllByText("Alt copy").length).toBeGreaterThan(1);
    expect(
      screen.getByText("Rebuild the same luxury ad rhythm with an alternate lead."),
    ).toBeInTheDocument();
  });

  it("does not render the legacy story summary panel", async () => {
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
    expect(screen.queryByRole("heading", { name: "Hospital Hook", level: 2 })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Hospital Hook", level: 3 })).not.toBeInTheDocument();
    expect(screen.queryByText("Please stay with me.")).not.toBeInTheDocument();
  });
});
