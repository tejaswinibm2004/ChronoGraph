"use client";

import { Activity, GitBranch, Menu, Radio } from "lucide-react";

interface HeaderProps {
  onToggleSidebar: () => void;
  onToggleInsights: () => void;
  nodeCount?: number;
  edgeCount?: number;
}

export function Header({
  onToggleSidebar,
  onToggleInsights,
  nodeCount = 0,
  edgeCount = 0,
}: HeaderProps) {
  return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-800/80 bg-[#0a1020]/80 px-4 backdrop-blur-md sm:px-6">
      <div className="flex items-center gap-3">
        <button
          onClick={onToggleSidebar}
          className="btn-ghost !px-2 !py-2 lg:hidden"
          aria-label="Toggle sidebar"
        >
          <Menu size={17} />
        </button>
        <div className="relative grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-sky-400 via-indigo-500 to-fuchsia-500 shadow-lg shadow-indigo-950/50">
          <GitBranch size={19} className="text-white" />
          <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#0a1020] bg-emerald-400" />
        </div>
        <div>
          <h1 className="text-[15px] font-semibold tracking-tight text-white">
            ChronoGraph
          </h1>
          <p className="text-[10px] uppercase tracking-[0.16em] text-slate-500">
            Temporal GraphRAG · Enterprise Forensics
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <div className="hidden items-center gap-3 md:flex">
          <span className="chip" title="Entities in the temporal graph">
            <Activity size={12} className="text-sky-400" />
            {nodeCount} nodes
          </span>
          <span className="chip" title="Timestamped relationships in the graph">
            <GitBranch size={12} className="text-violet-400" />
            {edgeCount} relations
          </span>
        </div>
        <span className="chip border-emerald-500/25 bg-emerald-500/5 text-emerald-300">
          <Radio size={12} className="pulse-ring rounded-full" />
          Demo mode
        </span>
        <button
          onClick={onToggleInsights}
          className="btn-ghost !px-2 !py-2 xl:hidden"
          aria-label="Toggle insights"
        >
          <Activity size={17} />
        </button>
      </div>
    </header>
  );
}
