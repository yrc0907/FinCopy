import { useEffect, useState } from "react";

import type {
  GenerationTask,
  SceneDraftPatchPayload,
  WorkspaceIngestStatus,
  WorkspaceScene,
} from "../types/workspace";
import { ProjectWorkspaceSceneCard } from "./project-workspace-scene-card";

type ProjectWorkspaceSceneTableProps = {
  scenes: WorkspaceScene[];
  tasks: GenerationTask[];
  loading: boolean;
  preparing: boolean;
  ingestStatus: WorkspaceIngestStatus | null;
  sourceVideo: string;
  redraftingSceneId: string | null;
  savingSceneDraftId: string | null;
  disableSceneDrafts: boolean;
  onSceneDraft: (sceneId: string) => void;
  onSceneDraftPatch: (sceneId: string, patch: SceneDraftPatchPayload) => Promise<void>;
};

export function ProjectWorkspaceSceneTable({
  scenes,
  tasks,
  loading,
  preparing,
  ingestStatus,
  sourceVideo,
  redraftingSceneId,
  savingSceneDraftId,
  disableSceneDrafts,
  onSceneDraft,
  onSceneDraftPatch,
}: ProjectWorkspaceSceneTableProps) {
  const [previewSceneId, setPreviewSceneId] = useState<string | null>(null);
  const taskBySceneId = new Map(tasks.map((task) => [task.sceneId, task]));

  useEffect(() => {
    if (!scenes.some((scene) => scene.id === previewSceneId)) {
      setPreviewSceneId(null);
    }
  }, [previewSceneId, scenes]);

  if (preparing) {
    const progress = ingestStatus?.progress ?? 8;
    const message = ingestStatus?.message || "Preparing scenes";

    return (
      <div className="flex min-h-0 flex-1 items-center justify-center px-6 py-10 md:px-8">
        <div className="max-w-xl rounded-[32px] border border-white/8 bg-white/[0.03] p-8 text-center shadow-[0_24px_90px_rgba(0,0,0,0.32)]">
          <div className="text-[10px] font-black uppercase tracking-[0.35em] text-white/25">
            Preparing scenes
          </div>
          <div className="mt-4 text-2xl font-black tracking-tight text-white">
            Building the scene timeline
          </div>
          <div className="mt-3 text-sm leading-6 text-white/55">{message}</div>
          <div className="mt-6 w-[min(420px,78vw)] space-y-3">
            <div
              className="h-3 overflow-hidden rounded-full border border-white/10 bg-white/[0.04] p-0.5 shadow-inner"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
              aria-label="Ingest progress"
            >
              <div
                className="h-full rounded-full bg-white shadow-[0_0_28px_rgba(255,255,255,0.45)] transition-[width] duration-300 ease-out"
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.24em] text-white/32">
              <span>Processing</span>
              <span>{progress}%</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center px-6 py-10 md:px-8">
        <div className="rounded-[28px] border border-white/5 bg-white/[0.02] px-6 py-5 text-sm text-white/55">
          Loading workspace...
        </div>
      </div>
    );
  }

  if (scenes.length === 0) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center px-6 py-10 md:px-8">
        <div className="max-w-lg rounded-[32px] border border-dashed border-white/10 bg-white/[0.02] p-8 text-center">
          <div className="text-[10px] font-black uppercase tracking-[0.35em] text-white/25">
            Workspace Empty
          </div>
          <div className="mt-4 text-2xl font-black tracking-tight text-white">
            Ingest the source video to build scenes.
          </div>
          <div className="mt-3 text-sm leading-6 text-white/55">
            After ingest, the workspace will show extracted frames, draft prompts, and generation tasks.
          </div>
        </div>
      </div>
    );
  }

  const showIngestProgress = ingestStatus?.status === "running";
  const progress = ingestStatus?.progress ?? 0;
  const message = ingestStatus?.message || "Preparing scenes";

  return (
    <div className="min-h-0 flex-1 overflow-auto px-6 py-6 md:px-8 md:pb-10 custom-scrollbar">
      <div className="space-y-5">
        {showIngestProgress ? (
          <div className="rounded-[28px] border border-white/6 bg-white/[0.03] p-5 shadow-[0_24px_90px_rgba(0,0,0,0.2)]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-[10px] font-black uppercase tracking-[0.3em] text-white/25">
                  Preparing scenes
                </div>
                <div className="mt-2 text-sm text-white/62">{message}</div>
              </div>
              <div className="text-[10px] font-mono uppercase tracking-[0.24em] text-white/35">
                {progress}%
              </div>
            </div>

            <div
              className="mt-4 h-3 overflow-hidden rounded-full border border-white/10 bg-white/[0.04] p-0.5 shadow-inner"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
              aria-label="Ingest progress"
            >
              <div
                className="h-full rounded-full bg-white shadow-[0_0_28px_rgba(255,255,255,0.45)] transition-[width] duration-300 ease-out"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        ) : null}

        {scenes.map((scene) => (
          <ProjectWorkspaceSceneCard
            key={scene.id}
            scene={scene}
            task={taskBySceneId.get(scene.id) ?? null}
            sourceVideo={sourceVideo}
            previewActive={previewSceneId === scene.id}
            redrafting={redraftingSceneId === scene.id}
            disableRedraft={disableSceneDrafts || redraftingSceneId === scene.id}
            disablePromptEditing={disableSceneDrafts || savingSceneDraftId === scene.id}
            onPreviewToggle={() =>
              setPreviewSceneId((current) => (current === scene.id ? null : scene.id))
            }
            onRedraft={() => onSceneDraft(scene.id)}
            onDraftPatch={onSceneDraftPatch}
          />
        ))}
      </div>
    </div>
  );
}
