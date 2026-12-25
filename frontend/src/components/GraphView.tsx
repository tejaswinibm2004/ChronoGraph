"use client";

import { useMemo, useState } from "react";
import { GitBranch, Info, Network } from "lucide-react";
import { formatDate } from "@/lib/chronograph/format";
import type { GraphNode, RelationType, SubgraphResult } from "@/lib/chronograph/types";
import { EmptyState } from "./TimelineView";

const TYPE_COLORS: Record<string, string> = {
  Person: "#38bdf8",
  Technology: "#a78bfa",
  Concept: "#fbbf24",
  System: "#34d399",
  Organization: "#f472b6",
};

const REL_COLORS: Record<string, string> = {
  ADVOCATED_FOR: "#34d399",
  SUPPORTED: "#34d399",
  ARGUED_AGAINST: "#fb7185",
  RAISED_CONCERN: "#fbbf24",
  BLOCKED_BY: "#fb7185",
  DECIDED: "#a78bfa",
  COMMITTED_CODE: "#38bdf8",
  CREATED_TICKET: "#38bdf8",
  MIGRATED_TO: "#f0abfc",
  MENTIONED: "#64748b",
};

const TYPE_ORDER = ["Person", "Technology", "Concept", "System", "Organization"];
const WIDTH = 980;
const ROW_HEIGHT = 28;
const BAND_HEIGHT = 104;

interface GraphViewProps {
  subgraph: SubgraphResult | null;
  selectedNode: string | null;
  onSelectNode: (id: string | null) => void;
}

export function GraphView({ subgraph, selectedNode, onSelectNode }: GraphViewProps) {
  const [hovered, setHovered] = useState<string | null>(null);
  const [relationFilter, setRelationFilter] = useState<RelationType | "ALL">("ALL");

  const layout = useMemo(() => {
    if (!subgraph || subgraph.nodes.length === 0) return null;
    const nodes = subgraph.nodes;
    const edges = subgraph.edges;

    const nodeTime = new Map<string, number>();
    for (const e of edges) {
      const t = Date.parse(e.timestamp);
      nodeTime.set(e.source, Math.min(nodeTime.get(e.source) ?? t, t));
      nodeTime.set(e.target, Math.min(nodeTime.get(e.target) ?? t, t));
    }
    for (const n of nodes) {
      if (!nodeTime.has(n.id)) nodeTime.set(n.id, Date.parse(n.firstSeen));
    }
    const times = [...nodeTime.values()];
    const min = Math.min(...times);
    const max = Math.max(...times);
    const span = max - min || 1;
    // sqrt scaling spreads the dense early months without losing chronology.
    const xOf = (t: number) =>
      64 + Math.sqrt(Math.max(0, (t - min) / span)) * (WIDTH - 128);

    const presentTypes = TYPE_ORDER.filter((t) => nodes.some((n) => n.type === t));
    const positions = new Map<string, { x: number; y: number }>();
    for (const type of presentTypes) {
      const group = nodes
        .filter((n) => n.type === type)
        .sort((a, b) => (nodeTime.get(a.id) ?? 0) - (nodeTime.get(b.id) ?? 0));
      const bandTop = 56 + presentTypes.indexOf(type) * BAND_HEIGHT;
      group.forEach((n, i) => {
        positions.set(n.id, {
          x: xOf(nodeTime.get(n.id) ?? min),
          y: bandTop + (i % 3) * ROW_HEIGHT + 14,
        });
      });
    }
    const height = 56 + presentTypes.length * BAND_HEIGHT + 8;
    return { nodes, edges, positions, height };
  }, [subgraph]);

  if (!layout) return <EmptyState text="Ask a question to reveal the temporal subgraph." />;

  const { nodes, edges, positions, height } = layout;
  const visibleRelations = [...new Set(edges.map((e) => e.relation))].sort();
  const filteredEdges =
    relationFilter === "ALL" ? edges : edges.filter((e) => e.relation === relationFilter);
  const focus = hovered ?? selectedNode;
  const highlighted = new Set<string>();
  if (focus) {
    highlighted.add(focus);
    for (const e of edges) {
      if (e.source === focus) highlighted.add(e.target);
      if (e.target === focus) highlighted.add(e.source);
    }
  }
  const labelNodes = new Set(
    [...nodes].sort((a, b) => b.degree - a.degree).slice(0, 5).map((n) => n.id),
  );
  labelNodes.add(focus ?? "");
  const selected: GraphNode | undefined = nodes.find((n) => n.id === selectedNode);

  const evidenceItems = subgraph!.evidence;
  const axisStart = Date.parse(evidenceItems[0]?.timestamp ?? "2023-01-01T00:00:00Z");
  const axisEnd = Date.parse(
    evidenceItems[evidenceItems.length - 1]?.timestamp ?? "2023-12-31T00:00:00Z",
  );
  const axisSpan = axisEnd - axisStart || 1;
  const axisLabel = (t: number) =>
    axisSpan < 45 * 86_400_000
      ? formatDate(new Date(t).toISOString()).slice(5)
      : new Date(t).toISOString().slice(0, 7);

  return (
    <div className="p-3">
      <div className="mb-3 flex flex-wrap items-center gap-1.5 px-1">
        <button
          onClick={() => setRelationFilter("ALL")}
          className={`chip !py-1 !text-[10px] ${relationFilter === "ALL" ? "!border-sky-500/50 !bg-sky-500/10 !text-sky-200" : ""}`}
        >
          All relations
        </button>
        {visibleRelations.map((r) => (
          <button
            key={r}
            onClick={() => setRelationFilter(r)}
            title={`Filter by ${r.replaceAll("_", " ").toLowerCase()}`}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-[9px] font-medium transition ${
              relationFilter === r
                ? "border-sky-500/50 bg-sky-500/10 text-sky-200"
                : "border-slate-700/70 bg-slate-900/60 text-slate-400 hover:text-slate-200"
            }`}
          >
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: REL_COLORS[r] }} />
            {r.replaceAll("_", " ").toLowerCase()}
          </button>
        ))}
      </div>

      <div className="grid-lines overflow-hidden rounded-lg border border-slate-800/70 bg-[#0a1020]/80">
        <svg viewBox={`0 0 ${WIDTH} ${height}`} className="block h-auto w-full">
          <defs>
            {[...new Set(Object.values(REL_COLORS))].map((color) => (
              <marker
                key={color}
                id={`arrow-${color.replace("#", "")}`}
                viewBox="0 0 10 10"
                refX="9"
                refY="5"
                markerWidth="5"
                markerHeight="5"
                orient="auto-start-reverse"
              >
                <path d="M 0 0 L 10 5 L 0 10 z" fill={color} opacity="0.75" />
              </marker>
            ))}
          </defs>

          {/* time axis */}
          <line x1="64" y1="30" x2={WIDTH - 64} y2="30" stroke="#1e293b" strokeWidth="1" />
          {[0, 0.25, 0.5, 0.75, 1].map((p) => {
            const t = axisStart + p * axisSpan;
            return (
              <text
                key={p}
                x={64 + Math.sqrt(p) * (WIDTH - 128)}
                y="22"
                textAnchor="middle"
                fill="#475569"
                fontSize="10"
                fontFamily="monospace"
              >
                {axisLabel(t)}
              </text>
            );
          })}

          {/* edges */}
          {filteredEdges.map((e) => {
            const a = positions.get(e.source);
            const b = positions.get(e.target);
            if (!a || !b) return null;
            const color = REL_COLORS[e.relation] ?? "#64748b";
            const mid = (a.x + b.x) / 2;
            const isFocused =
              Boolean(focus) && (e.source === focus || e.target === focus);
            const dim = Boolean(focus) && !isFocused;
            return (
              <path
                key={e.id}
                d={`M ${a.x} ${a.y} C ${mid} ${a.y}, ${mid} ${b.y}, ${b.x} ${b.y}`}
                fill="none"
                stroke={color}
                strokeWidth={isFocused ? 2.4 : Math.min(1 + e.weight * 0.25, 2.2)}
                opacity={dim ? 0.08 : isFocused ? 0.95 : 0.35}
                markerEnd={`url(#arrow-${color.replace("#", "")})`}
              >
                <title>{`${e.source} — ${e.relation.replaceAll("_", " ")} → ${e.target}`}</title>
              </path>
            );
          })}

          {/* nodes */}
          {nodes.map((n) => {
            const p = positions.get(n.id);
            if (!p) return null;
            const color = TYPE_COLORS[n.type] ?? "#94a3b8";
            const dim = Boolean(focus) && !highlighted.has(n.id);
            const r = 8 + Math.min(n.degree, 12) * 0.45;
            const showLabel = labelNodes.has(n.id);
            return (
              <g
                key={n.id}
                onMouseEnter={() => setHovered(n.id)}
                onMouseLeave={() => setHovered(null)}
                onClick={() => onSelectNode(selectedNode === n.id ? null : n.id)}
                className="cursor-pointer"
                opacity={dim ? 0.25 : 1}
              >
                <circle cx={p.x} cy={p.y} r={r + 5} fill={color} opacity="0.08" />
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={r}
                  fill="#0b1220"
                  stroke={color}
                  strokeWidth={selectedNode === n.id ? 3 : 1.8}
                />
                <circle cx={p.x} cy={p.y} r="2.5" fill={color} />
                {showLabel && (
                  <text
                    x={p.x}
                    y={p.y - r - 6}
                    textAnchor="middle"
                    fill="#cbd5e1"
                    fontSize="9.5"
                    stroke="#070b14"
                    strokeWidth="3"
                    style={{ paintOrder: "stroke" }}
                  >
                    {n.name}
                  </text>
                )}
                <title>{`${n.name} · ${n.type} · degree ${n.degree}`}</title>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 px-1 text-[9px] text-slate-500">
        {TYPE_ORDER.filter((t) => nodes.some((n) => n.type === t)).map((t) => (
          <span key={t} className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ background: TYPE_COLORS[t] }} />
            {t}
          </span>
        ))}
        <span className="ml-auto flex items-center gap-1.5 text-slate-600">
          <Info size={10} /> hover to inspect · x-axis = first mention
        </span>
      </div>

      {selected ? (
        <div className="mt-3 rounded-lg border border-sky-500/25 bg-sky-500/[0.05] p-3">
          <div className="flex items-center gap-2">
            <Network size={14} className="text-sky-400" />
            <span className="text-[12px] font-semibold text-white">{selected.name}</span>
            <span
              className="rounded border px-1.5 py-0.5 text-[9px] font-semibold uppercase"
              style={{
                color: TYPE_COLORS[selected.type],
                borderColor: `${TYPE_COLORS[selected.type]}55`,
              }}
            >
              {selected.type}
            </span>
          </div>
          <p className="mt-1.5 text-[11px] text-slate-400">
            {selected.description ?? "Entity extracted from historical evidence."}
          </p>
          <div className="mt-2 flex flex-wrap gap-3 text-[10px] text-slate-500">
            <span>{selected.degree} weighted relations</span>
            <span>{selected.occurrences} mentions</span>
            <span>first seen {selected.firstSeen.slice(0, 10)}</span>
            <span>last seen {selected.lastSeen.slice(0, 10)}</span>
          </div>
        </div>
      ) : (
        <div className="mt-3 flex items-center gap-2 rounded-lg border border-slate-800/70 bg-slate-900/40 px-3 py-2 text-[10px] text-slate-500">
          <GitBranch size={12} className="text-slate-600" />
          Click any node to inspect its role in the investigation.
        </div>
      )}
    </div>
  );
}
