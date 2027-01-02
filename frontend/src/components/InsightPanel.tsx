"use client";

import { useState } from "react";
import { Database, GitBranch, Milestone, X } from "lucide-react";
import { CitationCard } from "./CitationCard";
import { GraphView } from "./GraphView";
import { EmptyState, TimelineView } from "./TimelineView";
import type { SubgraphResult } from "@/lib/chronograph/types";

type Tab = "timeline" | "graph" | "evidence";

interface InsightPanelProps {
  subgraph: SubgraphResult | null;
  activeSource: string | null;
  selectedNode: string | null;
  onSelectSource: (id: string) => void;
  onSelectNode: (id: string | null) => void;
  open: boolean;
  onClose: () => void;
}

const TABS: Array<{ id: Tab; label: string; icon: React.ReactNode }> = [
  { id: "timeline", label: "Timeline", icon: <Milestone size={13} /> },
  { id: "graph", label: "Graph", icon: <GitBranch size={13} /> },
  { id: "evidence", label: "Evidence", icon: <Database size={13} /> },
];

export function InsightPanel({
  subgraph,
  activeSource,
  selectedNode,
  onSelectSource,
  onSelectNode,
  open,
  onClose,
}: InsightPanelProps) {
  const [tab, setTab] = useState<Tab>("timeline");

  return (
    <>
      {open && (
        <button
          aria-label="Close insights"
          onClick={onClose}
          className="fixed inset-0 z-30 bg-black/60 xl:hidden"
        />
      )}
      <aside
        className={`fixed inset-y-0 right-0 z-40 flex w-full max-w-[420px] shrink-0 flex-col border-l border-slate-800/80 bg-[#0b1120]/95 backdrop-blur-xl transition-transform duration-300 xl:static xl:z-auto xl:w-[420px] xl:translate-x-0 ${
          open ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-800/80 px-4">
          <div className="flex items-center gap-2">
            <span className="section-label">Investigation lens</span>
            {subgraph && (
              <span className="font-mono text-[10px] text-slate-600">
                {subgraph.relations.length} relation types
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={onClose}
              aria-label="Close investigation lens"
              className="btn-ghost !px-2 !py-1.5 xl:hidden"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Investigation views"
          className="flex shrink-0 gap-1 border-b border-slate-800/80 px-3 py-2"
        >
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-[11px] font-medium transition ${
                tab === t.id
                  ? "bg-sky-500/10 text-sky-300 ring-1 ring-inset ring-sky-500/25"
                  : "text-slate-500 hover:bg-slate-800/50 hover:text-slate-300"
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto">
          {tab === "timeline" && (
            <TimelineView
              subgraph={subgraph}
              onSelectSource={onSelectSource}
              activeSource={activeSource}
            />
          )}
          {tab === "graph" && (
            <GraphView
              subgraph={subgraph}
              selectedNode={selectedNode}
              onSelectNode={onSelectNode}
            />
          )}
          {tab === "evidence" &&
            (subgraph && subgraph.evidence.length > 0 ? (
              <div className="space-y-2 p-3">
                <div className="mb-2 rounded-lg border border-slate-800/70 bg-slate-900/40 p-3 text-[10px] leading-relaxed text-slate-500">
                  Every claim in the answer is grounded in one of these artefacts.
                  The production engine returns the same payload from Neo4j.
                </div>
                {subgraph.evidence.map((e, i) => (
                  <CitationCard
                    key={e.id}
                    source={e}
                    index={i + 1}
                    active={activeSource === e.id}
                    onClick={() => onSelectSource(e.id)}
                    domId={`lens-citation-${e.id}`}
                  />
                ))}
              </div>
            ) : (
              <EmptyState text="No evidence retrieved yet." />
            ))}
        </div>
      </aside>
    </>
  );
}
