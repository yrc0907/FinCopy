import type { ReactNode } from "react";
import { Sparkles } from "lucide-react";

import type { ProjectItem } from "../types/project";
import type {
  GenerationTask,
  SceneDraftPatchPayload,
  WorkspaceIngestStatus,
  WorkspaceProcessing,
  WorkspaceProcessingPayload,
  WorkspaceScene,
} from "../types/workspace";
import type { WorkspaceMetric, WorkspaceStageId } from "./project-workspace-data";
import { ProjectWorkspaceProcessingPanel } from "./project-workspace-processing-panel";
import { ProjectWorkspacePromptCard } from "./project-workspace-prompt-card";
import { ProjectWorkspaceTaskBoard } from "./project-workspace-task-board";
import { ProjectWorkspaceTaskPayload } from "./project-workspace-task-payload";

type ProjectWorkspaceStagePanelsProps = {
  activeStage: WorkspaceStageId;
  project: ProjectItem | null;
  metrics: WorkspaceMetric[];
  processing: WorkspaceProcessing;
  scenes: WorkspaceScene[];
  tasks: GenerationTask[];
  selectedScene: WorkspaceScene | null;
  selectedTask: GenerationTask | null;
  sourceVideo: string;
  loading: boolean;
  preparing: boolean;
  ingestStatus: WorkspaceIngestStatus | null;
  processingDisabled: boolean;
  disableSceneDrafts: boolean;
  redraftingSceneId: string | null;
  savingSceneDraftId: string | null;
  onSelectScene: (sceneId: string) => void;
  onApplyProcessing: (payload: WorkspaceProcessingPayload) => Promise<void>;
  onSceneDraft: (sceneId: string) => void;
  onSceneDraftPatch: (sceneId: string, patch: SceneDraftPatchPayload) => Promise<void>;
};

function PanelShell({
  title,
  eyebrow,
  children,
}: {
  title: string;
  eyebrow: string;
  children: ReactNode;
}) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b border-white/6 px-6 py-5 md:px-7">
        <div className="text-[10px] font-black uppercase tracking-[0.32em] text-white/22">
          {eyebrow}
        </div>
        <h2 className="mt-3 text-3xl font-black tracking-tight text-white">{title}</h2>
      </div>
      <div className="min-h-0 flex-1 overflow-auto px-6 py-6 md:px-7">{children}</div>
    </div>
  );
}

function MetricCard({ metric }: { metric: WorkspaceMetric }) {
  return (
    <div className="rounded-[26px] border border-white/6 bg-white/[0.03] p-4">
      <div className="text-[10px] font-black uppercase tracking-[0.28em] text-white/20">
        {metric.label}
      </div>
      <div className="mt-3 flex items-end justify-between gap-3">
        <div className="text-3xl font-black tracking-tight text-white">{metric.value}</div>
        <div className="rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-white/45">
          {metric.hint}
        </div>
      </div>
    </div>
  );
}

function SourceStagePanel({
  project,
  sourceVideo,
  metrics,
}: {
  project: ProjectItem | null;
  sourceVideo: string;
  metrics: WorkspaceMetric[];
}) {
  return (
    <PanelShell eyebrow="Step 01" title="Source">
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(320px,0.85fr)]">
        <div className="overflow-hidden rounded-[30px] border border-white/6 bg-black/30">
          {sourceVideo ? (
            <video
              src={sourceVideo}
              controls
              playsInline
              preload="metadata"
              className="aspect-video h-full w-full bg-black object-contain"
            />
          ) : (
            <div className="flex aspect-video items-center justify-center text-sm text-white/35">
              No source video
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="rounded-[28px] border border-white/6 bg-white/[0.03] p-5">
            <div className="text-[10px] font-black uppercase tracking-[0.28em] text-white/20">
              Project
            </div>
            <div className="mt-3 text-2xl font-black tracking-tight text-white">
              {project?.name ?? "No Project"}
            </div>
            <div className="mt-3 text-sm leading-6 text-white/58">{project?.meta ?? "No source"}</div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {metrics.map((metric) => (
              <MetricCard key={metric.label} metric={metric} />
            ))}
          </div>
        </div>
      </div>
    </PanelShell>
  );
}

function IngestStagePanel({
  scenes,
  ingestStatus,
  preparing,
  loading,
}: {
  scenes: WorkspaceScene[];
  ingestStatus: WorkspaceIngestStatus | null;
  preparing: boolean;
  loading: boolean;
}) {
  const progress = ingestStatus?.progress ?? (preparing ? 8 : scenes.length > 0 ? 100 : 0);
  const message =
    ingestStatus?.message ||
    (preparing
      ? "Preparing scenes"
      : scenes.length > 0
        ? "Scenes ready"
        : loading
          ? "Loading workspace"
          : "Waiting to ingest");

  return (
    <PanelShell eyebrow="Step 03" title="Ingest">
      <div className="mx-auto max-w-3xl rounded-[32px] border border-white/6 bg-white/[0.03] p-7">
        <div className="text-[10px] font-black uppercase tracking-[0.3em] text-white/20">
          Pipeline
        </div>
        <div className="mt-4 text-3xl font-black tracking-tight text-white">{message}</div>
        <div className="mt-4 text-sm leading-6 text-white/58">
          {scenes.length > 0
            ? `${scenes.length} scenes are available for the next workflow steps.`
            : "The ingest stage extracts reusable scene clips for drafting and task creation."}
        </div>

        <div className="mt-8">
          <div
            className="h-3 overflow-hidden rounded-full border border-white/10 bg-white/[0.04] p-0.5"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
            aria-label="Ingest progress"
          >
            <div
              className="h-full rounded-full bg-white shadow-[0_0_28px_rgba(255,255,255,0.35)] transition-[width] duration-300 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="mt-3 flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.24em] text-white/35">
            <span>Status</span>
            <span>{progress}%</span>
          </div>
        </div>
      </div>
    </PanelShell>
  );
}

function ScenesStagePanel({
  scenes,
  selectedScene,
  onSelectScene,
}: {
  scenes: WorkspaceScene[];
  selectedScene: WorkspaceScene | null;
  onSelectScene: (sceneId: string) => void;
}) {
  return (
    <PanelShell eyebrow="Step 04" title="Scene Explorer">
      {scenes.length === 0 ? (
        <div className="rounded-[30px] border border-dashed border-white/10 bg-white/[0.02] p-8 text-center text-white/55">
          Scenes will appear here after ingest.
        </div>
      ) : (
        <div className="grid gap-4">
          {scenes.map((scene) => {
            const active = selectedScene?.id === scene.id;

            return (
              <button
                key={scene.id}
                type="button"
                aria-label={`Open ${scene.title}`}
                onClick={() => onSelectScene(scene.id)}
                className={`rounded-[28px] border px-5 py-5 text-left transition-all ${
                  active
                    ? "border-white/14 bg-white/[0.07] shadow-[0_20px_60px_rgba(0,0,0,0.25)]"
                    : "border-white/6 bg-white/[0.02] hover:border-white/12 hover:bg-white/[0.05]"
                }`}
              >
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                  <div>
                    <div className="text-[10px] font-black uppercase tracking-[0.28em] text-white/22">
                      {scene.range}
                    </div>
                    <div className="mt-2 text-xl font-black tracking-tight text-white">
                      {scene.title}
                    </div>
                    <div className="mt-3 text-sm leading-6 text-white/58">
                      {(scene.draft?.rewrittenCopy ?? scene.videoPrompt) || "Pending draft"}
                    </div>
                  </div>

                  <div className="grid gap-2 text-right text-[10px] font-bold uppercase tracking-[0.24em] text-white/38">
                    <span>{scene.status}</span>
                    <span>{scene.draft ? "draft ready" : "draft pending"}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </PanelShell>
  );
}

function DraftStagePanel({
  scene,
  task,
  redraftingSceneId,
  savingSceneDraftId,
  disableSceneDrafts,
  onSceneDraft,
  onSceneDraftPatch,
}: {
  scene: WorkspaceScene | null;
  task: GenerationTask | null;
  redraftingSceneId: string | null;
  savingSceneDraftId: string | null;
  disableSceneDrafts: boolean;
  onSceneDraft: (sceneId: string) => void;
  onSceneDraftPatch: (sceneId: string, patch: SceneDraftPatchPayload) => Promise<void>;
}) {
  if (!scene || !scene.draft) {
    return (
      <PanelShell eyebrow="Step 05" title="Draft Workspace">
        <div className="rounded-[30px] border border-dashed border-white/10 bg-white/[0.02] p-8 text-center text-white/55">
          Select a scene to view and edit its prompt pack.
        </div>
      </PanelShell>
    );
  }

  const draft = scene.draft;
  const promptEditable = !disableSceneDrafts && savingSceneDraftId !== scene.id;

  const savePromptField = async (
    field: keyof SceneDraftPatchPayload,
    nextValue: string,
  ) => {
    await onSceneDraftPatch(scene.id, { [field]: nextValue } as SceneDraftPatchPayload);
  };

  return (
    <PanelShell eyebrow="Step 05" title="Draft Workspace">
      <div className="space-y-5">
        <div className="flex flex-col gap-4 rounded-[28px] border border-white/6 bg-white/[0.03] p-5 xl:flex-row xl:items-start xl:justify-between">
          <div>
            <div className="text-[10px] font-black uppercase tracking-[0.28em] text-white/20">
              Active Scene
            </div>
            <div className="mt-3 text-2xl font-black tracking-tight text-white">{scene.title}</div>
            <div className="mt-3 text-sm leading-6 text-white/58">{draft.rewrittenCopy}</div>
          </div>

          <button
            type="button"
            disabled={disableSceneDrafts}
            aria-label={`Redraft ${scene.title}`}
            onClick={() => onSceneDraft(scene.id)}
            className="inline-flex h-11 items-center rounded-2xl border border-amber-500/15 bg-amber-500/10 px-4 text-[12px] font-bold text-amber-100 hover:bg-amber-500/18 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Sparkles className="mr-2 size-4" />
            {redraftingSceneId === scene.id ? "Drafting" : "Redraft"}
          </button>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <MetricCard metric={{ label: "Subject", value: draft.subject || "Pending", hint: "analysis" }} />
          <MetricCard metric={{ label: "Setting", value: draft.setting || "Pending", hint: "analysis" }} />
          <MetricCard metric={{ label: "Action", value: draft.action || "Pending", hint: "analysis" }} />
          <MetricCard metric={{ label: "Camera", value: draft.camera || "Pending", hint: "analysis" }} />
        </div>

        <div className="grid gap-4 xl:grid-cols-2">
          <ProjectWorkspacePromptCard
            label="Video Prompt"
            value={draft.videoPrompt}
            editable
            disabled={!promptEditable}
            onSave={(nextValue) => savePromptField("videoPrompt", nextValue)}
          />
          <ProjectWorkspacePromptCard
            label="Image Prompt"
            value={draft.imagePrompt}
            editable
            disabled={!promptEditable}
            onSave={(nextValue) => savePromptField("imagePrompt", nextValue)}
          />
          <ProjectWorkspacePromptCard
            label="Character Prompt"
            value={draft.characterPrompt}
            editable
            disabled={!promptEditable}
            onSave={(nextValue) => savePromptField("characterPrompt", nextValue)}
          />
          <ProjectWorkspacePromptCard
            label="Scene Prompt"
            value={draft.scenePrompt}
            editable
            disabled={!promptEditable}
            onSave={(nextValue) => savePromptField("scenePrompt", nextValue)}
          />
          <ProjectWorkspacePromptCard
            label="Motion Prompt"
            value={draft.motionPrompt}
            editable
            disabled={!promptEditable}
            onSave={(nextValue) => savePromptField("motionPrompt", nextValue)}
          />
          <ProjectWorkspacePromptCard
            label="Negative Prompt"
            value={draft.negativePrompt}
            editable
            disabled={!promptEditable}
            onSave={(nextValue) => savePromptField("negativePrompt", nextValue)}
          />
          <ProjectWorkspacePromptCard
            label="Storyboard Prompt"
            value={draft.splitPrompt}
            editable
            disabled={!promptEditable}
            onSave={(nextValue) => savePromptField("splitPrompt", nextValue)}
          />
          <ProjectWorkspacePromptCard
            label="Rewritten Copy"
            value={draft.rewrittenCopy}
            editable
            disabled={!promptEditable}
            onSave={(nextValue) => savePromptField("rewrittenCopy", nextValue)}
          />
        </div>

        {task ? <ProjectWorkspaceTaskPayload sceneTitle={scene.title} task={task} /> : null}
      </div>
    </PanelShell>
  );
}

function TasksStagePanel({
  tasks,
  scenes,
}: {
  tasks: GenerationTask[];
  scenes: WorkspaceScene[];
}) {
  return (
    <PanelShell eyebrow="Step 06" title="Tasks">
      {tasks.length === 0 ? (
        <div className="rounded-[30px] border border-dashed border-white/10 bg-white/[0.02] p-8 text-center text-white/55">
          Create tasks after drafts are ready.
        </div>
      ) : (
        <ProjectWorkspaceTaskBoard tasks={tasks} scenes={scenes} />
      )}
    </PanelShell>
  );
}

export function ProjectWorkspaceStagePanels({
  activeStage,
  project,
  metrics,
  processing,
  scenes,
  tasks,
  selectedScene,
  selectedTask,
  sourceVideo,
  loading,
  preparing,
  ingestStatus,
  processingDisabled,
  disableSceneDrafts,
  redraftingSceneId,
  savingSceneDraftId,
  onSelectScene,
  onApplyProcessing,
  onSceneDraft,
  onSceneDraftPatch,
}: ProjectWorkspaceStagePanelsProps) {
  if (activeStage === "source") {
    return <SourceStagePanel project={project} sourceVideo={sourceVideo} metrics={metrics} />;
  }

  if (activeStage === "processing") {
    return (
      <PanelShell eyebrow="Step 02" title="OCR / ASR">
        <ProjectWorkspaceProcessingPanel
          processing={processing}
          sourceVideo={sourceVideo}
          disabled={processingDisabled}
          onApply={onApplyProcessing}
        />
      </PanelShell>
    );
  }

  if (activeStage === "ingest") {
    return (
      <IngestStagePanel
        scenes={scenes}
        ingestStatus={ingestStatus}
        preparing={preparing}
        loading={loading}
      />
    );
  }

  if (activeStage === "draft") {
    return (
      <DraftStagePanel
        scene={selectedScene}
        task={selectedTask}
        redraftingSceneId={redraftingSceneId}
        savingSceneDraftId={savingSceneDraftId}
        disableSceneDrafts={disableSceneDrafts}
        onSceneDraft={onSceneDraft}
        onSceneDraftPatch={onSceneDraftPatch}
      />
    );
  }

  if (activeStage === "tasks") {
    return <TasksStagePanel tasks={tasks} scenes={scenes} />;
  }

  return (
    <ScenesStagePanel
      scenes={scenes}
      selectedScene={selectedScene}
      onSelectScene={onSelectScene}
    />
  );
}
