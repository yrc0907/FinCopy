import type { GenerationTask, WorkspaceScene } from "../types/workspace";
import {
  getWorkspaceTaskSyncLabel,
  parseWorkspaceTaskPayload,
} from "../lib/workspace-task-payload";
import { ProjectWorkspaceI2vPack } from "./project-workspace-i2v-pack";

type ProjectWorkspaceTaskBoardProps = {
  tasks: GenerationTask[];
  scenes: WorkspaceScene[];
};

function TaskField({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-[20px] border border-white/5 bg-black/20 p-4">
      <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-white/20">
        {label}
      </div>
      <div className="mt-3 text-sm leading-6 text-white/68">{value || "Pending"}</div>
    </div>
  );
}

function TaskCard({
  task,
  scene,
}: {
  task: GenerationTask;
  scene: WorkspaceScene | undefined;
}) {
  const payload = parseWorkspaceTaskPayload(task.payload);

  if (!payload) {
    return null;
  }

  return (
    <div className="rounded-[28px] border border-white/5 bg-white/[0.02] p-5 shadow-[0_18px_80px_rgba(0,0,0,0.22)]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-[10px] font-black uppercase tracking-[0.3em] text-white/20">
            Task
          </div>
          <h3 className="mt-2 text-xl font-black tracking-tight text-white">
            {scene?.title ?? task.sceneId}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {scene ? (
            <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.24em] text-white/45">
              {scene.range}
            </span>
          ) : null}
          <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.24em] text-white/45">
            {task.provider}
          </span>
          <span className="rounded-full border border-violet-500/20 bg-violet-500/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.24em] text-violet-100">
            {task.status}
          </span>
          <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.24em] text-emerald-100">
            {getWorkspaceTaskSyncLabel(task)}
          </span>
        </div>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <TaskField label="Task Scene" value={payload.scenePrompt ?? ""} />
        <TaskField label="Task Character" value={payload.characterPrompt ?? ""} />
        <TaskField label="Task Copy" value={payload.rewrittenCopy ?? ""} />
      </div>

      <ProjectWorkspaceI2vPack payload={payload} className="mt-4" />
    </div>
  );
}

export function ProjectWorkspaceTaskBoard({
  tasks,
  scenes,
}: ProjectWorkspaceTaskBoardProps) {
  if (tasks.length === 0) {
    return null;
  }

  const sceneById = new Map(scenes.map((scene) => [scene.id, scene]));

  return (
    <div
      aria-label="Task Board"
      className="border-b border-white/5 bg-white/[0.01] px-6 py-6 md:px-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[10px] font-black uppercase tracking-[0.35em] text-white/20">
            Tasks
          </div>
          <h2 className="mt-3 text-3xl font-black tracking-tight text-white">Task Board</h2>
        </div>

        <div className="rounded-full border border-white/10 bg-white/[0.04] px-4 py-1.5 text-[10px] font-bold uppercase tracking-[0.24em] text-white/45">
          {tasks.length} Active
        </div>
      </div>

      <div className="mt-5 grid gap-4">
        {tasks.map((task) => (
          <TaskCard key={task.id} task={task} scene={sceneById.get(task.sceneId)} />
        ))}
      </div>
    </div>
  );
}
