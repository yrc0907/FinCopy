import { motion } from "framer-motion";
import { Upload } from "lucide-react";

import type { DashboardUploadState } from "./types";

type DashboardUploadStageProps = {
  uploadState: DashboardUploadState;
  isDragActive: boolean;
  onOpenFilePicker: () => void;
};

export function DashboardUploadStage({
  uploadState,
  isDragActive,
  onOpenFilePicker,
}: DashboardUploadStageProps) {
  const isUploading = uploadState.status === "uploading";

  if (isUploading) {
    return (
      <div className="flex flex-col items-center gap-6 text-center">
        <div className="relative">
          <div className="absolute -inset-10 rounded-full bg-white/8 blur-3xl" />
          <div className="relative flex h-20 w-20 items-center justify-center rounded-[28px] border border-white/10 bg-white text-black shadow-[0_0_60px_rgba(255,255,255,0.2)]">
            <Upload size={28} strokeWidth={2.5} />
          </div>
        </div>

        <div className="space-y-3">
          <div className="text-xl font-black tracking-[-0.02em] uppercase">
            Uploading
          </div>
          <div className="mx-auto max-w-[320px] truncate text-xs font-mono uppercase tracking-[0.24em] text-white/35">
            {uploadState.fileName}
          </div>
        </div>

        <div className="w-[min(420px,80vw)] space-y-3">
          <div
            className="h-3 overflow-hidden rounded-full border border-white/10 bg-white/[0.04] p-0.5 shadow-inner"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={uploadState.progress}
            aria-label="Upload progress"
          >
            <div
              className="h-full rounded-full bg-white shadow-[0_0_28px_rgba(255,255,255,0.45)] transition-[width] duration-300 ease-out"
              style={{ width: `${uploadState.progress}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.24em] text-white/32">
            <span>Transferring</span>
            <span>{uploadState.progress}%</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <motion.button
      onClick={onOpenFilePicker}
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      className="group/btn relative flex flex-col items-center gap-6 md:gap-8"
    >
      <div className="absolute -inset-10 rounded-full bg-white/5 opacity-0 blur-3xl transition-opacity duration-700 group-hover/btn:opacity-100" />

      <div className="relative z-10 flex h-16 w-16 items-center justify-center rounded-2xl bg-white text-black shadow-[0_0_40px_rgba(255,255,255,0.2)] transition-all duration-1000 ease-[0.16,1,0.3,1] group-hover/btn:rotate-12 group-hover/btn:shadow-[0_0_100px_rgba(255,255,255,0.5)] md:h-24 md:w-24 md:rounded-[36px]">
        <Upload size={24} strokeWidth={2.5} className="md:hidden" />
        <Upload
          size={32}
          strokeWidth={2.5}
          className="hidden transition-transform duration-500 group-hover/btn:scale-125 md:block"
        />
      </div>

        <div className="relative z-10 space-y-2 text-center md:space-y-3">
          <h2 className="text-lg font-black uppercase tracking-[-0.02em] transition-all duration-700 group-hover/btn:tracking-[0.1em] md:text-xl">
            {isDragActive ? "Drop Video" : "Initialize Project"}
          </h2>
          <p className="text-[8px] font-mono uppercase tracking-[0.3em] text-white/20 md:text-[10px]">
            {isDragActive ? "Release To Upload" : "Drag Or Click"}
          </p>
        </div>
      </motion.button>
  );
}
