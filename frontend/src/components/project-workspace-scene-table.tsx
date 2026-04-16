import { useEffect, useRef, useState } from "react";
import { Image as ImageIcon, PauseCircle, Play, Sparkles, X } from "lucide-react";

import { cn } from "@/lib/utils";

import type {
  GenerationTask,
  WorkspaceIngestStatus,
  WorkspaceScene,
  WorkspaceSceneStatus,
} from "../types/workspace";

type ProjectWorkspaceSceneTableProps = {
  scenes: WorkspaceScene[];
  tasks: GenerationTask[];
  loading: boolean;
  preparing: boolean;
  ingestStatus: WorkspaceIngestStatus | null;
  sourceVideo: string;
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

function PromptCard({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-[24px] border border-white/5 bg-white/[0.03] p-4">
      <div className="text-[10px] font-black uppercase tracking-[0.28em] text-white/20">
        {label}
      </div>
      <div className="mt-3 text-sm leading-6 text-white/72">
        {value || "Pending"}
      </div>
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
  const segment = parseSceneRange(scene.range);

  useEffect(() => {
    const video = videoRef.current;

    if (!video || !segment) {
      return;
    }

    const seekToStart = () => {
      video.currentTime = segment.start;

      try {
        const playPromise = video.play();
        playPromise?.catch(() => undefined);
      } catch {
        return;
      }
    };

    if (video.readyState >= 1) {
      seekToStart();
      return;
    }

    video.addEventListener("loadedmetadata", seekToStart, { once: true });

    return () => {
      video.removeEventListener("loadedmetadata", seekToStart);
      pauseVideoSafely(video);
    };
  }, [segment, sourceVideo]);

  if (!segment || !sourceVideo) {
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
        src={sourceVideo}
        controls
        playsInline
        preload="metadata"
        aria-label={`${scene.title} clip preview`}
        className="aspect-[16/10] h-full w-full bg-black object-cover"
        onTimeUpdate={(event) => {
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

function SceneCard({
  scene,
  task,
  sourceVideo,
  previewActive,
  onPreviewToggle,
}: {
  scene: WorkspaceScene;
  task: GenerationTask | null;
  sourceVideo: string;
  previewActive: boolean;
  onPreviewToggle: () => void;
}) {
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

        <div className="rounded-[24px] border border-white/5 bg-black/20 px-4 py-3 text-sm text-white/62">
          {scene.draft?.rewrittenCopy ?? "Run Draft to generate rewritten copy."}
        </div>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.4fr_1fr]">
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
            <div className="rounded-2xl border border-white/5 bg-black/20 p-3">
              <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-white/20">
                Subject
              </div>
              <div className="mt-2 text-sm text-white/72">
                {scene.draft?.subject ?? "Pending"}
              </div>
            </div>
            <div className="rounded-2xl border border-white/5 bg-black/20 p-3">
              <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-white/20">
                Setting
              </div>
              <div className="mt-2 text-sm text-white/72">
                {scene.draft?.setting ?? "Pending"}
              </div>
            </div>
            <div className="rounded-2xl border border-white/5 bg-black/20 p-3">
              <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-white/20">
                Action
              </div>
              <div className="mt-2 text-sm text-white/72">
                {scene.draft?.action ?? "Pending"}
              </div>
            </div>
            <div className="rounded-2xl border border-white/5 bg-black/20 p-3">
              <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-white/20">
                Camera
              </div>
              <div className="mt-2 text-sm text-white/72">
                {scene.draft?.camera ?? "Pending"}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-5 grid gap-4 xl:grid-cols-3">
        <PromptCard label="Video Prompt" value={scene.videoPrompt} />
        <PromptCard label="Image Prompt" value={scene.imagePrompt} />
        <PromptCard label="Storyboard Prompt" value={scene.splitPrompt} />
      </div>
    </div>
  );
}

export function ProjectWorkspaceSceneTable({
  scenes,
  tasks,
  loading,
  preparing,
  ingestStatus,
  sourceVideo,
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
          <div className="mt-3 text-sm leading-6 text-white/55">
            {message}
          </div>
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
          <SceneCard
            key={scene.id}
            scene={scene}
            task={taskBySceneId.get(scene.id) ?? null}
            sourceVideo={sourceVideo}
            previewActive={previewSceneId === scene.id}
            onPreviewToggle={() =>
              setPreviewSceneId((current) => (current === scene.id ? null : scene.id))
            }
          />
        ))}
      </div>
    </div>
  );
}
