import { motion } from "framer-motion";
import { Maximize2, Play } from "lucide-react";
import type { DragEventHandler } from "react";

import { cn } from "@/lib/utils";

import { DashboardUploadStage } from "./upload-stage";
import type { DashboardUploadState } from "./types";

type DashboardUploadHeroCardProps = {
  uploadState: DashboardUploadState;
  isDragActive: boolean;
  onOpenFilePicker: () => void;
  onDragEnter: DragEventHandler<HTMLDivElement>;
  onDragOver: DragEventHandler<HTMLDivElement>;
  onDragLeave: DragEventHandler<HTMLDivElement>;
  onDrop: DragEventHandler<HTMLDivElement>;
};

export function DashboardUploadHeroCard({
  uploadState,
  isDragActive,
  onOpenFilePicker,
  onDragEnter,
  onDragOver,
  onDragLeave,
  onDrop,
}: DashboardUploadHeroCardProps) {
  const isUploading = uploadState.status === "uploading";

  return (
    <motion.div
      data-testid="dashboard-upload-card"
      className={cn(
        "flex-1 glass relative overflow-hidden rounded-3xl border-white/[0.03] video-glow md:rounded-[48px]",
        isDragActive &&
          "border-white/20 bg-white/[0.04] shadow-[0_0_0_1px_rgba(255,255,255,0.08),0_0_120px_rgba(255,255,255,0.12)]",
      )}
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: isDragActive ? 1.005 : 1 }}
      transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
      onDragEnter={onDragEnter}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <div className="scan-line pointer-events-none" />
      <div
        className={cn(
          "pointer-events-none absolute inset-0 transition-opacity duration-300",
          isDragActive ? "opacity-100" : "opacity-0",
        )}
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.08),transparent_58%)]" />
      </div>

      <div className="absolute inset-0 flex flex-col items-center justify-center p-4">
        <DashboardUploadStage
          uploadState={uploadState}
          isDragActive={isDragActive}
          onOpenFilePicker={onOpenFilePicker}
        />
      </div>

      <div className="absolute left-6 top-6 flex flex-col gap-3 md:left-10 md:top-10 md:gap-4">
        <div className="flex gap-2 md:gap-3">
          <div className="rounded-lg bg-white px-3 py-1.5 text-[8px] font-black tracking-widest text-black uppercase md:rounded-xl md:px-4 md:py-2 md:text-[10px]">
            {isUploading ? "Uploading" : isDragActive ? "Drop Ready" : "Idle"}
          </div>
          <div className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-[8px] font-mono tracking-tight text-white/30 backdrop-blur-md md:rounded-xl md:px-4 md:py-2 md:text-[10px]">
            {isUploading ? `${uploadState.progress}%` : isDragActive ? "DROP" : "00:00:00:00"}
          </div>
        </div>
      </div>

      <div className="absolute bottom-8 left-8 right-8 flex items-center justify-between">
        <div className="hidden gap-4 sm:flex">
          <div className="flex flex-col">
            <span className="text-[8px] font-black tracking-widest text-white/10 uppercase md:text-[9px]">
              Resolution
            </span>
            <span className="text-[10px] font-bold text-white/40 md:text-xs">
              {isDragActive ? "VIDEO" : "----"}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3 md:gap-5">
          <button className="group/play flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 backdrop-blur-md transition-all hover:bg-white/10 md:h-14 md:w-14 md:rounded-2xl">
            <Play
              size={20}
              className="fill-current text-white/20 transition-colors group-hover/play:text-white"
            />
          </button>
          <button className="group/max flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 backdrop-blur-md transition-all hover:bg-white/10 md:h-14 md:w-14 md:rounded-2xl">
            <Maximize2
              size={18}
              className="text-white/20 transition-colors group-hover/max:text-white"
            />
          </button>
        </div>
      </div>
    </motion.div>
  );
}
