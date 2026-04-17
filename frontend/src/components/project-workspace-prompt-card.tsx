import { useEffect, useId, useState } from "react";
import { Check, Copy, PencilLine, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type ProjectWorkspacePromptCardProps = {
  label: string;
  value: string;
  editable?: boolean;
  disabled?: boolean;
  onSave?: (nextValue: string) => Promise<void>;
};

export function ProjectWorkspacePromptCard({
  label,
  value,
  editable = false,
  disabled = false,
  onSave,
}: ProjectWorkspacePromptCardProps) {
  const editorId = useId();
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draftValue, setDraftValue] = useState(value);
  const hasValue = Boolean(value.trim());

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

  useEffect(() => {
    if (!editing) {
      setDraftValue(value);
    }
  }, [editing, value]);

  const handleCopy = async () => {
    if (!hasValue || !navigator.clipboard?.writeText) {
      return;
    }

    await navigator.clipboard.writeText(value);
    setCopied(true);
  };

  const handleSave = async () => {
    if (!onSave) {
      return;
    }

    setSaving(true);

    try {
      await onSave(draftValue);
      setEditing(false);
    } catch {
      return;
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-[24px] border border-white/5 bg-white/[0.03] p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="text-[10px] font-black uppercase tracking-[0.28em] text-white/20">
          {label}
        </div>

        <div className="flex items-center gap-2">
          {editable && editing ? (
            <>
              <Button
                type="button"
                size="xs"
                aria-label={`Save ${label}`}
                disabled={disabled || saving}
                onClick={() => {
                  void handleSave();
                }}
                className="h-7 rounded-xl border border-emerald-500/15 bg-emerald-500/10 px-2.5 text-[11px] font-bold text-emerald-100 hover:bg-emerald-500/18"
              >
                <Check className="size-3.5" />
                Save
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label={`Cancel ${label}`}
                disabled={saving}
                onClick={() => {
                  setDraftValue(value);
                  setEditing(false);
                }}
                className="border border-white/8 bg-black/20 text-white/60 hover:border-white/15 hover:bg-white/[0.06] hover:text-white"
              >
                <X className="size-3.5" />
              </Button>
            </>
          ) : null}

          {editable && !editing ? (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              aria-label={`Edit ${label}`}
              disabled={disabled}
              onClick={() => {
                setDraftValue(value);
                setEditing(true);
              }}
              className="h-7 rounded-xl border border-white/8 bg-black/20 px-2.5 text-[11px] font-bold text-white/62 hover:border-white/15 hover:bg-white/[0.06] hover:text-white"
            >
              <PencilLine className="size-3.5" />
              Edit
            </Button>
          ) : null}

          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={`Copy ${label}`}
            disabled={!hasValue || editing}
            onClick={() => {
              void handleCopy();
            }}
            className={cn(
              "border border-white/8 bg-black/20 text-white/60 hover:border-white/15 hover:bg-white/[0.06] hover:text-white",
              editing && "opacity-40",
            )}
          >
            {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
          </Button>
        </div>
      </div>

      {editing ? (
        <div className="mt-3">
          <label htmlFor={editorId} className="sr-only">
            {label} Editor
          </label>
          <textarea
            id={editorId}
            value={draftValue}
            rows={6}
            aria-label={`${label} Editor`}
            disabled={disabled || saving}
            onChange={(event) => {
              setDraftValue(event.target.value);
            }}
            className="min-h-[132px] w-full resize-y rounded-[20px] border border-white/10 bg-black/25 px-4 py-3 text-sm leading-6 text-white outline-none transition-colors placeholder:text-white/18 focus:border-white/18"
          />
        </div>
      ) : (
        <div className="mt-3 text-sm leading-6 text-white/72">{value || "Pending"}</div>
      )}
    </div>
  );
}
