import { useEffect, useState } from "react";
import { Cpu, ScanText, Sparkles, Waves } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import type {
  WorkspaceProcessing,
  WorkspaceProcessingPayload,
  WorkspaceRegion,
} from "../types/workspace";
import { ProjectWorkspaceRegionPicker } from "./project-workspace-region-picker";

type ProjectWorkspaceProcessingPanelProps = {
  processing: WorkspaceProcessing;
  sourceVideo: string;
  disabled?: boolean;
  onApply: (payload: WorkspaceProcessingPayload) => Promise<void>;
};

const DEFAULT_REGION: WorkspaceRegion = {
  x: 0.16,
  y: 0.76,
  width: 0.68,
  height: 0.14,
};

export function ProjectWorkspaceProcessingPanel({
  processing,
  sourceVideo,
  disabled = false,
  onApply,
}: ProjectWorkspaceProcessingPanelProps) {
  const [ocrEnabled, setOcrEnabled] = useState(processing.ocrEnabled);
  const [asrEnabled, setAsrEnabled] = useState(processing.asrEnabled);
  const [preferCuda, setPreferCuda] = useState(processing.preferCuda);
  const [ocrRegion, setOcrRegion] = useState(processing.ocrRegion);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setOcrEnabled(processing.ocrEnabled);
    setAsrEnabled(processing.asrEnabled);
    setPreferCuda(processing.preferCuda);
    setOcrRegion(processing.ocrRegion);
  }, [processing]);

  const actionDisabled = disabled || saving;

  return (
    <div className="px-6 pt-2 md:px-8">
      <div
        data-testid="processing-panel-shell"
        className="mx-auto max-w-[1040px] rounded-[30px] border border-white/6 bg-white/[0.03] p-5 shadow-[0_22px_80px_rgba(0,0,0,0.22)]"
      >
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
          <div className="space-y-5">
            <div className="flex flex-col gap-4 border-b border-white/6 pb-5">
              <div className="flex flex-col gap-1">
                <div className="text-[10px] font-black uppercase tracking-[0.32em] text-white/25">
                  OCR / ASR
                </div>
                <div className="text-sm text-white/60">
                  {processing.runtime.activeDevice.toUpperCase()}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <ToggleChip
                  label="OCR"
                  icon={ScanText}
                  active={ocrEnabled}
                  disabled={actionDisabled}
                  onClick={() => setOcrEnabled((current) => !current)}
                />
                <ToggleChip
                  label="ASR"
                  icon={Waves}
                  active={asrEnabled}
                  disabled={actionDisabled}
                  onClick={() => setAsrEnabled((current) => !current)}
                />
                <ToggleChip
                  label="CUDA"
                  icon={Cpu}
                  active={preferCuda}
                  disabled={actionDisabled}
                  onClick={() => setPreferCuda((current) => !current)}
                />
                <Button
                  type="button"
                  size="sm"
                  disabled={actionDisabled}
                  onClick={() => {
                    setOcrRegion(DEFAULT_REGION);
                  }}
                  className="h-10 rounded-2xl border border-white/8 bg-black/25 px-4 text-[11px] font-bold text-white/70 hover:border-white/16 hover:bg-white/[0.06] hover:text-white"
                >
                  Reset
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={actionDisabled}
                  onClick={async () => {
                    setSaving(true);

                    try {
                      await onApply({
                        ocrEnabled,
                        asrEnabled,
                        preferCuda,
                        ocrRegion,
                      });
                    } finally {
                      setSaving(false);
                    }
                  }}
                  className="h-10 rounded-2xl border border-emerald-500/15 bg-emerald-500/10 px-4 text-[11px] font-bold text-emerald-100 hover:bg-emerald-500/18"
                >
                  <Sparkles className="mr-2 size-3.5" />
                  Apply OCR ASR
                </Button>
              </div>
            </div>

            {processing.runtime.warning ? (
              <div className="rounded-[22px] border border-amber-500/15 bg-amber-500/10 px-4 py-3 text-sm text-amber-100/90">
                {processing.runtime.warning}
              </div>
            ) : null}
          </div>

          <div
            data-testid="processing-preview-rail"
            className="w-full lg:justify-self-end lg:max-w-[320px]"
          >
            <ProjectWorkspaceRegionPicker
              sourceVideo={sourceVideo}
              region={ocrRegion}
              disabled={actionDisabled || !ocrEnabled}
              onChange={(nextRegion) => {
                setOcrRegion(nextRegion);
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function ToggleChip({
  label,
  icon: Icon,
  active,
  disabled,
  onClick,
}: {
  label: string;
  icon: typeof Cpu;
  active: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "flex h-10 items-center gap-2 rounded-2xl border px-4 text-[11px] font-bold transition-all",
        active
          ? "border-white/20 bg-white/[0.1] text-white"
          : "border-white/8 bg-black/25 text-white/55 hover:border-white/16 hover:bg-white/[0.06] hover:text-white",
        disabled && "cursor-not-allowed opacity-45",
      )}
    >
      <Icon className="size-3.5" />
      {label}
    </button>
  );
}
