/**
 * Core domain types for ChronoGraph.
 *
 * These types intentionally mirror the production Python models in
 * `backend/chronograph/models.py` so the demo UI and the Airflow/Neo4j
 * pipeline speak the same language.
 */

export type SourceType = "slack" | "github" | "jira";

export type EntityType =
  | "Person"
  | "Technology"
  | "Concept"
  | "System"
  | "Organization";

export type RelationType =
  | "ADVOCATED_FOR"
  | "ARGUED_AGAINST"
  | "RAISED_CONCERN"
  | "SUPPORTED"
  | "COMMITTED_CODE"
  | "CREATED_TICKET"
  | "DECIDED"
  | "MIGRATED_TO"
  | "MENTIONED"
  | "BLOCKED_BY";

/** A single historical artefact: a Slack message, a Git PR, or a Jira ticket. */
export interface EvidenceSource {
  id: string;
  type: SourceType;
  timestamp: string; // ISO 8601
  author: string;
  /** Slack channel, PR title, or Jira summary. */
  title: string;
  text: string;
  url?: string;
}

/** One (subject, relation, object) statement extracted by the graph extractor. */
export interface ExtractedTriple {
  subject: string;
  relation: RelationType;
  object: string;
  context: string;
}

export interface GraphNode {
  id: string;
  name: string;
  type: EntityType;
  description?: string;
  firstSeen: string;
  lastSeen: string;
  occurrences: number;
  degree: number;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  relation: RelationType;
  timestamp: string;
  context: string;
  evidenceIds: string[];
  weight: number;
}

export interface TemporalGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  sources: EvidenceSource[];
}

export interface TimeRange {
  from: string;
  to: string;
}

export interface SubgraphResult {
  nodes: GraphNode[];
  edges: GraphEdge[];
  evidence: EvidenceSource[];
  timeRange: TimeRange | null;
  seedNodes: string[];
  score: number;
  relations: RelationType[];
}

export interface NarrativeParagraph {
  text: string;
  /** Evidence ids cited by this paragraph. */
  citations: string[];
}

export interface NarrativeSection {
  heading: string;
  paragraphs: NarrativeParagraph[];
}

export interface NarrativeConcern {
  label: string;
  detail: string;
  citation: string;
  raisedBy: string;
}

export interface Narrative {
  summary: string;
  sections: NarrativeSection[];
  concerns: NarrativeConcern[];
  outcome: string;
  citations: string[];
}

export interface AskResponse {
  answer: Narrative;
  citations: EvidenceSource[];
  subgraph: SubgraphResult;
  meta: {
    mode: "demo" | "production";
    question: string;
    followUp: boolean;
    latencyMs: number;
    engine: string;
    generatedAt: string;
  };
}
