import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import type { ProjectItem } from "../types/project";
import type { SystemConfig } from "../types/settings";
import type { WorkspaceIngestStatus, WorkspacePayload } from "../types/workspace";
import {
  createGenerationTasks,
  fetchProjectIngestStatus,
  fetchProjectWorkspace,
  generateProjectDrafts,
  startProjectIngest,
} from "../lib/workspace";
import {
  buildWorkspaceMetrics,
  workspaceActions,
  type WorkspaceActionId,
} from "./project-workspace-data";
import { ProjectWorkspaceSceneTable } from "./project-workspace-scene-table";
import { ProjectWorkspaceStoryPanel } from "./project-workspace-story-panel";
import { ProjectWorkspaceSummary } from "./project-workspace-summary";
import { ProjectWorkspaceToolbar } from "./project-workspace-toolbar";

type ProjectWorkspaceProps = {
  project: ProjectItem | null;
  settings: SystemConfig;
  onBack: () => void;
};

const DEFAULT_CHARACTER_PROMPT = "A new protagonist with the same shot rhythm";
const INGEST_POLL_DELAY_MS = 300;

const wait = (duration: number) =>
  new Promise((resolve) => {
    window.setTimeout(resolve, duration);
  });

const shouldAutoIngestWorkspace = (
  project: ProjectItem | null,
  payload: WorkspacePayload | null,
) =>
  Boolean(
    project?.isVideo &&
      payload &&
      payload.scenes.length === 0 &&
      ["idle", "running", "failed"].includes(payload.workflow.ingestStatus),
  );

export function ProjectWorkspace({
  project,
  settings,
  onBack,
}: ProjectWorkspaceProps) {
  const [workspace, setWorkspace] = useState<WorkspacePayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [preparingScenes, setPreparingScenes] = useState(false);
  const [ingestStatus, setIngestStatus] = useState<WorkspaceIngestStatus | null>(null);
  const [runningAction, setRunningAction] = useState<WorkspaceActionId | null>(null);
  const [characterPrompt, setCharacterPrompt] = useState(DEFAULT_CHARACTER_PROMPT);
  const autoIngestProjectIdRef = useRef<string | null>(null);
  const currentProjectIdRef = useRef<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(
    () => () => {
      mountedRef.current = false;
    },
    [],
  );

  useEffect(() => {
    currentProjectIdRef.current = project?.id ?? null;
  }, [project?.id]);

  useEffect(() => {
    let active = true;
    autoIngestProjectIdRef.current = null;
    setPreparingScenes(false);
    setIngestStatus(null);

    if (!project) {
      setWorkspace(null);
      return undefined;
    }

    const loadWorkspace = async () => {
      setLoading(true);

      try {
        const payload = await fetchProjectWorkspace(project.id);

        if (active) {
          setWorkspace(payload);
        }
      } catch (error) {
        if (!active) {
          return;
        }

        const message = error instanceof Error ? error.message : "Unable to load workspace.";
        toast.error(`Workspace load failed: ${message}`);
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void loadWorkspace();

    return () => {
      active = false;
    };
  }, [project]);

  useEffect(() => {
    if (!project || loading || preparingScenes || !shouldAutoIngestWorkspace(project, workspace)) {
      return;
    }

    if (autoIngestProjectIdRef.current === project.id) {
      return;
    }

    autoIngestProjectIdRef.current = project.id;
    const autoIngest = async () => {
      setPreparingScenes(true);

      try {
        await runIngestWithProgress(project.id);
      } catch (error) {
        if (!mountedRef.current || currentProjectIdRef.current !== project.id) {
          return;
        }

        const message = error instanceof Error ? error.message : "Unable to ingest scenes.";
        toast.error(`Workspace action failed: ${message}`);
      } finally {
        if (mountedRef.current && currentProjectIdRef.current === project.id) {
          setPreparingScenes(false);
        }
      }
    };

    void autoIngest();
  }, [loading, preparingScenes, project, workspace]);

  const applyIngestStatus = (
    projectId: string,
    status: WorkspaceIngestStatus,
  ) => {
    if (mountedRef.current && currentProjectIdRef.current === projectId) {
      setIngestStatus(status);
    }
  };

  const runIngestWithProgress = async (projectId: string) => {
    let status = await startProjectIngest(projectId);
    applyIngestStatus(projectId, status);

    while (status.status === "running") {
      await wait(INGEST_POLL_DELAY_MS);
      status = await fetchProjectIngestStatus(projectId);
      applyIngestStatus(projectId, status);

      const workspacePayload = await fetchProjectWorkspace(projectId);

      if (mountedRef.current && currentProjectIdRef.current === projectId) {
        setWorkspace(workspacePayload);
      }
    }

    if (status.status === "failed") {
      throw new Error(status.error || status.message || "Ingest failed.");
    }

    const payload = await fetchProjectWorkspace(projectId);

    if (mountedRef.current && currentProjectIdRef.current === projectId) {
      setWorkspace(payload);
    }
  };

  const runAction = async (actionId: WorkspaceActionId) => {
    if (!project) {
      return;
    }

    setRunningAction(actionId);

    try {
      if (actionId === "ingest") {
        setPreparingScenes(true);
        await runIngestWithProgress(project.id);
        toast.success("Scenes ingested.");
        return;
      }

      if (actionId === "drafts") {
        const payload = await generateProjectDrafts(project.id, {
          characterPrompt,
          vlmConfig: settings.vlmConfigs[0],
          llmConfig: settings.llmConfigs[0],
        });
        setWorkspace(payload);
        toast.success("Drafts generated.");
        return;
      }

      const sceneIds =
        workspace?.scenes.filter((scene) => scene.draft).map((scene) => scene.id) ?? [];

      const payload = await createGenerationTasks(project.id, {
        provider: "manual",
        sceneIds,
      });
      setWorkspace(payload);
      toast.success("Generation tasks created.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Action failed.";
      toast.error(`Workspace action failed: ${message}`);
    } finally {
      if (actionId === "ingest") {
        setPreparingScenes(false);
      }

      setRunningAction(null);
    }
  };

  const scenes = workspace?.scenes ?? [];
  const tasks = workspace?.generationTasks ?? [];
  const displayPreparing =
    (preparingScenes && scenes.length === 0) ||
    Boolean(project?.isVideo && loading && workspace === null);
  const workflow =
    workspace?.workflow ?? (project ? { ingestStatus: "idle", analysisStatus: "idle", generationStatus: "idle" } : null);
  const effectiveWorkflow =
    displayPreparing && workflow
      ? { ...workflow, ingestStatus: "running" }
      : workflow;
  const metrics = buildWorkspaceMetrics(scenes, tasks, effectiveWorkflow);
  const actionStates = workspaceActions.map((action) => {
    if (action.id === "drafts") {
      return {
        ...action,
        disabled: scenes.length === 0 || !!runningAction || displayPreparing,
      };
    }

    if (action.id === "tasks") {
      return {
        ...action,
        disabled:
          scenes.filter((scene) => scene.draft).length === 0 ||
          !!runningAction ||
          displayPreparing,
      };
    }

    return { ...action, disabled: !!runningAction || displayPreparing };
  });

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-black text-white">
      <div className="pointer-events-none absolute inset-0 fincap-gradient" />

      <div className="relative z-10 flex h-full flex-col">
        <div className="min-h-0 flex-1 p-4 md:p-6">
          <div className="glass flex h-full flex-col overflow-hidden rounded-[32px] border-white/[0.04] shadow-[0_40px_140px_rgba(0,0,0,0.55)] md:rounded-[40px]">
            <ProjectWorkspaceToolbar
              actions={actionStates}
              project={workspace?.project ?? project}
              workflow={effectiveWorkflow}
              runningAction={runningAction}
              characterPrompt={characterPrompt}
              onCharacterPromptChange={setCharacterPrompt}
              onAction={runAction}
              onBack={onBack}
            />
            <ProjectWorkspaceSummary metrics={metrics} />
            <ProjectWorkspaceStoryPanel
              story={workspace?.story ?? null}
              storyBeats={workspace?.storyBeats ?? []}
            />
            <ProjectWorkspaceSceneTable
              scenes={scenes}
              tasks={tasks}
              loading={loading}
              preparing={displayPreparing}
              ingestStatus={ingestStatus}
              sourceVideo={workspace?.project.thumb ?? project?.thumb ?? ""}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
