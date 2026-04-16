import {
  Clapperboard,
  Layers3,
  Sparkles,
  type LucideIcon,
} from "lucide-react";

import type { GenerationTask, WorkspaceScene, WorkspaceWorkflow } from "../types/workspace";

export type WorkspaceActionTone = "default" | "amber" | "violet";
export type WorkspaceActionId = "ingest" | "drafts" | "tasks";

export type WorkspaceAction = {
  id: WorkspaceActionId;
  label: string;
  icon: LucideIcon;
  tone?: WorkspaceActionTone;
};

export type WorkspaceMetric = {
  label: string;
  value: string;
  hint: string;
};

export const workspaceActions: WorkspaceAction[] = [
  { id: "ingest", label: "Ingest", icon: Clapperboard },
  { id: "drafts", label: "Draft", icon: Sparkles, tone: "amber" },
  { id: "tasks", label: "Create Tasks", icon: Layers3, tone: "violet" },
];

export const buildWorkspaceMetrics = (
  scenes: WorkspaceScene[],
  tasks: GenerationTask[],
  workflow: WorkspaceWorkflow | null,
): WorkspaceMetric[] => {
  const draftCount = scenes.filter((scene) => scene.draft).length;
  const generatingCount = scenes.filter((scene) => scene.status === "generating").length;

  return [
    {
      label: "Scenes",
      value: String(scenes.length).padStart(2, "0"),
      hint: workflow?.ingestStatus ?? "idle",
    },
    {
      label: "Drafts",
      value: String(draftCount).padStart(2, "0"),
      hint: workflow?.analysisStatus ?? "idle",
    },
    {
      label: "Tasks",
      value: String(tasks.length).padStart(2, "0"),
      hint: workflow?.generationStatus ?? "idle",
    },
    {
      label: "Running",
      value: String(generatingCount).padStart(2, "0"),
      hint: "queued",
    },
  ];
};
