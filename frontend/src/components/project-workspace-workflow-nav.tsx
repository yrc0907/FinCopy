import { cn } from "@/lib/utils";

import type { WorkspaceStage, WorkspaceStageId } from "./project-workspace-data";

type ProjectWorkspaceWorkflowNavProps = {
  stages: WorkspaceStage[];
  activeStage: WorkspaceStageId;
  onStageChange: (stageId: WorkspaceStageId) => void;
};

const statusClass: Record<string, string> = {
  idle: "border-white/8 bg-black/20 text-white/38",
  ready: "border-emerald-500/20 bg-emerald-500/10 text-emerald-100",
  running: "border-amber-500/20 bg-amber-500/10 text-amber-100",
  failed: "border-rose-500/20 bg-rose-500/10 text-rose-100",
};

export function ProjectWorkspaceWorkflowNav({
  stages,
  activeStage,
  onStageChange,
}: ProjectWorkspaceWorkflowNavProps) {
  return (
    <aside className="border-b border-white/6 bg-black/20 xl:border-b-0 xl:border-r">
      <div className="flex h-full flex-col p-4 md:p-5">
        <div className="px-2">
          <div className="text-[10px] font-black uppercase tracking-[0.35em] text-white/22">
            Workflow
          </div>
          <div className="mt-2 text-sm text-white/55">Video replication</div>
        </div>

        <div className="mt-5 flex flex-col gap-2">
          {stages.map((stage, index) => {
            const Icon = stage.icon;
            const active = stage.id === activeStage;

            return (
              <button
                key={stage.id}
                type="button"
                aria-label={`Workflow ${stage.label}`}
                aria-pressed={active}
                onClick={() => onStageChange(stage.id)}
                className={cn(
                  "group rounded-[26px] border px-4 py-4 text-left transition-all",
                  active
                    ? "border-white/14 bg-white/[0.08] shadow-[0_20px_50px_rgba(0,0,0,0.22)]"
                    : "border-white/6 bg-white/[0.02] hover:border-white/12 hover:bg-white/[0.05]",
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div
                      className={cn(
                        "flex size-10 items-center justify-center rounded-2xl border",
                        active
                          ? "border-white/15 bg-white/[0.08] text-white"
                          : "border-white/8 bg-black/20 text-white/55",
                      )}
                    >
                      <Icon className="size-4.5" />
                    </div>

                    <div>
                      <div className="text-[10px] font-black uppercase tracking-[0.28em] text-white/18">
                        Step {String(index + 1).padStart(2, "0")}
                      </div>
                      <div className="mt-2 text-sm font-semibold text-white">{stage.label}</div>
                    </div>
                  </div>

                  {stage.count ? (
                    <div className="rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-white/55">
                      {stage.count}
                    </div>
                  ) : null}
                </div>

                <div className="mt-4 flex items-center justify-between gap-3">
                  <span
                    className={cn(
                      "rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.24em]",
                      statusClass[stage.status] ?? statusClass.idle,
                    )}
                  >
                    {stage.status}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
