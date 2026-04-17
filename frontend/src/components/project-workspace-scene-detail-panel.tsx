import type { GenerationTask, WorkspaceScene } from "../types/workspace";
import { getWorkspaceTaskSyncLabel } from "../lib/workspace-task-payload";

type ProjectWorkspaceSceneDetailPanelProps = {
  scene: WorkspaceScene | null;
  task: GenerationTask | null;
  sourceVideo: string;
  activeStageLabel: string;
  stageStatus: string;
};

function DetailField({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-[22px] border border-white/6 bg-black/20 p-4">
      <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-white/20">
        {label}
      </div>
      <div className="mt-3 text-sm leading-6 text-white/72">{value || "Pending"}</div>
    </div>
  );
}

export function ProjectWorkspaceSceneDetailPanel({
  scene,
  task,
  sourceVideo,
  activeStageLabel,
  stageStatus,
}: ProjectWorkspaceSceneDetailPanelProps) {
  if (!scene) {
    return (
      <aside
        aria-label="Scene detail panel"
        className="border-t border-white/6 bg-white/[0.02] xl:border-l xl:border-t-0"
      >
        <div className="flex h-full flex-col p-5">
          <div className="text-[10px] font-black uppercase tracking-[0.35em] text-white/22">
            Detail
          </div>
          <div className="mt-4 rounded-[28px] border border-white/6 bg-black/20 p-5">
            <div className="text-[10px] font-black uppercase tracking-[0.28em] text-white/20">
              Active Stage
            </div>
            <div className="mt-3 text-2xl font-black tracking-tight text-white">
              {activeStageLabel}
            </div>
            <div className="mt-4 inline-flex rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.24em] text-white/55">
              {stageStatus}
            </div>
          </div>
        </div>
      </aside>
    );
  }

  const draft = scene.draft;
  const previewVideo = scene.clipVideo || sourceVideo;
  const taskStatus = task ? `${task.provider} ${getWorkspaceTaskSyncLabel(task)}` : "Not created";

  return (
    <aside
      aria-label="Scene detail panel"
      className="border-t border-white/6 bg-white/[0.02] xl:border-l xl:border-t-0"
    >
      <div className="flex h-full flex-col gap-5 p-5">
        <div>
          <div className="text-[10px] font-black uppercase tracking-[0.35em] text-white/22">
            Scene Detail
          </div>
          <div className="mt-3 text-[10px] font-black uppercase tracking-[0.28em] text-white/22">
            {scene.range}
          </div>
          <h2 className="mt-2 text-2xl font-black tracking-tight text-white">{scene.title}</h2>
        </div>

        <div className="overflow-hidden rounded-[28px] border border-white/6 bg-black/30">
          {previewVideo ? (
            <video
              src={previewVideo}
              controls
              playsInline
              preload="metadata"
              aria-label="Scene detail preview"
              className="aspect-[16/10] h-full w-full bg-black object-cover"
            />
          ) : (
            <div className="flex aspect-[16/10] items-center justify-center text-sm text-white/35">
              Preview unavailable
            </div>
          )}
          <div className="border-t border-white/6 px-4 py-3 text-[10px] font-bold uppercase tracking-[0.24em] text-white/40">
            Selected preview
          </div>
        </div>

        <div className="grid gap-4">
          <DetailField label="Summary" value={draft?.rewrittenCopy ?? draft?.visualSummary ?? ""} />
          <DetailField label="OCR" value={draft?.ocrText ?? scene.ocrText} />
          <DetailField label="ASR" value={draft?.asrText ?? scene.asrText} />
          <DetailField label="Task" value={taskStatus} />
        </div>
      </div>
    </aside>
  );
}
