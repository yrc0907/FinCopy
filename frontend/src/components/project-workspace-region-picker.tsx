import { type MouseEvent as ReactMouseEvent, useEffect, useRef, useState } from "react";

import type { WorkspaceRegion } from "../types/workspace";

type DragState = {
  startX: number;
  startY: number;
};

type ProjectWorkspaceRegionPickerProps = {
  region: WorkspaceRegion;
  sourceVideo: string;
  disabled?: boolean;
  onChange: (region: WorkspaceRegion) => void;
};

const clamp = (value: number, min = 0, max = 1) => Math.min(Math.max(value, min), max);
const DEFAULT_PREVIEW_ASPECT_RATIO = 16 / 9;
const LANDSCAPE_PREVIEW_HEIGHT = 220;
const PORTRAIT_PREVIEW_HEIGHT = 280;

const normalizeRegion = (region: WorkspaceRegion): WorkspaceRegion => {
  const x = clamp(region.x, 0, 0.98);
  const y = clamp(region.y, 0, 0.98);
  const width = clamp(region.width, 0.02, 1 - x);
  const height = clamp(region.height, 0.02, 1 - y);

  return {
    x: Number(x.toFixed(4)),
    y: Number(y.toFixed(4)),
    width: Number(width.toFixed(4)),
    height: Number(height.toFixed(4)),
  };
};

const pointFromEvent = (event: MouseEvent | ReactMouseEvent, rect: DOMRect) => ({
  x: clamp((event.clientX - rect.left) / rect.width),
  y: clamp((event.clientY - rect.top) / rect.height),
});

export function ProjectWorkspaceRegionPicker({
  region,
  sourceVideo,
  disabled = false,
  onChange,
}: ProjectWorkspaceRegionPickerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [previewAspectRatio, setPreviewAspectRatio] = useState(DEFAULT_PREVIEW_ASPECT_RATIO);

  const previewHeight =
    previewAspectRatio >= 1 ? LANDSCAPE_PREVIEW_HEIGHT : PORTRAIT_PREVIEW_HEIGHT;
  const previewWidth = Math.round(previewHeight * previewAspectRatio);

  useEffect(() => {
    if (!dragState || disabled) {
      return undefined;
    }

    const handleMove = (event: MouseEvent) => {
      const rect = containerRef.current?.getBoundingClientRect();

      if (!rect) {
        return;
      }

      const current = pointFromEvent(event, rect);
      const nextRegion = normalizeRegion({
        x: Math.min(dragState.startX, current.x),
        y: Math.min(dragState.startY, current.y),
        width: Math.abs(current.x - dragState.startX),
        height: Math.abs(current.y - dragState.startY),
      });

      onChange(nextRegion);
    };

    const handleUp = () => {
      setDragState(null);
    };

    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mouseup", handleUp, { once: true });

    return () => {
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mouseup", handleUp);
    };
  }, [disabled, dragState, onChange]);

  return (
    <div className="space-y-3">
      <div
        ref={containerRef}
        aria-label="OCR region picker"
        onMouseDown={(event) => {
          if (disabled || !containerRef.current) {
            return;
          }

          const rect = containerRef.current.getBoundingClientRect();
          const point = pointFromEvent(event, rect);
          setDragState({ startX: point.x, startY: point.y });
          onChange(
            normalizeRegion({
              x: point.x,
              y: point.y,
              width: 0.02,
              height: 0.02,
            }),
          );
        }}
        style={{
          aspectRatio: String(previewAspectRatio),
          width: `${previewWidth}px`,
          maxWidth: "100%",
        }}
        className="relative mx-auto overflow-hidden rounded-[24px] border border-white/8 bg-black/30"
      >
        {sourceVideo ? (
          <video
            src={sourceVideo}
            muted
            playsInline
            preload="metadata"
            onLoadedMetadata={(event) => {
              const nextWidth = event.currentTarget.videoWidth;
              const nextHeight = event.currentTarget.videoHeight;

              if (!nextWidth || !nextHeight) {
                return;
              }

              setPreviewAspectRatio(nextWidth / nextHeight);
            }}
            className="h-full w-full bg-black object-contain"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-sm text-white/35">
            No source
          </div>
        )}

        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
        <div
          className="pointer-events-none absolute rounded-[18px] border-2 border-emerald-300/90 bg-emerald-300/10 shadow-[0_0_0_1px_rgba(16,185,129,0.25)]"
          style={{
            left: `${region.x * 100}%`,
            top: `${region.y * 100}%`,
            width: `${region.width * 100}%`,
            height: `${region.height * 100}%`,
          }}
        />
      </div>

      <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.22em] text-white/35">
        <span>Region</span>
        <span>
          X {Math.round(region.x * 100)}% Y {Math.round(region.y * 100)}% W{" "}
          {Math.round(region.width * 100)}% H {Math.round(region.height * 100)}%
        </span>
      </div>
    </div>
  );
}
