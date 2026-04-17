import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import {
  buildWorkspaceI2vPackText,
  type WorkspaceTaskPayloadPreview,
} from "../lib/workspace-task-payload";

type ProjectWorkspaceI2vPackProps = {
  payload: WorkspaceTaskPayloadPreview;
  className?: string;
};

function PackField({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-[20px] border border-white/5 bg-black/20 p-4">
      <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-white/20">
        {label}
      </div>
      <div className="mt-3 text-sm leading-6 text-white/68">{value || "Pending"}</div>
    </div>
  );
}

export function ProjectWorkspaceI2vPack({
  payload,
  className,
}: ProjectWorkspaceI2vPackProps) {
  const [copied, setCopied] = useState(false);
  const packText = buildWorkspaceI2vPackText(payload);

  useEffect(() => {
    if (!copied) {
      return;
    }

    const timer = window.setTimeout(() => {
      setCopied(false);
    }, 1400);

    return () => {
      window.clearTimeout(timer);
    };
  }, [copied]);

  if (!packText) {
    return null;
  }

  return (
    <div className={cn("rounded-[24px] border border-white/5 bg-black/15 p-4", className)}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[10px] font-black uppercase tracking-[0.3em] text-white/20">
            Image to Video
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-[0.24em] text-white/38">
            <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1">
              1 Image
            </span>
            <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1">
              2 Video
            </span>
          </div>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="xs"
          aria-label="Copy I2V Pack"
          onClick={() => {
            if (!navigator.clipboard?.writeText) {
              return;
            }

            void navigator.clipboard.writeText(packText);
            setCopied(true);
          }}
          className="h-7 rounded-xl border border-white/8 bg-black/20 px-2.5 text-[11px] font-bold text-white/62 hover:border-white/15 hover:bg-white/[0.06] hover:text-white"
        >
          {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
          {copied ? "Copied" : "Copy I2V Pack"}
        </Button>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <PackField label="Image Prompt" value={payload.imagePrompt ?? ""} />
        <PackField label="Video Prompt" value={payload.videoPrompt ?? ""} />
        <PackField label="Scene Prompt" value={payload.scenePrompt ?? ""} />
        <PackField label="Motion Prompt" value={payload.motionPrompt ?? ""} />
        <div className="xl:col-span-2">
          <PackField label="Negative Prompt" value={payload.negativePrompt ?? ""} />
        </div>
      </div>
    </div>
  );
}
