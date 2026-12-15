"use client";

import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock3,
  GitBranch,
  Network,
  ScanSearch,
  User,
} from "lucide-react";
import { CitationCard } from "./CitationCard";
import { tokenizeCitations } from "@/lib/chronograph/narrative";
import type { AskResponse } from "@/lib/chronograph/types";

interface MessageBubbleProps {
  role: "user" | "assistant";
  text?: string;
  response?: AskResponse;
  activeCitation: string | null;
  onCitation: (id: string) => void;
}

export function MessageBubble({
  role,
  text,
  response,
  activeCitation,
  onCitation,
}: MessageBubbleProps) {
  if (role === "user") {
    return (
      <div className="animate-fade-up flex justify-end gap-3">
        <div className="max-w-[85%] rounded-2xl rounded-tr-sm border border-sky-500/20 bg-gradient-to-br from-sky-500/15 to-indigo-500/10 px-4 py-3 text-[13px] leading-relaxed text-slate-100 sm:max-w-[70%]">
          {text}
        </div>
        <div className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-slate-700 bg-slate-800/60 text-slate-300">
          <User size={15} />
        </div>
      </div>
    );
  }

  if (!response) return null;
  const { answer, citations, subgraph, meta } = response;
  const citationById = new Map(citations.map((c, i) => [i + 1, c.id]));

  return (
    <div className="animate-fade-up flex gap-3">
      <div className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-sky-400 to-indigo-500 text-white shadow-lg shadow-indigo-950/40">
        <Network size={16} />
      </div>

      <div className="min-w-0 flex-1 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[13px] font-semibold text-white">ChronoGraph</span>
          <span className="chip !py-0.5 !text-[10px]">
            <ScanSearch size={11} className="text-sky-400" />
            {subgraph.nodes.length} nodes · {subgraph.edges.length} relations
          </span>
          <span className="chip !py-0.5 !text-[10px]">
            <Clock3 size={11} className="text-emerald-400" />
            {meta.latencyMs} ms
          </span>
          <span className="chip !py-0.5 !text-[10px]">
            <CheckCircle2 size={11} className="text-violet-400" />
            confidence {subgraph.score}
          </span>
          {meta.followUp && (
            <span className="chip !py-0.5 !text-[10px]">follow-up</span>
          )}
        </div>

        <div className="panel p-4 sm:p-5">
          <div className="mb-3 flex items-center gap-2">
            <BookOpen size={14} className="text-sky-400" />
            <span className="section-label">Forensic summary</span>
          </div>
          <p className="text-[13px] leading-7 text-slate-200">
            {renderInline(answer.summary, citationById, onCitation)}
          </p>
        </div>

        <div className="space-y-3">
          {answer.sections.map((section) => (
            <div key={section.heading} className="pl-4">
              <div className="mb-2 flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
                <h3 className="text-[12px] font-semibold uppercase tracking-wide text-sky-300/90">
                  {section.heading}
                </h3>
              </div>
              <div className="space-y-2 border-l border-slate-800 pl-4">
                {section.paragraphs.map((p, i) => (
                  <p key={i} className="text-[12.5px] leading-6 text-slate-400">
                    {renderInline(p.text, citationById, onCitation)}
                  </p>
                ))}
              </div>
            </div>
          ))}
        </div>

        {answer.concerns.length > 0 && (
          <div>
            <div className="mb-2 flex items-center gap-2">
              <AlertTriangle size={14} className="text-amber-400" />
              <span className="section-label !text-amber-400/80">
                Main engineering concerns
              </span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {answer.concerns.map((concern) => (
                <div
                  key={concern.label}
                  className="rounded-lg border border-amber-500/15 bg-amber-500/[0.04] p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold text-amber-200">
                      {concern.label}
                    </span>
                    <span className="text-[10px] text-slate-500">{concern.raisedBy}</span>
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
                    {concern.detail}{" "}
                    {citationById.get(1) && (
                      <button
                        onClick={() => onCitation(concern.citation)}
                        className="font-mono text-sky-400 hover:underline"
                      >
                        [{citationIndex(concern.citation, citations)}]
                      </button>
                    )}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex gap-3 rounded-lg border border-emerald-500/20 bg-emerald-500/[0.05] p-4">
          <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-400" />
          <div>
            <div className="section-label !text-emerald-400/80">Outcome</div>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-slate-200">
              {renderInline(answer.outcome, citationById, onCitation)}
            </p>
          </div>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <GitBranch size={14} className="text-violet-400" />
              <span className="section-label">Citation trail · {citations.length} sources</span>
            </div>
            <span className="text-[10px] text-slate-600">
              click a citation to cross-reference
            </span>
          </div>
          <div className="grid gap-2 lg:grid-cols-2">
            {citations.map((c, i) => (
              <CitationCard
                key={c.id}
                source={c}
                index={i + 1}
                active={activeCitation === c.id}
                onClick={() => onCitation(c.id)}
              />
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 text-[10px] text-slate-600">
          <ArrowRight size={11} />
          {meta.engine} · graph snapshot {subgraph.timeRange?.from.slice(0, 10) ?? "all time"} →{" "}
          {subgraph.timeRange?.to.slice(0, 10) ?? "all time"}
        </div>
      </div>
    </div>
  );
}

function citationIndex(id: string, citations: AskResponse["citations"]): number {
  return citations.findIndex((c) => c.id === id) + 1;
}

function renderInline(
  text: string,
  citationById: Map<number, string>,
  onCitation: (id: string) => void,
): React.ReactNode {
  return tokenizeCitations(text).map((part, i) => {
    if (!part.citation) return <span key={i}>{part.text}</span>;
    const number = Number(part.citation.replace(/[\[\]]/g, ""));
    const id = citationById.get(number);
    return (
      <button
        key={i}
        onClick={() => id && onCitation(id)}
        title={id ?? "source"}
        className="mx-0.5 inline-flex h-4 min-w-[17px] items-center justify-center rounded bg-sky-500/15 px-1 align-middle font-mono text-[10px] font-bold text-sky-300 transition hover:bg-sky-500 hover:text-white"
      >
        {number}
      </button>
    );
  });
}
