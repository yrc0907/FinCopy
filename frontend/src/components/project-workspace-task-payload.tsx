import type { GenerationTask } from "../types/workspace";
import {
  getWorkspaceTaskSyncLabel,
  parseWorkspaceTaskPayload,
} from "../lib/workspace-task-payload";
import { ProjectWorkspaceI2vPack } from "./project-workspace-i2v-pack";

type ProjectWorkspaceTaskPayloadProps = {
  sceneTitle: string;
  task: GenerationTask;
};

function PayloadField({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-[22px] border border-white/5 bg-black/20 p-4">
      <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-white/20">
        {label}
      </div>
      <div className="mt-3 text-sm leading-6 text-white/68">{value || "Pending"}</div>
    </div>
  );
}

export function ProjectWorkspaceTaskPayload({
  sceneTitle,
  task,
}: ProjectWorkspaceTaskPayloadProps) {
  const payload = parseWorkspaceTaskPayload(task.payload);

  if (!payload) {
    return null;
  }

  const syncLabel = getWorkspaceTaskSyncLabel(task);

  return (
    <div
      aria-label={`${sceneTitle} task payload`}
      className="mt-5 rounded-[28px] border border-violet-500/10 bg-violet-500/[0.05] p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-[10px] font-black uppercase tracking-[0.3em] text-white/20">
          Task Payload
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.24em] text-white/45">
            {task.provider}
          </span>
          <span className="rounded-full border border-violet-500/20 bg-violet-500/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.24em] text-violet-100">
            {task.status}
          </span>
          <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.24em] text-emerald-100">
            {syncLabel}
          </span>
        </div>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <PayloadField label="Task Scene" value={payload.scenePrompt ?? ""} />
        <PayloadField label="Task Character" value={payload.characterPrompt ?? ""} />
        <PayloadField label="Task Copy" value={payload.rewrittenCopy ?? ""} />
      </div>

      <ProjectWorkspaceI2vPack payload={payload} className="mt-4" />
    </div>
  );
}
