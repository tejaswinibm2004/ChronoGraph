"use client";

import {
  ExternalLink,
  FileText,
  GitCommitHorizontal,
  Hash,
  MessageSquare,
  Quote,
} from "lucide-react";
import { formatDate, formatTime } from "@/lib/chronograph/format";
import type { EvidenceSource } from "@/lib/chronograph/types";

interface CitationCardProps {
  source: EvidenceSource;
  index: number;
  active: boolean;
  onClick: () => void;
  /** Optional DOM id so chat and lens panels can both render the same source. */
  domId?: string;
}

const TYPE_META: Record<
  string,
  { label: string; icon: React.ReactNode; className: string }
> = {
  slack: {
    label: "Slack",
    icon: <MessageSquare size={12} />,
    className: "bg-violet-500/10 text-violet-300 border-violet-500/20",
  },
  github: {
    label: "Git PR",
    icon: <GitCommitHorizontal size={12} />,
    className: "bg-emerald-500/10 text-emerald-300 border-emerald-500/20",
  },
  jira: {
    label: "Jira",
    icon: <FileText size={12} />,
    className: "bg-sky-500/10 text-sky-300 border-sky-500/20",
  },
};

export function CitationCard({
  source,
  index,
  active,
  onClick,
  domId,
}: CitationCardProps) {
  const meta = TYPE_META[source.type] ?? TYPE_META.jira;
  return (
    <div
      id={domId ?? `citation-${source.id}`}
      onClick={onClick}
      className={`group cursor-pointer rounded-lg border p-3 transition-all ${
        active
          ? "border-sky-500/60 bg-sky-500/[0.07] ring-1 ring-sky-500/30"
          : "border-slate-800 bg-slate-900/40 hover:border-slate-700 hover:bg-slate-900/70"
      }`}
    >
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded bg-sky-500/15 font-mono text-[10px] font-bold text-sky-300">
          {index}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium ${meta.className}`}
            >
              {meta.icon} {meta.label}
            </span>
            <span className="text-[11px] font-medium text-slate-200">{source.author}</span>
            <span
              className="text-[10px] text-slate-500"
              title={`${formatDate(source.timestamp)} · ${formatTime(source.timestamp)}`}
            >
              {formatDate(source.timestamp)}
            </span>
          </div>
          <p className="mt-1.5 truncate text-[12px] font-medium text-slate-200">
            {source.title}
          </p>
          <p className="mt-1 line-clamp-3 text-[11px] leading-relaxed text-slate-400">
            <Quote size={10} className="mr-1 inline text-slate-600" />
            {source.text}
          </p>
          <div className="mt-2 flex items-center gap-3 text-[10px] text-slate-600">
            <span className="flex items-center gap-1 font-mono">
              <Hash size={10} /> {source.id}
            </span>
            {source.url && (
              <span className="flex items-center gap-1 text-sky-500/70 group-hover:text-sky-400">
                source link <ExternalLink size={10} />
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
