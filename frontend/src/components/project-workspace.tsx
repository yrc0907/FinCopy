import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import type { ProjectItem } from "../types/project";
import type { SystemConfig } from "../types/settings";
import type {
  SceneDraftPatchPayload,
  WorkspaceIngestStatus,
  WorkspacePayload,
  WorkspaceProcessingPayload,
} from "../types/workspace";
import {
  createGenerationTasks,
  fetchProjectIngestStatus,
  fetchProjectWorkspace,
  generateProjectDrafts,
  generateProjectSceneDraft,
  startProjectIngest,
  updateProjectProcessing,
  updateProjectSceneDraft,
} from "../lib/workspace";
import {
  buildWorkspaceMetrics,
  buildWorkspaceStages,
  workspaceActions,
  type WorkspaceActionId,
  type WorkspaceStageId,
} from "./project-workspace-data";
import { ProjectWorkspaceSceneDetailPanel } from "./project-workspace-scene-detail-panel";
import { ProjectWorkspaceStagePanels } from "./project-workspace-stage-panels";
import { ProjectWorkspaceToolbar } from "./project-workspace-toolbar";
import { ProjectWorkspaceWorkflowNav } from "./project-workspace-workflow-nav";

type ProjectWorkspaceProps = {
  project: ProjectItem | null;
  settings: SystemConfig;
  onBack: () => void;
};

const DEFAULT_CHARACTER_PROMPT = "A new protagonist with the same shot rhythm";
const INGEST_POLL_DELAY_MS = 300;
const DEFAULT_PROCESSING = {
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
    warning: "",
    ocrEngine: "easyocr",
    asrEngine: "openai-whisper",
  },
};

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

const buildRunningWorkspaceShell = (payload: WorkspacePayload | null): WorkspacePayload | null => {
  if (!payload) {
    return null;
  }

  return {
    ...payload,
    workflow: {
      ...payload.workflow,
      ingestStatus: "running",
      analysisStatus: "idle",
      generationStatus: "idle",
    },
    scenes: [],
    generationTasks: [],
  };
};

const getDefaultStage = ({
  project,
  hasScenes,
  displayPreparing,
}: {
  project: ProjectItem | null;
  hasScenes: boolean;
  displayPreparing: boolean;
}): WorkspaceStageId => {
  if (displayPreparing) {
    return "ingest";
  }

  if (hasScenes) {
    return "scenes";
  }

  return project?.isVideo ? "source" : "draft";
};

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
  const [runningSceneDraftId, setRunningSceneDraftId] = useState<string | null>(null);
  const [savingSceneDraftId, setSavingSceneDraftId] = useState<string | null>(null);
  const [characterPrompt, setCharacterPrompt] = useState(DEFAULT_CHARACTER_PROMPT);
  const [activeStage, setActiveStage] = useState<WorkspaceStageId | null>(null);
  const [selectedSceneId, setSelectedSceneId] = useState<string | null>(null);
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
    setActiveStage(null);
    setSelectedSceneId(null);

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
      setActiveStage("ingest");
      setWorkspace((current) => buildRunningWorkspaceShell(current));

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

  const applyIngestStatus = (projectId: string, status: WorkspaceIngestStatus) => {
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
        setActiveStage("ingest");
        setWorkspace((current) => buildRunningWorkspaceShell(current));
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
        setActiveStage("draft");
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
      setActiveStage("tasks");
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

  const runSceneDraft = async (sceneId: string) => {
    if (!project || runningAction || runningSceneDraftId || savingSceneDraftId) {
      return;
    }

    const scene = workspace?.scenes.find((item) => item.id === sceneId);
    const effectiveCharacterPrompt = scene?.draft?.characterPrompt?.trim() || characterPrompt;
    setRunningSceneDraftId(sceneId);
    setActiveStage("draft");

    try {
      const payload = await generateProjectSceneDraft(project.id, sceneId, {
        characterPrompt: effectiveCharacterPrompt,
        vlmConfig: settings.vlmConfigs[0],
        llmConfig: settings.llmConfigs[0],
      });
      setWorkspace(payload);
      toast.success("Scene draft updated.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Action failed.";
      toast.error(`Workspace action failed: ${message}`);
    } finally {
      setRunningSceneDraftId(null);
    }
  };

  const saveSceneDraftPatch = async (
    sceneId: string,
    patch: SceneDraftPatchPayload,
  ) => {
    if (!project || runningAction || runningSceneDraftId || savingSceneDraftId) {
      return;
    }

    setSavingSceneDraftId(sceneId);
    setActiveStage("draft");

    try {
      const payload = await updateProjectSceneDraft(project.id, sceneId, patch);
      setWorkspace(payload);
      toast.success("Prompt updated.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Action failed.";
      toast.error(`Workspace action failed: ${message}`);
      throw error;
    } finally {
      setSavingSceneDraftId(null);
    }
  };

  const applyProcessingSettings = async (nextProcessing: WorkspaceProcessingPayload) => {
    if (!project) {
      return;
    }

    setRunningAction("ingest");
    setPreparingScenes(true);
    setActiveStage("ingest");

    try {
      const payload = await updateProjectProcessing(project.id, nextProcessing);
      setWorkspace(buildRunningWorkspaceShell(payload));

      if (
        payload.processing.runtime.warning &&
        nextProcessing.preferCuda &&
        (nextProcessing.ocrEnabled || nextProcessing.asrEnabled)
      ) {
        toast.warning(payload.processing.runtime.warning);
      }

      await runIngestWithProgress(project.id);
      toast.success("Processing updated.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update processing.";
      toast.error(`Workspace action failed: ${message}`);
      throw error;
    } finally {
      setPreparingScenes(false);
      setRunningAction(null);
    }
  };

  const scenes = workspace?.scenes ?? [];
  const tasks = workspace?.generationTasks ?? [];
  const hasScenes = scenes.length > 0;
  const hasDrafts = scenes.some((scene) => scene.draft);
  const processing = workspace?.processing ?? DEFAULT_PROCESSING;
  const sourceVideo = workspace?.project.thumb ?? project?.thumb ?? "";
  const displayPreparing =
    (preparingScenes && scenes.length === 0) ||
    Boolean(project?.isVideo && loading && workspace === null);
  const workflow =
    workspace?.workflow ??
    (project
      ? { ingestStatus: "idle", analysisStatus: "idle", generationStatus: "idle" }
      : null);
  const effectiveWorkflow =
    displayPreparing && workflow ? { ...workflow, ingestStatus: "running" } : workflow;
  const defaultStage = getDefaultStage({ project, hasScenes, displayPreparing });
  const resolvedStage =
    activeStage === null
      ? defaultStage
      : displayPreparing
        ? "ingest"
        : activeStage === "ingest" && hasScenes
          ? "scenes"
          : activeStage;
  const metrics = buildWorkspaceMetrics(scenes, tasks, effectiveWorkflow);
  const stages = buildWorkspaceStages({
    workflow: effectiveWorkflow,
    processing,
    scenes,
    tasks,
    preparing: displayPreparing,
  });
  const activeStageEntry = stages.find((stage) => stage.id === resolvedStage) ?? stages[0];
  const selectedScene = scenes.find((scene) => scene.id === selectedSceneId) ?? scenes[0] ?? null;
  const selectedTask =
    tasks.find((task) => task.sceneId === selectedScene?.id) ?? null;

  useEffect(() => {
    setSelectedSceneId((current) => {
      if (scenes.length === 0) {
        return null;
      }

      if (current && scenes.some((scene) => scene.id === current)) {
        return current;
      }

      return scenes[0].id;
    });
  }, [scenes]);

  useEffect(() => {
    setActiveStage((current) => {
      if (!current) {
        return defaultStage;
      }

      if (displayPreparing && current !== "ingest") {
        return "ingest";
      }

      if (!displayPreparing && current === "ingest" && hasScenes) {
        return "scenes";
      }

      return current;
    });
  }, [defaultStage, displayPreparing, hasScenes]);

  const actionStates = workspaceActions.map((action) => {
    if (action.id === "drafts") {
      return {
        ...action,
        disabled:
          scenes.length === 0 ||
          !!runningAction ||
          !!runningSceneDraftId ||
          !!savingSceneDraftId ||
          displayPreparing,
      };
    }

    if (action.id === "tasks") {
      return {
        ...action,
        disabled:
          scenes.filter((scene) => scene.draft).length === 0 ||
          !!runningAction ||
          !!runningSceneDraftId ||
          !!savingSceneDraftId ||
          displayPreparing,
      };
    }

    return {
      ...action,
      disabled:
        !!runningAction || !!runningSceneDraftId || !!savingSceneDraftId || displayPreparing,
    };
  });

  const visibleActions = actionStates.filter((action) => {
    if (action.id === "ingest") {
      return true;
    }

    if (action.id === "drafts") {
      return hasScenes;
    }

    return hasDrafts;
  });

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-black text-white">
      <div className="pointer-events-none absolute inset-0 fincap-gradient" />

      <div className="relative z-10 flex h-full flex-col">
        <div className="min-h-0 flex-1 p-4 md:p-6">
          <div className="glass flex h-full flex-col overflow-hidden rounded-[32px] border-white/[0.04] shadow-[0_40px_140px_rgba(0,0,0,0.55)] md:rounded-[40px]">
            <ProjectWorkspaceToolbar
              actions={visibleActions}
              project={workspace?.project ?? project}
              workflow={effectiveWorkflow}
              runningAction={runningAction}
              characterPrompt={characterPrompt}
              showCharacterPrompt={hasScenes && resolvedStage === "draft"}
              onCharacterPromptChange={setCharacterPrompt}
              onAction={runAction}
              onBack={onBack}
            />

            <div className="grid min-h-0 flex-1 xl:grid-cols-[250px_minmax(0,1fr)_360px]">
              <ProjectWorkspaceWorkflowNav
                stages={stages}
                activeStage={resolvedStage}
                onStageChange={(stageId) => {
                  setActiveStage(stageId);
                }}
              />

              <div className="min-h-0 bg-black/10">
                <ProjectWorkspaceStagePanels
                  activeStage={resolvedStage}
                  project={workspace?.project ?? project}
                  metrics={metrics}
                  processing={processing}
                  scenes={scenes}
                  tasks={tasks}
                  selectedScene={selectedScene}
                  selectedTask={selectedTask}
                  sourceVideo={sourceVideo}
                  loading={loading}
                  preparing={displayPreparing}
                  ingestStatus={ingestStatus}
                  processingDisabled={
                    !!runningAction ||
                    !!runningSceneDraftId ||
                    !!savingSceneDraftId ||
                    displayPreparing
                  }
                  disableSceneDrafts={
                    !!runningAction || !!savingSceneDraftId || displayPreparing
                  }
                  redraftingSceneId={runningSceneDraftId}
                  savingSceneDraftId={savingSceneDraftId}
                  onSelectScene={(sceneId) => {
                    setSelectedSceneId(sceneId);
                  }}
                  onApplyProcessing={applyProcessingSettings}
                  onSceneDraft={runSceneDraft}
                  onSceneDraftPatch={saveSceneDraftPatch}
                />
              </div>

              <ProjectWorkspaceSceneDetailPanel
                scene={selectedScene}
                task={selectedTask}
                sourceVideo={sourceVideo}
                activeStageLabel={activeStageEntry.label}
                stageStatus={activeStageEntry.status}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
