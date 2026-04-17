import { ArrowLeft } from "lucide-react";

import { cn } from "@/lib/utils";

import type { ProjectItem } from "../types/project";
import type { WorkspaceWorkflow } from "../types/workspace";
import type {
  WorkspaceAction,
  WorkspaceActionId,
  WorkspaceActionTone,
} from "./project-workspace-data";
import { Button } from "./ui/button";

type WorkspaceActionState = WorkspaceAction & {
  disabled?: boolean;
};

type ProjectWorkspaceToolbarProps = {
  actions: WorkspaceActionState[];
  project: ProjectItem | null;
  workflow: WorkspaceWorkflow | null;
  runningAction: WorkspaceActionId | null;
  characterPrompt: string;
  showCharacterPrompt: boolean;
  onCharacterPromptChange: (value: string) => void;
  onAction: (actionId: WorkspaceActionId) => void;
  onBack: () => void;
};

const actionToneClass: Record<WorkspaceActionTone, string> = {
  default: "bg-white/[0.05] text-white/82 hover:bg-white/[0.1] hover:text-white",
  amber: "bg-[#e3a232]/18 text-[#ffd48b] hover:bg-[#e3a232]/26",
  violet: "bg-[#7c5cff]/18 text-[#d0c4ff] hover:bg-[#7c5cff]/26",
};

const workflowLabels: Array<{
  key: keyof WorkspaceWorkflow;
  label: string;
}> = [
  { key: "ingestStatus", label: "Ingest" },
  { key: "analysisStatus", label: "Draft" },
  { key: "generationStatus", label: "Tasks" },
];

export function ProjectWorkspaceToolbar({
  actions,
  project,
  workflow,
  runningAction,
  characterPrompt,
  showCharacterPrompt,
  onCharacterPromptChange,
  onAction,
  onBack,
}: ProjectWorkspaceToolbarProps) {
  return (
    <div className="border-b border-white/5 bg-white/[0.01] backdrop-blur-xl">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/5 px-6 py-3 text-[10px] font-bold tracking-[0.24em] text-white/30 md:px-8">
        <div className="flex items-center gap-3">
          <div className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 uppercase text-white/50">
            Workspace
          </div>
          <span className="hidden text-white/28 md:inline">{project?.meta ?? "No source"}</span>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          {workflowLabels.map((item) => (
            <div
              key={item.key}
              className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 uppercase text-white/45"
            >
              {item.label} {workflow?.[item.key] ?? "idle"}
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-5 px-6 py-6 md:px-8">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div className="space-y-2">
            <div className="text-[10px] font-black uppercase tracking-[0.4em] text-white/25">
              Project Workspace
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <h1 className="text-3xl font-black tracking-tight text-white md:text-4xl">
                {project?.name ?? "No Project"}
              </h1>
              <span className="rounded-full border border-white/10 bg-white/[0.04] px-4 py-1.5 text-[10px] font-bold uppercase tracking-widest text-white/45">
                Replication Lab
              </span>
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={onBack}
            className="group h-11 w-full rounded-2xl border-white/10 bg-white/[0.03] px-6 text-sm font-medium text-white/60 transition-all hover:border-white/20 hover:bg-white/[0.08] hover:text-white xl:w-auto"
          >
            <ArrowLeft className="mr-2 size-4 transition-transform group-hover:-translate-x-1" />
            Back
          </Button>
        </div>

        {showCharacterPrompt ? (
          <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_auto]">
            <div className="rounded-[28px] border border-white/5 bg-white/[0.02] p-4">
              <div className="text-[10px] font-black uppercase tracking-[0.3em] text-white/25">
                Character Prompt
              </div>
              <input
                value={characterPrompt}
                onChange={(event) => onCharacterPromptChange(event.target.value)}
                placeholder="A new protagonist with the same shot rhythm"
                className="mt-3 h-12 w-full rounded-2xl border border-white/10 bg-black/30 px-4 text-sm text-white outline-none transition-colors placeholder:text-white/25 focus:border-white/20"
              />
            </div>

            <ActionGroup
              actions={actions}
              runningAction={runningAction}
              onAction={onAction}
            />
          </div>
        ) : (
          <ActionGroup
            actions={actions}
            runningAction={runningAction}
            onAction={onAction}
          />
        )}
      </div>
    </div>
  );
}

function ActionGroup({
  actions,
  runningAction,
  onAction,
}: {
  actions: WorkspaceActionState[];
  runningAction: WorkspaceActionId | null;
  onAction: (actionId: WorkspaceActionId) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {actions.map((action) => {
        const Icon = action.icon;
        const isRunning = runningAction === action.id;

        return (
          <Button
            key={action.id}
            size="sm"
            disabled={action.disabled}
            onClick={() => onAction(action.id)}
            className={cn(
              "h-11 rounded-2xl border border-white/5 px-5 text-[13px] font-bold shadow-2xl transition-all active:scale-95 disabled:cursor-not-allowed disabled:opacity-40",
              actionToneClass[action.tone ?? "default"],
            )}
          >
            <Icon className="mr-2 size-4" />
            {isRunning ? "Running" : action.label}
          </Button>
        );
      })}
    </div>
  );
}
