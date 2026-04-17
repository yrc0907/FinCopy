import { useEffect, useRef } from "react";
import { Image as ImageIcon, PauseCircle, Play, Sparkles, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import type {
  GenerationTask,
  SceneDraftPatchPayload,
  WorkspaceScene,
  WorkspaceSceneStatus,
} from "../types/workspace";
import { ProjectWorkspacePromptCard } from "./project-workspace-prompt-card";
import { ProjectWorkspaceTaskPayload } from "./project-workspace-task-payload";

type ProjectWorkspaceSceneCardProps = {
  scene: WorkspaceScene;
  task: GenerationTask | null;
  sourceVideo: string;
  previewActive: boolean;
  redrafting: boolean;
  disableRedraft: boolean;
  disablePromptEditing: boolean;
  onPreviewToggle: () => void;
  onRedraft: () => void;
  onDraftPatch: (sceneId: string, patch: SceneDraftPatchPayload) => Promise<void>;
};

const statusLabel: Record<WorkspaceSceneStatus, string> = {
  ready: "Ready",
  draft: "Draft",
  generating: "Generating",
};

const statusClass: Record<WorkspaceSceneStatus, string> = {
  ready: "border-emerald-500/20 bg-emerald-500/10 text-emerald-200",
  draft: "border-white/10 bg-white/[0.06] text-white/70",
  generating: "border-amber-500/20 bg-amber-500/10 text-amber-200",
};

const parseSceneRange = (range: string) => {
  const match = range.match(/([\d.]+)s\s*-\s*([\d.]+)s/);

  if (!match) {
    return null;
  }

  const start = Number.parseFloat(match[1]);
  const end = Number.parseFloat(match[2]);

  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
    return null;
  }

  return { start, end };
};

const pauseVideoSafely = (video: HTMLVideoElement) => {
  try {
    video.pause();
  } catch {
    return;
  }
};

function SceneFrame({
  src,
  alt,
  label,
  isVideo = false,
  onClick,
  pressed = false,
}: {
  src: string;
  alt: string;
  label: string;
  isVideo?: boolean;
  onClick?: () => void;
  pressed?: boolean;
}) {
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={`Preview ${alt.replace(" preview", "")}`}
        className={cn(
          "group relative overflow-hidden rounded-[24px] border bg-white/[0.03] text-left transition-all",
          pressed
            ? "border-white/20 shadow-[0_0_0_1px_rgba(255,255,255,0.08),0_20px_80px_rgba(0,0,0,0.35)]"
            : "border-white/5 hover:border-white/15 hover:bg-white/[0.05]",
        )}
      >
        <div className="aspect-[16/10]">
          {src ? (
            <img
              src={src}
              alt={alt}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-white/15">
              <ImageIcon className="size-8" />
            </div>
          )}
        </div>
        <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/90 to-transparent px-4 pb-3 pt-10">
          <span className="text-[10px] font-bold uppercase tracking-[0.28em] text-white/65">
            {label}
          </span>
          <div className="flex size-9 items-center justify-center rounded-full border border-white/15 bg-black/40">
            {pressed ? (
              <PauseCircle className="size-4 text-white" />
            ) : (
              <Play className="ml-0.5 size-4 fill-current text-white" />
            )}
          </div>
        </div>
      </button>
    );
  }

  return (
    <div className="group relative overflow-hidden rounded-[24px] border border-white/5 bg-white/[0.03]">
      <div className="aspect-[16/10]">
        {src ? (
          <img
            src={src}
            alt={alt}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-white/15">
            <ImageIcon className="size-8" />
          </div>
        )}
      </div>
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/90 to-transparent px-4 pb-3 pt-10">
        <span className="text-[10px] font-bold uppercase tracking-[0.28em] text-white/65">
          {label}
        </span>
        {isVideo ? (
          <div className="flex size-9 items-center justify-center rounded-full border border-white/15 bg-black/40">
            <Play className="ml-0.5 size-4 fill-current text-white" />
          </div>
        ) : null}
      </div>
    </div>
  );
}

function AnalysisField({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-2xl border border-white/5 bg-black/20 p-3">
      <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-white/20">
        {label}
      </div>
      <div className="mt-2 text-sm text-white/72">{value || "Pending"}</div>
    </div>
  );
}

function DetailBlock({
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

function ScenePreviewPlayer({
  scene,
  sourceVideo,
  onClose,
}: {
  scene: WorkspaceScene;
  sourceVideo: string;
  onClose: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const previewVideo = scene.clipVideo || sourceVideo;
  const segment = scene.clipVideo ? null : parseSceneRange(scene.range);

  useEffect(() => {
    const video = videoRef.current;

    if (!video || !previewVideo) {
      return;
    }

    const playPreview = () => {
      if (segment) {
        video.currentTime = segment.start;
      }

      try {
        const playPromise = video.play();
        playPromise?.catch(() => undefined);
      } catch {
        return;
      }
    };

    if (video.readyState >= 1) {
      playPreview();
    } else {
      video.addEventListener("loadedmetadata", playPreview, { once: true });
    }

    return () => {
      video.removeEventListener("loadedmetadata", playPreview);
      pauseVideoSafely(video);
    };
  }, [previewVideo, segment]);

  if (!previewVideo) {
    return (
      <div className="relative overflow-hidden rounded-[24px] border border-white/5 bg-black/30 p-5">
        <div className="text-[10px] font-black uppercase tracking-[0.3em] text-white/25">
          Preview
        </div>
        <div className="mt-3 text-sm text-white/60">Preview unavailable.</div>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-[24px] border border-white/5 bg-black/30">
      <button
        type="button"
        onClick={onClose}
        className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-black/55 text-white/70 transition hover:text-white"
        aria-label={`Close ${scene.title} preview`}
      >
        <X className="size-4" />
      </button>
      <video
        ref={videoRef}
        src={previewVideo}
        controls
        playsInline
        preload="metadata"
        aria-label={`${scene.title} clip preview`}
        className="aspect-[16/10] h-full w-full bg-black object-cover"
        onTimeUpdate={(event) => {
          if (!segment) {
            return;
          }

          const video = event.currentTarget;

          if (video.currentTime >= segment.end) {
            pauseVideoSafely(video);
            video.currentTime = segment.end;
          }
        }}
      />
      <div className="flex items-center justify-between border-t border-white/5 px-4 py-3 text-[10px] font-bold uppercase tracking-[0.28em] text-white/40">
        <span>Preview</span>
        <span>{scene.range}</span>
      </div>
    </div>
  );
}

export function ProjectWorkspaceSceneCard({
  scene,
  task,
  sourceVideo,
  previewActive,
  redrafting,
  disableRedraft,
  disablePromptEditing,
  onPreviewToggle,
  onRedraft,
  onDraftPatch,
}: ProjectWorkspaceSceneCardProps) {
  const draft = scene.draft;
  const promptEditable = Boolean(draft);
  const resolvedOcrText = draft?.ocrText ?? scene.ocrText;
  const resolvedAsrText = draft?.asrText ?? scene.asrText;
  const resolvedLighting = draft?.lighting ?? "";
  const resolvedEmotion = draft?.emotion ?? "";
  const resolvedStyle = draft?.style ?? "";
  const resolvedCameraMotion = draft?.cameraMotion ?? "";

  const savePromptField = async (
    field: keyof SceneDraftPatchPayload,
    nextValue: string,
  ) => {
    await onDraftPatch(scene.id, { [field]: nextValue } as SceneDraftPatchPayload);
  };

  return (
    <div className="rounded-[32px] border border-white/5 bg-white/[0.02] p-5 shadow-[0_28px_100px_rgba(0,0,0,0.32)]">
      <div className="flex flex-col gap-4 border-b border-white/5 pb-5 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="text-[10px] font-black uppercase tracking-[0.35em] text-white/20">
            {scene.range}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h2 className="text-2xl font-black tracking-tight text-white">{scene.title}</h2>
            <span
              className={cn(
                "rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-[0.24em]",
                statusClass[scene.status],
              )}
            >
              {statusLabel[scene.status]}
            </span>
            {task ? (
              <span className="rounded-full border border-violet-500/20 bg-violet-500/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.24em] text-violet-200">
                {task.provider} {task.status}
              </span>
            ) : null}
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-3 lg:max-w-xl">
          <div className="rounded-[24px] border border-white/5 bg-black/20 px-4 py-3 text-sm text-white/62">
            {draft?.rewrittenCopy ?? "Run Draft to generate rewritten copy."}
          </div>
          <div className="flex justify-end">
            <Button
              type="button"
              size="sm"
              disabled={disableRedraft}
              aria-label={`Redraft ${scene.title}`}
              onClick={onRedraft}
              className="h-9 rounded-2xl border border-amber-500/15 bg-amber-500/10 px-4 text-[12px] font-bold text-amber-100 hover:bg-amber-500/18 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Sparkles className="mr-2 size-3.5" />
              {redrafting ? "Drafting" : "Redraft"}
            </Button>
          </div>
        </div>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.35fr_1fr]">
        <div className="grid gap-4 md:grid-cols-3">
          <SceneFrame src={scene.firstFrame} alt={`${scene.title} first frame`} label="First" />
          <SceneFrame src={scene.lastFrame} alt={`${scene.title} last frame`} label="Last" />
          {previewActive ? (
            <ScenePreviewPlayer
              scene={scene}
              sourceVideo={sourceVideo}
              onClose={onPreviewToggle}
            />
          ) : (
            <SceneFrame
              src={scene.videoFrame}
              alt={`${scene.title} preview`}
              label="Preview"
              isVideo
              onClick={onPreviewToggle}
            />
          )}
        </div>

        <div className="rounded-[28px] border border-white/5 bg-white/[0.03] p-4">
          <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.3em] text-white/20">
            <Sparkles className="size-4" />
            Analysis
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <AnalysisField label="Subject" value={draft?.subject ?? ""} />
            <AnalysisField label="Setting" value={draft?.setting ?? ""} />
            <AnalysisField label="Action" value={draft?.action ?? ""} />
            <AnalysisField label="Camera" value={draft?.camera ?? ""} />
            <AnalysisField label="Motion" value={resolvedCameraMotion || scene.audioRhythm} />
            <AnalysisField label="Lighting" value={resolvedLighting} />
            <AnalysisField label="Style" value={resolvedStyle} />
            <AnalysisField label="Emotion" value={resolvedEmotion || scene.audioMood} />
          </div>
        </div>
      </div>

      <div className="mt-5 grid gap-4 xl:grid-cols-2">
        <DetailBlock label="Cast" value={draft?.characters ?? ""} />
        <DetailBlock label="Objects" value={draft?.keyObjects ?? ""} />
        <DetailBlock label="OCR" value={resolvedOcrText} />
        <DetailBlock label="ASR" value={resolvedAsrText} />
      </div>

      <div className="mt-5 rounded-[28px] border border-white/5 bg-white/[0.03] p-4">
        <div className="text-[10px] font-black uppercase tracking-[0.3em] text-white/20">
          Prompt Pack
        </div>
        <div className="mt-4 grid gap-4 xl:grid-cols-2">
          <ProjectWorkspacePromptCard
            label="Video Prompt"
            value={draft?.videoPrompt ?? scene.videoPrompt}
            editable={promptEditable}
            disabled={disablePromptEditing}
            onSave={(nextValue) => savePromptField("videoPrompt", nextValue)}
          />
          <ProjectWorkspacePromptCard
            label="Image Prompt"
            value={draft?.imagePrompt ?? scene.imagePrompt}
            editable={promptEditable}
            disabled={disablePromptEditing}
            onSave={(nextValue) => savePromptField("imagePrompt", nextValue)}
          />
          <ProjectWorkspacePromptCard
            label="Character Prompt"
            value={draft?.characterPrompt ?? ""}
            editable={promptEditable}
            disabled={disablePromptEditing}
            onSave={(nextValue) => savePromptField("characterPrompt", nextValue)}
          />
          <ProjectWorkspacePromptCard
            label="Scene Prompt"
            value={draft?.scenePrompt ?? scene.scenePrompt}
            editable={promptEditable}
            disabled={disablePromptEditing}
            onSave={(nextValue) => savePromptField("scenePrompt", nextValue)}
          />
          <ProjectWorkspacePromptCard
            label="Motion Prompt"
            value={draft?.motionPrompt ?? scene.motionPrompt}
            editable={promptEditable}
            disabled={disablePromptEditing}
            onSave={(nextValue) => savePromptField("motionPrompt", nextValue)}
          />
          <ProjectWorkspacePromptCard
            label="Negative Prompt"
            value={draft?.negativePrompt ?? scene.negativePrompt}
            editable={promptEditable}
            disabled={disablePromptEditing}
            onSave={(nextValue) => savePromptField("negativePrompt", nextValue)}
          />
          <ProjectWorkspacePromptCard
            label="Storyboard Prompt"
            value={draft?.splitPrompt ?? scene.splitPrompt}
            editable={promptEditable}
            disabled={disablePromptEditing}
            onSave={(nextValue) => savePromptField("splitPrompt", nextValue)}
          />
          <ProjectWorkspacePromptCard
            label="Rewritten Copy"
            value={draft?.rewrittenCopy ?? ""}
            editable={promptEditable}
            disabled={disablePromptEditing}
            onSave={(nextValue) => savePromptField("rewrittenCopy", nextValue)}
          />
        </div>
      </div>

      {task ? <ProjectWorkspaceTaskPayload sceneTitle={scene.title} task={task} /> : null}
    </div>
  );
}
