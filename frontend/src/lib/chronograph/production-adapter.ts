import type {
  AskResponse,
  EntityType,
  EvidenceSource,
  RelationType,
} from "./types";

/**
 * Maps the FastAPI `AskResponse` (snake_case Pydantic models) onto the exact
 * shape the UI consumes. Set `CHRONOGRAPH_API_URL=http://localhost:8000` to
 * switch the app from the built-in demo engine to the real Neo4j + GPT-4o
 * pipeline described in /backend.
 */

type BackendPayload = {
  answer: {
    summary: string;
    sections: Array<{ heading: string; paragraphs: string[] }>;
    concerns: Array<{
      label: string;
      detail: string;
      raisedBy: string;
      citation: string;
    }>;
    outcome: string;
  };
  citations: Array<{ number: number; document: EvidenceSource; quote: string }>;
  subgraph: {
    nodes: Array<{
      id: string;
      name: string;
      type: string;
      description?: string | null;
      first_seen: string;
      last_seen: string;
      occurrences: number;
      degree: number;
    }>;
    edges: Array<{
      id: string;
      source: string;
      target: string;
      relation: string;
      timestamp: string;
      context: string;
      evidence_ids: string[];
      weight: number;
    }>;
    evidence: EvidenceSource[];
    relation_types: string[];
    time_from: string | null;
    time_to: string | null;
    seed_nodes: string[];
    score: number;
  };
  meta: Record<string, unknown>;
};

export function mapBackendResponse(payload: BackendPayload): AskResponse {
  const citationIds = new Map(
    payload.citations.map((c, i) => [c.number || i + 1, c.document.id]),
  );

  const citationsIn = (text: string): string[] =>
    [...text.matchAll(/\[(\d+)\]/g)]
      .map((m) => citationIds.get(Number(m[1])))
      .filter((id): id is string => Boolean(id));

  const paragraphs = payload.answer.sections.map((section) => ({
    heading: section.heading,
    paragraphs: section.paragraphs.map((text) => ({
      text,
      citations: citationsIn(text),
    })),
  }));

  return {
    answer: {
      summary: payload.answer.summary,
      sections: paragraphs,
      concerns: payload.answer.concerns.map((c) => ({
        label: c.label,
        detail: c.detail,
        raisedBy: c.raisedBy,
        citation: c.citation,
      })),
      outcome: payload.answer.outcome,
      citations: [
        ...citationsIn(payload.answer.summary),
        ...citationsIn(payload.answer.outcome),
        ...payload.answer.concerns.map((c) => c.citation),
        ...payload.answer.sections.flatMap((s) =>
          s.paragraphs.flatMap(citationsIn),
        ),
      ].filter((id, i, all) => all.indexOf(id) === i),
    },
    citations: payload.citations.map((c) => c.document),
    subgraph: {
      nodes: payload.subgraph.nodes.map((n) => ({
        id: n.id,
        name: n.name,
        type: n.type as EntityType,
        description: n.description ?? undefined,
        firstSeen: n.first_seen,
        lastSeen: n.last_seen,
        occurrences: n.occurrences,
        degree: n.degree,
      })),
      edges: payload.subgraph.edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        relation: e.relation as RelationType,
        timestamp: e.timestamp,
        context: e.context,
        evidenceIds: e.evidence_ids,
        weight: e.weight,
      })),
      evidence: payload.subgraph.evidence,
      timeRange:
        payload.subgraph.time_from && payload.subgraph.time_to
          ? { from: payload.subgraph.time_from, to: payload.subgraph.time_to }
          : null,
      seedNodes: payload.subgraph.seed_nodes,
      score: payload.subgraph.score,
      relations: payload.subgraph.relation_types as RelationType[],
    },
    meta: {
      mode: "production",
      question: String(payload.meta.question ?? ""),
      followUp: Boolean(payload.meta.follow_up),
      latencyMs: Number(payload.meta.latency_ms ?? 0),
      engine: String(payload.meta.engine ?? "ChronoGraph production engine"),
      generatedAt: String(payload.meta.generated_at ?? new Date().toISOString()),
    },
  };
}
