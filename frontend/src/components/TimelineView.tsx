"use client";

import {
  FileText,
  GitCommitHorizontal,
  MessageSquare,
  Milestone,
  Quote,
} from "lucide-react";
import { formatDate, formatMonthYear, formatTime } from "@/lib/chronograph/format";
import type { EvidenceSource, SubgraphResult } from "@/lib/chronograph/types";

interface TimelineViewProps {
  subgraph: SubgraphResult | null;
  onSelectSource: (id: string) => void;
  activeSource: string | null;
}

const ICONS: Record<string, React.ReactNode> = {
  slack: <MessageSquare size={12} />,
  github: <GitCommitHorizontal size={12} />,
  jira: <FileText size={12} />,
};

const COLORS: Record<string, string> = {
  slack: "text-violet-300 border-violet-500/30 bg-violet-500/10",
  github: "text-emerald-300 border-emerald-500/30 bg-emerald-500/10",
  jira: "text-sky-300 border-sky-500/30 bg-sky-500/10",
};

export function TimelineView({
  subgraph,
  onSelectSource,
  activeSource,
}: TimelineViewProps) {
  if (!subgraph || subgraph.evidence.length === 0) {
    return <EmptyState text="Ask a question to reconstruct the timeline." />;
  }

  const grouped = new Map<string, EvidenceSource[]>();
  for (const e of subgraph.evidence) {
    const d = new Date(e.timestamp);
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    grouped.set(key, [...(grouped.get(key) ?? []), e]);
  }

  return (
    <div className="space-y-5 p-4">
      {[...grouped.entries()].sort().map(([key, items]) => {
        return (
          <div key={key}>
            <div className="mb-3 flex items-center gap-2">
              <Milestone size={13} className="text-sky-400" />
              <span className="text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                {formatMonthYear(`${key}-01T00:00:00Z`)}
              </span>
              <span className="h-px flex-1 bg-gradient-to-r from-slate-700 to-transparent" />
              <span className="font-mono text-[10px] text-slate-600">{items.length}</span>
            </div>
            <div className="relative space-y-2.5 border-l border-slate-800 pl-5">
              {items.map((item) => (
                <button
                  key={item.id}
                  onClick={() => onSelectSource(item.id)}
                  title={`${formatDate(item.timestamp)} · ${formatTime(item.timestamp)}`}
                  className={`relative block w-full rounded-lg border p-3 text-left transition ${
                    activeSource === item.id
                      ? "border-sky-500/60 bg-sky-500/[0.07]"
                      : "border-slate-800/70 bg-slate-900/40 hover:border-slate-700 hover:bg-slate-900/70"
                  }`}
                >
                  <span
                    className={`absolute -left-[26px] top-3.5 grid h-3 w-3 place-items-center rounded-full border-2 border-[#0e1524] ${COLORS[item.type]}`}
                  />
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[9px] font-semibold uppercase ${COLORS[item.type]}`}
                    >
                      {ICONS[item.type]} {item.type}
                    </span>
                    <span className="text-[10px] text-slate-500">
                      {formatDate(item.timestamp)}
                    </span>
                    <span className="ml-auto truncate text-[10px] text-slate-500">
                      {item.author}
                    </span>
                  </div>
                  <p className="mt-2 truncate text-[11.5px] font-medium text-slate-200">
                    {item.title}
                  </p>
                  <p className="mt-1 line-clamp-2 text-[10.5px] leading-relaxed text-slate-400">
                    <Quote size={9} className="mr-1 inline text-slate-600" />
                    {item.text}
                  </p>
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function EmptyState({ text }: { text: string }) {
  return (
    <div className="flex h-full min-h-[220px] flex-col items-center justify-center gap-2 p-6 text-center">
      <Milestone size={22} className="text-slate-700" />
      <p className="text-[12px] text-slate-500">{text}</p>
    </div>
  );
}
