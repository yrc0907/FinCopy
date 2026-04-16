import type { WorkspaceMetric } from "./project-workspace-data";

type ProjectWorkspaceSummaryProps = {
  metrics: WorkspaceMetric[];
};

export function ProjectWorkspaceSummary({ metrics }: ProjectWorkspaceSummaryProps) {
  return (
    <div className="border-b border-white/5 bg-white/[0.01] px-6 py-5 md:px-8">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => (
          <div
            key={metric.label}
            className="group relative overflow-hidden rounded-3xl border border-white/5 bg-white/[0.02] p-5 transition-all hover:border-white/10 hover:bg-white/[0.04]"
          >
            <div className="absolute -right-6 -top-6 size-28 rounded-full bg-white/[0.03] transition-transform duration-500 group-hover:scale-125" />
            <div className="relative">
              <div className="text-[10px] font-black uppercase tracking-[0.3em] text-white/25">
                {metric.label}
              </div>
              <div className="mt-3 flex items-end justify-between gap-3">
                <div className="text-3xl font-black tracking-tight text-white">
                  {metric.value}
                </div>
                <div className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-white/45">
                  {metric.hint}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
