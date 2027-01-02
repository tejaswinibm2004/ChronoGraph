"use client";

import {
  ArrowUpRight,
  Boxes,
  CircleDot,
  Database,
  FileText,
  GitCommitHorizontal,
  MessageSquare,
  Plus,
  Sparkles,
  X,
} from "lucide-react";
import { SAMPLE_QUESTIONS } from "@/lib/chronograph/mock-data";

export interface GraphStatsView {
  nodes: number;
  edges: number;
  sources: number;
  nodeTypes: Record<string, number>;
  sourceTypes: Record<string, number>;
  earliest: string | null;
  latest: string | null;
}

interface SidebarProps {
  stats: GraphStatsView | null;
  onSample: (question: string) => void;
  onNew: () => void;
  open: boolean;
  onClose: () => void;
}

const SOURCE_ICONS: Record<string, React.ReactNode> = {
  slack: <MessageSquare size={13} />,
  github: <GitCommitHorizontal size={13} />,
  jira: <FileText size={13} />,
};

export function Sidebar({ stats, onSample, onNew, open, onClose }: SidebarProps) {
  return (
    <>
      {open && (
        <button
          aria-label="Close sidebar"
          onClick={onClose}
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[288px] shrink-0 flex-col border-r border-slate-800/80 bg-[#0b1120]/95 backdrop-blur-xl transition-transform duration-300 lg:static lg:z-auto lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-800/80 px-5 lg:hidden">
          <span className="text-sm font-semibold">Workspace</span>
          <button
            onClick={onClose}
            aria-label="Close workspace sidebar"
            className="btn-ghost !px-2 !py-2"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-5">
          <button onClick={onNew} className="btn-primary w-full">
            <Plus size={16} /> New investigation
          </button>

          <div className="mt-7">
            <p className="section-label mb-3 flex items-center gap-2">
              <Sparkles size={12} className="text-violet-400" />
              Try a forensic question
            </p>
            <div className="space-y-2">
              {SAMPLE_QUESTIONS.map((q, i) => (
                <button
                  key={q}
                  onClick={() => onSample(q)}
                  aria-label={`Ask: ${q}`}
                  title={`Ask: ${q}`}
                  className="group flex w-full items-start gap-2 rounded-lg border border-slate-800/70 bg-slate-900/40 p-3 text-left text-[12px] leading-relaxed text-slate-300 transition hover:border-sky-500/40 hover:bg-sky-500/5 hover:text-white"
                >
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded bg-slate-800 text-[10px] font-semibold text-slate-400 group-hover:bg-sky-500/20 group-hover:text-sky-300">
                    {i + 1}
                  </span>
                  <span className="flex-1">{q}</span>
                  <ArrowUpRight
                    size={13}
                    className="mt-1 shrink-0 text-slate-600 group-hover:text-sky-400"
                  />
                </button>
              ))}
            </div>
          </div>

          <div className="mt-8">
            <p className="section-label mb-3 flex items-center gap-2">
              <Database size={12} className="text-sky-400" />
              Graph index
            </p>
            {stats ? (
              <div className="grid grid-cols-3 gap-2">
                <StatCard label="Nodes" value={stats.nodes} icon={<CircleDot size={13} />} />
                <StatCard label="Edges" value={stats.edges} icon={<GitCommitHorizontal size={13} />} />
                <StatCard label="Sources" value={stats.sources} icon={<FileText size={13} />} />
              </div>
            ) : (
              <div className="h-[62px] animate-pulse rounded-lg bg-slate-800/40" />
            )}

            <div className="mt-3 space-y-1.5 rounded-lg border border-slate-800/70 bg-slate-900/40 p-3">
              {Object.entries(stats?.sourceTypes ?? {}).map(([key, value]) => (
                <div key={key} className="flex items-center justify-between text-[11px]">
                  <span className="flex items-center gap-2 capitalize text-slate-400">
                    <span className="text-sky-400">{SOURCE_ICONS[key]}</span>
                    {key}
                  </span>
                  <span className="font-mono text-slate-300">{value}</span>
                </div>
              ))}
              <div className="mt-2 border-t border-slate-800 pt-2 text-[10px] text-slate-500">
                {stats?.earliest ? stats.earliest.slice(0, 10) : "—"} →{" "}
                {stats?.latest ? stats.latest.slice(0, 10) : "—"}
              </div>
            </div>
          </div>

          <div className="mt-8">
            <p className="section-label mb-3 flex items-center gap-2">
              <Boxes size={12} className="text-emerald-400" />
              Pipeline
            </p>
            <ol className="relative space-y-3 border-l border-slate-800 pl-4 text-[11px] text-slate-400">
              {[
                "Airflow → Slack / Git / Jira",
                "Llama 3 → entity triples",
                "Neo4j → temporal graph",
                "GPT-4o → cited narrative",
              ].map((step, i) => (
                <li key={step} className="relative">
                  <span className="absolute -left-[21px] top-0.5 h-2 w-2 rounded-full border-2 border-[#0b1120] bg-sky-500/80" />
                  <span className="mr-1 font-mono text-slate-600">0{i + 1}</span>
                  {step}
                </li>
              ))}
            </ol>
          </div>
        </div>

        <div className="border-t border-slate-800/80 px-5 py-4 text-[10px] leading-relaxed text-slate-600">
          Demo data is synthetic. Production pipeline code lives in{" "}
          <code className="text-slate-400">/backend</code>.
        </div>
      </aside>
    </>
  );
}

function StatCard({
  label,
  value,
  icon,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-slate-800/70 bg-slate-900/40 p-2.5">
      <div className="mb-1 text-sky-400">{icon}</div>
      <div className="font-mono text-lg font-semibold leading-none text-white">{value}</div>
      <div className="mt-1 text-[10px] text-slate-500">{label}</div>
    </div>
  );
}
