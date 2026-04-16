import type { StoryBeat, StorySummary } from "../types/workspace";

type ProjectWorkspaceStoryPanelProps = {
  story: StorySummary | null;
  storyBeats: StoryBeat[];
};

function StoryMetaPill({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  if (!value.trim()) {
    return null;
  }

  return (
    <div className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.24em] text-white/50">
      {label} {value}
    </div>
  );
}

function StoryBeatCard({ beat }: { beat: StoryBeat }) {
  return (
    <div className="rounded-[28px] border border-white/5 bg-white/[0.02] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-[10px] font-black uppercase tracking-[0.3em] text-white/20">
            Beat
          </div>
          <h3 className="mt-2 text-xl font-black tracking-tight text-white">{beat.title}</h3>
        </div>

        <div className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.24em] text-white/45">
          {beat.startSeconds.toFixed(1)}s - {beat.endSeconds.toFixed(1)}s
        </div>
      </div>

      <div className="mt-4 text-sm leading-6 text-white/68">{beat.summary}</div>

      <div className="mt-4 flex flex-wrap gap-2">
        <StoryMetaPill label="Cast" value={beat.characters} />
        <StoryMetaPill label="Mood" value={beat.emotion} />
        <StoryMetaPill label="Merge" value={`${Math.round(beat.mergeConfidence * 100)}%`} />
      </div>

      {beat.asrText ? (
        <div className="mt-4 rounded-[22px] border border-white/5 bg-black/25 px-4 py-3 text-sm text-white/64">
          {beat.asrText}
        </div>
      ) : null}
    </div>
  );
}

export function ProjectWorkspaceStoryPanel({
  story,
  storyBeats,
}: ProjectWorkspaceStoryPanelProps) {
  if (!story || !story.summary.trim()) {
    return null;
  }

  return (
    <div className="border-b border-white/5 bg-white/[0.01] px-6 py-6 md:px-8">
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="rounded-[32px] border border-white/5 bg-white/[0.02] p-6 shadow-[0_20px_90px_rgba(0,0,0,0.24)]">
          <div className="text-[10px] font-black uppercase tracking-[0.35em] text-white/20">
            Story Spine
          </div>
          <h2 className="mt-3 text-3xl font-black tracking-tight text-white">
            {story.title}
          </h2>
          <div className="mt-4 max-w-3xl text-sm leading-7 text-white/72">{story.summary}</div>
          {story.hook ? (
            <div className="mt-5 rounded-[24px] border border-white/5 bg-black/25 p-4">
              <div className="text-[10px] font-black uppercase tracking-[0.3em] text-white/20">
                Hook
              </div>
              <div className="mt-3 text-sm leading-6 text-white/68">{story.hook}</div>
            </div>
          ) : null}
        </div>

        <div className="space-y-4">
          {storyBeats.map((beat) => (
            <StoryBeatCard key={beat.id} beat={beat} />
          ))}
        </div>
      </div>
    </div>
  );
}
