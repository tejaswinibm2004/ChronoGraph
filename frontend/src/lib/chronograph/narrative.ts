import { getGraph } from "./graph-store";
import type {
  EvidenceSource,
  GraphEdge,
  Narrative,
  NarrativeConcern,
  NarrativeParagraph,
  NarrativeSection,
  RelationType,
  SubgraphResult,
  TemporalGraph,
} from "./types";

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const ADVOCATE_RELATIONS: RelationType[] = ["ADVOCATED_FOR", "SUPPORTED"];
const CONCERN_RELATIONS: RelationType[] = ["RAISED_CONCERN", "ARGUED_AGAINST"];

function formatDate(iso: string): string {
  const d = new Date(iso);
  return `${MONTH_NAMES[d.getUTCMonth()].slice(0, 3)} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

function firstSentence(text: string, max = 210): string {
  const clean = text.replace(/\s+/g, " ").trim();
  const sentence = clean.split(/(?<=[.!?])\s+/)[0] ?? clean;
  if (sentence.length <= max) return sentence;
  return `${sentence.slice(0, max).replace(/\s+\S*$/, "")}…`;
}

function excerpt(text: string, max = 240): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max).replace(/\s+\S*$/, "")}…`;
}

function unique<T>(items: T[]): T[] {
  return [...new Set(items)];
}

function joinNames(names: string[]): string {
  if (names.length === 0) return "the engineering team";
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(", ")}, and ${names.at(-1)}`;
}

export interface ComposeOptions {
  graph?: TemporalGraph;
  priorNarrative?: Narrative | null;
}

/**
 * Produces the cited forensic narrative. In production this method is
 * replaced by `TemporalRAGEngine.generate()` (GPT-4o) using the same
 * subgraph + evidence payload and a strict citation system prompt.
 */
export function composeNarrative(
  question: string,
  result: SubgraphResult,
  options: ComposeOptions = {},
): Narrative {
  const graph = options.graph ?? getGraph();
  const evidence = result.evidence;
  const byId = new Map(evidence.map((e) => [e.id, e]));
  const citationIndex = new Map(evidence.map((e, i) => [e.id, i + 1]));

  const cite = (ids: string[]): string => {
    const numbers = unique(
      ids.filter((id) => citationIndex.has(id)).map((id) => citationIndex.get(id)!),
    ).slice(0, 3);
    return numbers.map((n) => `[${n}]`).join("");
  };

  const edges = result.edges;
  const objectorSetInitial = new Set(
    edges
      .filter((e) => e.relation === "ARGUED_AGAINST")
      .map((e) => e.source),
  );
  let advocates = unique(
    edges
      .filter(
        (e) =>
          e.relation === "ADVOCATED_FOR" &&
          graph.nodes.find((n) => n.id === e.target)?.type === "Technology",
      )
      .map((e) => e.source),
  );
  if (advocates.length === 0) {
    advocates = unique(
      edges
        .filter(
          (e) =>
            e.relation === "SUPPORTED" &&
            !objectorSetInitial.has(e.source) &&
            graph.nodes.find((n) => n.id === e.target)?.type === "Technology",
        )
        .map((e) => e.source),
    );
  }
  const objectors = unique(
    edges
      .filter(
        (e) =>
          CONCERN_RELATIONS.includes(e.relation) &&
          graph.nodes.find((n) => n.id === e.source)?.type === "Person",
      )
      .map((e) => e.source),
  );
  const deciders = unique(
    edges
      .filter(
        (e) =>
          e.relation === "DECIDED" &&
          graph.nodes.find((n) => n.id === e.source)?.type === "Person",
      )
      .map((e) => e.source),
  );
  const NON_CONCERN_TARGETS = new Set(["GCP", "AWS", "EKS", "Legacy Platform", "Infotact"]);
  const concernTargets = unique(
    edges
      .filter((e) => CONCERN_RELATIONS.includes(e.relation))
      .map((e) => e.target)
      .filter((name) => {
        if (NON_CONCERN_TARGETS.has(name)) return false;
        const node = graph.nodes.find((n) => n.id === name);
        return node?.type === "Concept" || node?.type === "Technology";
      }),
  );

  const decisionEdges = edges.filter(
    (e) => e.relation === "DECIDED" && e.target === "GCP",
  );
  const migrationEdges = edges.filter((e) => e.relation === "MIGRATED_TO");
  const firstEvidence = evidence[0];
  const lastEvidence = evidence[evidence.length - 1];
  const decisionEvidence = decisionEdges[decisionEdges.length - 1];
  const migrationEvidence = migrationEdges[0];

  const phaseEvidence = (edgeList: GraphEdge[]): string[] =>
    unique(edgeList.flatMap((e) => e.evidenceIds));

  // ---- Summary -----------------------------------------------------------
  const monthYear = (iso: string) => {
    const d = new Date(iso);
    return `${MONTH_NAMES[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  };
  const span = evidence.length
    ? `${monthYear(firstEvidence.timestamp)} to ${monthYear(lastEvidence.timestamp)}`
    : "the recorded period";
  const topConcerns = concernTargets.slice(0, 3);
  const summary =
    `Between ${span.replace(" to ", " and ")}, ${joinNames(advocates.slice(0, 3))} championed the move to GCP, ` +
    `arguing that rising AWS spend and better latency justified the work` +
    `${cite(phaseEvidence(edges.filter((e) => ADVOCATE_RELATIONS.includes(e.relation))))}. ` +
    `${joinNames(objectors.slice(0, 3))} pushed back, not on the destination but on ` +
    `${topConcerns.length ? joinNames(topConcerns.map((c) => c.toLowerCase())) : "execution risk"}` +
    `${cite(phaseEvidence(edges.filter((e) => CONCERN_RELATIONS.includes(e.relation))))}. ` +
    `${joinNames(deciders.slice(0, 2))} ${decisionEvidence ? "set the decision gates" : "owned the call"}` +
    `${decisionEvidence ? cite(decisionEvidence.evidenceIds) : ""}, and the cutover completed ` +
    `${migrationEvidence ? `on ${formatDate(migrationEvidence.timestamp)}` : "after the pilot phase"}` +
    `${migrationEvidence ? cite(migrationEvidence.evidenceIds) : ""}.`;

  // ---- Chronological sections -------------------------------------------
  const byMonth = new Map<string, EvidenceSource[]>();
  for (const e of evidence) {
    const d = new Date(e.timestamp);
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    const list = byMonth.get(key) ?? [];
    list.push(e);
    byMonth.set(key, list);
  }

  const phaseFor = (key: string): string => {
    const [year, month] = key.split("-").map(Number);
    if (year === 2023 && month <= 2) return "The trigger: cost and a legacy platform";
    if (year === 2023 && month <= 6) return "The engineering debate";
    if (year === 2023 && month <= 9) return "Security gate and go / no-go";
    if (year === 2023) return "Cutover and first results";
    return "Aftermath and follow-through";
  };

  const sections: NarrativeSection[] = [];
  for (const [key, items] of [...byMonth.entries()].sort()) {
    const d = new Date(`${key}-01T00:00:00Z`);
    const heading = `${MONTH_NAMES[d.getUTCMonth()]} ${d.getUTCFullYear()} · ${phaseFor(key)}`;
    const paragraphs: NarrativeParagraph[] = [];
    const picks = items.slice(0, 2);
    for (const item of picks) {
      paragraphs.push({
        text: `${formatDate(item.timestamp)} — ${item.author} (${item.title}): ${firstSentence(item.text)}`,
        citations: [item.id],
      });
    }
    sections.push({ heading, paragraphs });
  }

  // ---- Engineering concerns ---------------------------------------------
  const concerns: NarrativeConcern[] = concernTargets
    .slice(0, 6)
    .map((target) => {
      const matching = edges.filter(
        (e) => CONCERN_RELATIONS.includes(e.relation) && e.target === target,
      );
      const supporting = unique(matching.flatMap((e) => e.evidenceIds))
        .map((id) => byId.get(id))
        .filter((e): e is EvidenceSource => Boolean(e))
        .sort((a, b) => a.timestamp.localeCompare(b.timestamp))[0];
      const raisedBy = matching[0]?.source ?? "Engineering";
      const LABELS: Record<string, string> = {
        "Security compliance": "Security & IAM gates",
        "Data gravity": "Data gravity & egress cost",
        "Cloud cost": "Cost governance",
        "Query latency": "Latency & performance",
        "Migration risk": "Migration & rollback risk",
        "Pub/Sub": "Event-stream correctness",
      };
      const label = LABELS[target] ?? target;
      const detail = supporting
        ? firstSentence(supporting.text, 190)
        : `Raised as a concern during the evaluation of ${target}.`;
      return {
        label,
        detail,
        raisedBy,
        citation: supporting?.id ?? matching[0]?.evidenceIds[0] ?? "",
      };
    })
    .filter((c) => c.citation);

  // ---- Outcome -----------------------------------------------------------
  const outcomeSource = migrationEvidence
    ? byId.get(migrationEvidence.evidenceIds[0])
    : lastEvidence;
  const outcome = outcomeSource
    ? `${excerpt(outcomeSource.text, 240)} ${cite([outcomeSource.id])}`
    : "The graph contains no recorded cutover event for this query.";

  const citations = evidence.map((e) => e.id);

  // A follow-up answer reuses the previous conclusion as a short bridge.
  const followUpBridge = options.priorNarrative
    ? `Building on the earlier finding that ${options.priorNarrative.outcome.replace(/\[\d+\]/g, "").slice(0, 140)}… `
    : "";

  return {
    summary: followUpBridge + summary,
    sections,
    concerns,
    outcome,
    citations,
  };
}

/** Splits paragraph text into plain segments and citation markers for the UI. */
export function tokenizeCitations(text: string): Array<{ text: string; citation?: string }> {
  const parts = text.split(/(\[\d+\])/g).filter(Boolean);
  return parts.map((part) =>
    /^\[\d+\]$/.test(part) ? { text: part, citation: part } : { text: part },
  );
}
