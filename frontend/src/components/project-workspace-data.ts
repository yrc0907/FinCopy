import {
  AudioLines,
  Clapperboard,
  FileVideo,
  Layers3,
  ScanText,
  Sparkles,
  type LucideIcon,
  Waypoints,
} from "lucide-react";

import type {
  GenerationTask,
  WorkspaceProcessing,
  WorkspaceScene,
  WorkspaceWorkflow,
} from "../types/workspace";

export type WorkspaceActionTone = "default" | "amber" | "violet";
export type WorkspaceActionId = "ingest" | "drafts" | "tasks";
export type WorkspaceStageId =
  | "source"
  | "processing"
  | "ingest"
  | "scenes"
  | "draft"
  | "tasks";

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

export type WorkspaceStage = {
  id: WorkspaceStageId;
  label: string;
  icon: LucideIcon;
  status: string;
  count?: string;
};

export const workspaceActions: WorkspaceAction[] = [
  { id: "ingest", label: "Ingest", icon: Clapperboard },
  { id: "drafts", label: "Draft", icon: Sparkles, tone: "amber" },
  { id: "tasks", label: "Create Tasks", icon: Layers3, tone: "violet" },
];

const stageDefinitions: Array<{
  id: WorkspaceStageId;
  label: string;
  icon: LucideIcon;
}> = [
  { id: "source", label: "Source", icon: FileVideo },
  { id: "processing", label: "OCR / ASR", icon: ScanText },
  { id: "ingest", label: "Ingest", icon: Clapperboard },
  { id: "scenes", label: "Scenes", icon: Waypoints },
  { id: "draft", label: "Draft", icon: Sparkles },
  { id: "tasks", label: "Tasks", icon: AudioLines },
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

export const buildWorkspaceStages = ({
  workflow,
  processing,
  scenes,
  tasks,
  preparing,
}: {
  workflow: WorkspaceWorkflow | null;
  processing: WorkspaceProcessing;
  scenes: WorkspaceScene[];
  tasks: GenerationTask[];
  preparing: boolean;
}): WorkspaceStage[] => {
  const draftCount = scenes.filter((scene) => scene.draft).length;

  return stageDefinitions.map((stage) => {
    if (stage.id === "source") {
      return {
        ...stage,
        status: "ready",
      };
    }

    if (stage.id === "processing") {
      return {
        ...stage,
        status: processing.ocrEnabled || processing.asrEnabled ? "ready" : "idle",
      };
    }

    if (stage.id === "ingest") {
      return {
        ...stage,
        status: preparing ? "running" : workflow?.ingestStatus ?? "idle",
      };
    }

    if (stage.id === "scenes") {
      return {
        ...stage,
        status: scenes.length > 0 ? "ready" : "idle",
        count: scenes.length > 0 ? String(scenes.length) : undefined,
      };
    }

    if (stage.id === "draft") {
      return {
        ...stage,
        status: draftCount > 0 ? "ready" : workflow?.analysisStatus ?? "idle",
        count: draftCount > 0 ? String(draftCount) : undefined,
      };
    }

    return {
      ...stage,
      status: tasks.length > 0 ? "ready" : workflow?.generationStatus ?? "idle",
      count: tasks.length > 0 ? String(tasks.length) : undefined,
    };
  });
};
