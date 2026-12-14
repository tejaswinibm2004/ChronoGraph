import { ENTITY_REGISTRY, MOCK_SOURCES } from "./mock-data";
import type {
  EntityType,
  EvidenceSource,
  GraphEdge,
  GraphNode,
  RelationType,
  TemporalGraph,
  TimeRange,
} from "./types";

/**
 * Builds the temporal knowledge graph from raw evidence.
 *
 * The production equivalent is `backend/chronograph/graph/neo4j_store.py`,
 * which MERGEs the same triples into Neo4j with `timestamp` properties on
 * every node and relationship.
 */
export function buildGraph(
  sources: EvidenceSource[] = MOCK_SOURCES as EvidenceSource[],
  triplesBySource: Map<string, Array<import("./types").ExtractedTriple>> = buildTripleIndex(),
): TemporalGraph {
  const nodeMap = new Map<string, GraphNode>();
  const edgeMap = new Map<string, GraphEdge>();

  const typeOf = (name: string): EntityType =>
    ENTITY_REGISTRY[name]?.type ?? "Concept";

  const touchNode = (name: string, timestamp: string) => {
    const existing = nodeMap.get(name);
    if (existing) {
      existing.occurrences += 1;
      if (timestamp < existing.firstSeen) existing.firstSeen = timestamp;
      if (timestamp > existing.lastSeen) existing.lastSeen = timestamp;
      return existing;
    }
    const node: GraphNode = {
      id: name,
      name,
      type: typeOf(name),
      description: ENTITY_REGISTRY[name]?.description,
      firstSeen: timestamp,
      lastSeen: timestamp,
      occurrences: 1,
      degree: 0,
    };
    nodeMap.set(name, node);
    return node;
  };

  for (const src of sources) {
    const triples = triplesBySource.get(src.id) ?? [];
    for (const triple of triples) {
      touchNode(triple.subject, src.timestamp);
      touchNode(triple.object, src.timestamp);

      const key = [triple.subject, triple.relation, triple.object].join("|");
      const existing = edgeMap.get(key);
      if (existing) {
        existing.weight += 1;
        if (!existing.evidenceIds.includes(src.id))
          existing.evidenceIds.push(src.id);
        if (src.timestamp < existing.timestamp) {
          existing.timestamp = src.timestamp;
          existing.context = triple.context;
        }
      } else {
        edgeMap.set(key, {
          id: key,
          source: triple.subject,
          target: triple.object,
          relation: triple.relation,
          timestamp: src.timestamp,
          context: triple.context,
          evidenceIds: [src.id],
          weight: 1,
        });
      }
    }
  }

  const edges = [...edgeMap.values()].sort((a, b) =>
    a.timestamp.localeCompare(b.timestamp),
  );
  for (const edge of edges) {
    const s = nodeMap.get(edge.source);
    const t = nodeMap.get(edge.target);
    if (s) s.degree += edge.weight;
    if (t) t.degree += edge.weight;
  }

  return {
    nodes: [...nodeMap.values()].sort((a, b) =>
      a.name.localeCompare(b.name),
    ),
    edges,
    sources: [...sources].sort((a, b) =>
      a.timestamp.localeCompare(b.timestamp),
    ),
  };
}

function buildTripleIndex(): Map<string, Array<import("./types").ExtractedTriple>> {
  const map = new Map<string, Array<import("./types").ExtractedTriple>>();
  for (const src of MOCK_SOURCES) {
    map.set(src.id, (src as { triples?: import("./types").ExtractedTriple[] }).triples ?? []);
  }
  return map;
}

let cachedGraph: TemporalGraph | null = null;

/** Singleton used by the API routes (mirrors a long-lived graph handle). */
export function getGraph(): TemporalGraph {
  if (!cachedGraph) cachedGraph = buildGraph();
  return cachedGraph;
}

export function getNode(graph: TemporalGraph, id: string): GraphNode | undefined {
  return graph.nodes.find((n) => n.id === id);
}

export function getSource(
  graph: TemporalGraph,
  id: string,
): EvidenceSource | undefined {
  return graph.sources.find((s) => s.id === id);
}

export function edgesFor(
  graph: TemporalGraph,
  nodeId: string,
  options: {
    relation?: RelationType;
    range?: TimeRange;
    direction?: "in" | "out" | "both";
  } = {},
): GraphEdge[] {
  const { relation, range, direction = "both" } = options;
  return graph.edges.filter((e) => {
    if (relation && e.relation !== relation) return false;
    if (range && (e.timestamp < range.from || e.timestamp > range.to))
      return false;
    if (direction === "out" && e.source !== nodeId) return false;
    if (direction === "in" && e.target !== nodeId) return false;
    return e.source === nodeId || e.target === nodeId;
  });
}

export function graphStats(graph: TemporalGraph) {
  const byType: Record<string, number> = {};
  for (const node of graph.nodes) {
    byType[node.type] = (byType[node.type] ?? 0) + 1;
  }
  const bySource: Record<string, number> = {};
  for (const src of graph.sources) {
    bySource[src.type] = (bySource[src.type] ?? 0) + 1;
  }
  return {
    nodes: graph.nodes.length,
    edges: graph.edges.length,
    sources: graph.sources.length,
    nodeTypes: byType,
    sourceTypes: bySource,
    earliest: graph.sources[0]?.timestamp ?? null,
    latest: graph.sources[graph.sources.length - 1]?.timestamp ?? null,
  };
}
