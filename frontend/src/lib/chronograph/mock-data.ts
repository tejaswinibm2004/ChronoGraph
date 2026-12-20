import type {
  EntityType,
  EvidenceSource,
  ExtractedTriple,
  RelationType,
  SourceType,
} from "./types";

/**
 * The entity registry stands in for the NER/linking step of the production
 * extractor. In production this is replaced by LlamaIndex + a local Llama 3
 * model that resolves aliases ("GCP", "Google Cloud") to canonical nodes.
 */
export const ENTITY_REGISTRY: Record<
  string,
  { type: EntityType; description?: string; aliases?: string[] }
> = {
  "Priya Nair": {
    type: "Person",
    description: "Staff Engineer, cloud platform",
    aliases: ["Priya"],
  },
  "Marcus Chen": {
    type: "Person",
    description: "Lead SRE, reliability",
    aliases: ["Marcus"],
  },
  "Elena Rodriguez": {
    type: "Person",
    description: "VP Engineering, decision maker",
    aliases: ["Elena"],
  },
  "Tom Becker": {
    type: "Person",
    description: "Data Engineer, analytics",
    aliases: ["Tom"],
  },
  "Sarah Kim": {
    type: "Person",
    description: "Security Engineering lead",
    aliases: ["Sarah"],
  },
  "David Okafor": {
    type: "Person",
    description: "Platform Engineer, data infrastructure",
    aliases: ["David"],
  },
  AWS: {
    type: "Technology",
    description: " incumbent cloud provider",
    aliases: ["Amazon Web Services"],
  },
  GCP: {
    type: "Technology",
    description: "Google Cloud Platform",
    aliases: ["Google Cloud"],
  },
  Kubernetes: { type: "Technology", description: "container orchestration" },
  EKS: { type: "Technology", description: "AWS managed Kubernetes" },
  BigQuery: { type: "Technology", description: "GCP data warehouse" },
  Redshift: { type: "Technology", description: "AWS data warehouse" },
  Terraform: { type: "Technology", description: "infrastructure as code" },
  "Cloud Run": { type: "Technology", description: "GCP serverless compute" },
  "Pub/Sub": { type: "Technology", description: "GCP event streaming" },
  Kafka: { type: "Technology", description: "event streaming platform" },
  S3: { type: "Technology", description: "AWS object storage" },
  GCS: { type: "Technology", description: "Google Cloud Storage" },
  "VPC-SC": {
    type: "Technology",
    description: "VPC Service Controls",
  },
  "Workload Identity": {
    type: "Technology",
    description: "keyless GCP authentication",
  },
  "Cloud cost": { type: "Concept", description: "infrastructure spend" },
  "Migration risk": { type: "Concept", description: "cutover / rollback risk" },
  "Data gravity": { type: "Concept", description: "cost of moving data" },
  "Security compliance": { type: "Concept", description: "IAM and audit controls" },
  "Query latency": { type: "Concept", description: "p95 response times" },
  "Infotact": { type: "Organization", description: "the company" },
  "Legacy Platform": { type: "System", description: "the system under review" },
};

type TripleInput = Omit<ExtractedTriple, "context"> & { context?: string };

function source(
  id: string,
  type: SourceType,
  timestamp: string,
  author: string,
  title: string,
  text: string,
  triples: TripleInput[] = [],
  url?: string,
): EvidenceSource & { triples: ExtractedTriple[] } {
  return {
    id,
    type,
    timestamp,
    author,
    title,
    text,
    url,
    triples: triples.map((t) => ({
      subject: t.subject,
      relation: t.relation,
      object: t.object,
      context: t.context ?? text,
    })),
  };
}

const R = {
  ADVOCATED_FOR: "ADVOCATED_FOR",
  ARGUED_AGAINST: "ARGUED_AGAINST",
  RAISED_CONCERN: "RAISED_CONCERN",
  SUPPORTED: "SUPPORTED",
  COMMITTED_CODE: "COMMITTED_CODE",
  CREATED_TICKET: "CREATED_TICKET",
  DECIDED: "DECIDED",
  MIGRATED_TO: "MIGRATED_TO",
  MENTIONED: "MENTIONED",
  BLOCKED_BY: "BLOCKED_BY",
} satisfies Record<string, RelationType>;

/**
 * A deliberately messy, realistic history of the AWS -> GCP migration.
 * Every source carries the triples a Llama 3 extractor would have produced,
 * so the graph engine can be exercised without external API keys.
 */
export const MOCK_SOURCES: Array<
  EvidenceSource & { triples: ExtractedTriple[] }
> = [
  source(
    "slack-2023-01-12-001",
    "slack",
    "2023-01-12T09:24:00Z",
    "Priya Nair",
    "#eng-architecture",
    "Our AWS bill grew 34% in Q4 while traffic was flat. I pulled the numbers: EKS + Redshift + S3 egress are the big three. I think we should seriously evaluate GCP before the next budget cycle. Not a rip-and-replace, just a structured comparison.",
    [
      { subject: "Priya Nair", relation: R.ADVOCATED_FOR, object: "GCP" },
      { subject: "AWS", relation: R.MENTIONED, object: "Cloud cost" },
      { subject: "GCP", relation: R.MENTIONED, object: "Cloud cost" },
    ],
  ),
  source(
    "jira-ENG-1421",
    "jira",
    "2023-01-18T11:05:00Z",
    "Elena Rodriguez",
    "ENG-1421 · Evaluate GCP as an alternative compute platform",
    "Create a time-boxed evaluation of Google Cloud for the legacy platform. Deliverables: cost model, security review, and a migration risk register. Owner: Priya Nair. Target: end of Q1.",
    [
      { subject: "Elena Rodriguez", relation: R.CREATED_TICKET, object: "GCP" },
      { subject: "GCP", relation: R.MENTIONED, object: "Migration risk" },
    ],
    "https://jira.infotact.internal/browse/ENG-1421",
  ),
  source(
    "slack-2023-02-02-014",
    "slack",
    "2023-02-02T14:41:00Z",
    "Marcus Chen",
    "#eng-architecture",
    "Counterpoint: EKS has been boringly stable for eighteen months. Every cloud hop costs us a quarter of velocity. If we do this, I want a rollback path that does not require a all-hands weekend.",
    [
      { subject: "Marcus Chen", relation: R.ARGUED_AGAINST, object: "GCP" },
      { subject: "Marcus Chen", relation: R.RAISED_CONCERN, object: "Migration risk" },
      { subject: "EKS", relation: R.MENTIONED, object: "Migration risk" },
    ],
  ),
  source(
    "github-PR-482",
    "github",
    "2023-02-09T16:12:00Z",
    "Priya Nair",
    "#482 · Bootstrap GCP organization and VPC",
    "Initial Terraform module for GCP org, shared VPC, and service accounts. Sandbox only — no production data. Includes a cost export to BigQuery so we can compare against the AWS CUR dashboard.",
    [
      { subject: "Priya Nair", relation: R.COMMITTED_CODE, object: "Terraform" },
      { subject: "Priya Nair", relation: R.COMMITTED_CODE, object: "GCP" },
      { subject: "GCP", relation: R.MENTIONED, object: "Cloud cost" },
    ],
    "https://github.com/infotact/platform/pull/482",
  ),
  source(
    "slack-2023-02-14-007",
    "slack",
    "2023-02-14T10:03:00Z",
    "Tom Becker",
    "#data-eng",
    "Nobody is modelling the data side. Redshift to BigQuery is not a weekend project — we have 42 TB and a lot of stored procedures. Egress out of S3 alone is going to hurt. Can we please put a number on data gravity before we fall in love with the compute savings?",
    [
      { subject: "Tom Becker", relation: R.RAISED_CONCERN, object: "Data gravity" },
      { subject: "Tom Becker", relation: R.ARGUED_AGAINST, object: "GCP" },
      { subject: "Redshift", relation: R.MENTIONED, object: "Data gravity" },
      { subject: "S3", relation: R.MENTIONED, object: "Data gravity" },
    ],
  ),
  source(
    "slack-2023-02-21-019",
    "slack",
    "2023-02-21T13:30:00Z",
    "Sarah Kim",
    "#security",
    "The GCP IAM model is fundamentally different from AWS IAM. Before anything production-shaped moves, I need a threat model, VPC-SC boundaries, and workload identity instead of long-lived keys. Treat this as a hard gate, not a nice-to-have.",
    [
      { subject: "Sarah Kim", relation: R.RAISED_CONCERN, object: "Security compliance" },
      { subject: "Sarah Kim", relation: R.BLOCKED_BY, object: "GCP" },
      { subject: "VPC-SC", relation: R.MENTIONED, object: "Security compliance" },
      { subject: "Workload Identity", relation: R.MENTIONED, object: "Security compliance" },
    ],
  ),
  source(
    "github-PR-517",
    "github",
    "2023-03-03T09:55:00Z",
    "David Okafor",
    "#517 · BigQuery ingestion prototype",
    "Prototype ingestion of the analytics events into BigQuery using a dual-write from Kafka. Keeps Redshift as source of truth while we validate query parity and latency. Includes a parity test suite.",
    [
      { subject: "David Okafor", relation: R.COMMITTED_CODE, object: "BigQuery" },
      { subject: "David Okafor", relation: R.COMMITTED_CODE, object: "Kafka" },
      { subject: "BigQuery", relation: R.MENTIONED, object: "Redshift" },
    ],
    "https://github.com/infotact/platform/pull/517",
  ),
  source(
    "slack-2023-03-10-004",
    "slack",
    "2023-03-10T15:18:00Z",
    "Elena Rodriguez",
    "#eng-all",
    "Decision: approve a 90-day GCP pilot. No production cutover until Sarah signs off on security and we have a credible rollback plan. Priya owns the pilot, Marcus owns the reliability gate, Tom owns the data migration plan. This is an experiment, not a commitment.",
    [
      { subject: "Elena Rodriguez", relation: R.DECIDED, object: "GCP" },
      { subject: "Elena Rodriguez", relation: R.DECIDED, object: "Migration risk" },
      { subject: "Priya Nair", relation: R.SUPPORTED, object: "GCP" },
    ],
  ),
  source(
    "jira-ENG-1508",
    "jira",
    "2023-03-28T08:40:00Z",
    "Sarah Kim",
    "ENG-1508 · GCP pilot security review",
    "Security gate for the GCP pilot: IAM redesign, VPC-SC perimeter, workload identity, audit logging, and an egress policy. Blocks any production cutover.",
    [
      { subject: "Sarah Kim", relation: R.CREATED_TICKET, object: "Security compliance" },
      { subject: "Security compliance", relation: R.BLOCKED_BY, object: "GCP" },
    ],
    "https://jira.infotact.internal/browse/ENG-1508",
  ),
  source(
    "github-PR-544",
    "github",
    "2023-04-05T12:22:00Z",
    "Priya Nair",
    "#544 · Move CI runners to Cloud Run",
    "Pilot workload: CI runners now execute on Cloud Run. Build times are down 18% and we are paying only for actual usage. This is the first production-adjacent workload off EKS.",
    [
      { subject: "Priya Nair", relation: R.COMMITTED_CODE, object: "Cloud Run" },
      { subject: "Cloud Run", relation: R.MENTIONED, object: "Cloud cost" },
    ],
    "https://github.com/infotact/platform/pull/544",
  ),
  source(
    "slack-2023-04-19-011",
    "slack",
    "2023-04-19T17:02:00Z",
    "Marcus Chen",
    "#eng-architecture",
    "Pilot readout: p95 latency is down 22% on the new stack, which I did not expect. But Pub/Sub ordering is not equivalent to Kafka for our event stream, and that is a real correctness issue if we move the order service.",
    [
      { subject: "Marcus Chen", relation: R.RAISED_CONCERN, object: "Query latency" },
      { subject: "Marcus Chen", relation: R.RAISED_CONCERN, object: "Pub/Sub" },
      { subject: "Pub/Sub", relation: R.MENTIONED, object: "Kafka" },
    ],
  ),
  source(
    "jira-ENG-1567",
    "jira",
    "2023-05-04T10:15:00Z",
    "Tom Becker",
    "ENG-1567 · Data migration plan: Redshift to BigQuery",
    "Phase the data migration: dual-write, backfill 42 TB, parity validation, then cut reads over. Rough estimate: $48k one-time egress. On-demand BigQuery queries are cheaper than Redshift at our query volume, but we need workload quotas.",
    [
      { subject: "Tom Becker", relation: R.CREATED_TICKET, object: "BigQuery" },
      { subject: "Tom Becker", relation: R.RAISED_CONCERN, object: "Data gravity" },
      { subject: "BigQuery", relation: R.MENTIONED, object: "Cloud cost" },
    ],
    "https://jira.infotact.internal/browse/ENG-1567",
  ),
  source(
    "slack-2023-05-22-006",
    "slack",
    "2023-05-22T11:47:00Z",
    "Tom Becker",
    "#data-eng",
    "Updated the model: one-time egress is $48k, recurring warehouse spend drops about 31%. Break-even is month seven. So the compute story is real — the hard part is genuinely the data, not the bill.",
    [
      { subject: "Tom Becker", relation: R.SUPPORTED, object: "GCP" },
      { subject: "BigQuery", relation: R.MENTIONED, object: "Cloud cost" },
      { subject: "Data gravity", relation: R.MENTIONED, object: "Migration risk" },
    ],
  ),
  source(
    "github-PR-601",
    "github",
    "2023-06-07T14:09:00Z",
    "David Okafor",
    "#601 · Kafka to Pub/Sub dual-write adapter",
    "Dual-write adapter so both brokers receive the same events during the trial. Includes a replay tool and a divergence detector. Keeps rollback possible without data loss.",
    [
      { subject: "David Okafor", relation: R.COMMITTED_CODE, object: "Pub/Sub" },
      { subject: "David Okafor", relation: R.COMMITTED_CODE, object: "Kafka" },
      { subject: "Pub/Sub", relation: R.MENTIONED, object: "Migration risk" },
    ],
    "https://github.com/infotact/platform/pull/601",
  ),
  source(
    "slack-2023-06-21-009",
    "slack",
    "2023-06-21T09:58:00Z",
    "Sarah Kim",
    "#security",
    "Security review is approved with conditions: VPC-SC around the data plane, workload identity everywhere, and no service account keys in CI. I am unblocking the pilot but I want the controls in the cutover runbook, not in a follow-up ticket.",
    [
      { subject: "Sarah Kim", relation: R.DECIDED, object: "Security compliance" },
      { subject: "Security compliance", relation: R.MENTIONED, object: "GCP" },
      { subject: "VPC-SC", relation: R.MENTIONED, object: "Security compliance" },
    ],
  ),
  source(
    "jira-ENG-1620",
    "jira",
    "2023-07-12T08:30:00Z",
    "Elena Rodriguez",
    "ENG-1620 · Phase 1 cutover: read-only workloads",
    "Move read-only analytics workloads to BigQuery behind a feature flag. Success criteria: query parity above 99.9%, p95 within 10% of Redshift, rollback tested in staging.",
    [
      { subject: "Elena Rodriguez", relation: R.DECIDED, object: "BigQuery" },
      { subject: "BigQuery", relation: R.MENTIONED, object: "Migration risk" },
    ],
    "https://jira.infotact.internal/browse/ENG-1620",
  ),
  source(
    "slack-2023-08-03-017",
    "slack",
    "2023-08-03T16:20:00Z",
    "Marcus Chen",
    "#eng-architecture",
    "Blue/green cutover plan is ready. Traffic shifts 5% -> 25% -> 100% over two weeks, with dual-write running the whole time. If error budget burns faster than 2x, we flip back to EKS without touching data.",
    [
      { subject: "Marcus Chen", relation: R.SUPPORTED, object: "GCP" },
      { subject: "Marcus Chen", relation: R.MENTIONED, object: "Migration risk" },
      { subject: "EKS", relation: R.MENTIONED, object: "Migration risk" },
    ],
  ),
  source(
    "github-PR-670",
    "github",
    "2023-08-29T13:44:00Z",
    "Marcus Chen",
    "#670 · Cutover runbook and rollback scripts",
    "Runbook covers the three traffic stages, dashboards, alert thresholds, and the automated rollback. Tested twice in staging with a forced failure injection.",
    [
      { subject: "Marcus Chen", relation: R.COMMITTED_CODE, object: "Terraform" },
      { subject: "Migration risk", relation: R.MENTIONED, object: "GCP" },
    ],
    "https://github.com/infotact/platform/pull/670",
  ),
  source(
    "slack-2023-09-14-003",
    "slack",
    "2023-09-14T10:12:00Z",
    "Elena Rodriguez",
    "#eng-all",
    "Green light for the full cutover on October 1. The pilot met parity and latency targets, security controls are in the runbook, and Marcus has a tested rollback. Priya leads the cutover; Tom owns the data backfill window.",
    [
      { subject: "Elena Rodriguez", relation: R.DECIDED, object: "GCP" },
      { subject: "Elena Rodriguez", relation: R.MENTIONED, object: "Migration risk" },
      { subject: "Priya Nair", relation: R.SUPPORTED, object: "GCP" },
    ],
  ),
  source(
    "github-PR-712",
    "github",
    "2023-10-01T18:31:00Z",
    "Priya Nair",
    "#712 · Production traffic switched to GCP",
    "Final traffic stage complete. 100% of serving traffic now runs on GCP with Cloud Run and GCS; Redshift remains read-only until the backfill completes. Dual-write retained for 30 days.",
    [
      { subject: "Priya Nair", relation: R.COMMITTED_CODE, object: "GCP" },
      { subject: "Legacy Platform", relation: R.MIGRATED_TO, object: "GCP" },
      { subject: "Cloud Run", relation: R.MENTIONED, object: "GCP" },
    ],
    "https://github.com/infotact/platform/pull/712",
  ),
  source(
    "slack-2023-10-18-008",
    "slack",
    "2023-10-18T12:05:00Z",
    "Priya Nair",
    "#eng-all",
    "First full month on GCP: infrastructure spend is down 19% versus the AWS baseline, p95 improved another 8%, and no Sev-1s. The migration is tracking against the business case.",
    [
      { subject: "Priya Nair", relation: R.MENTIONED, object: "Cloud cost" },
      { subject: "GCP", relation: R.MENTIONED, object: "Cloud cost" },
      { subject: "GCP", relation: R.MENTIONED, object: "Query latency" },
    ],
  ),
  source(
    "jira-ENG-1705",
    "jira",
    "2023-11-08T09:17:00Z",
    "Elena Rodriguez",
    "ENG-1705 · Decommission AWS EKS cluster",
    "Decommission the legacy EKS cluster after a 30-day soak period. Keep S3 archives for compliance until the retention review in Q1.",
    [
      { subject: "Elena Rodriguez", relation: R.DECIDED, object: "EKS" },
      { subject: "EKS", relation: R.MENTIONED, object: "GCP" },
    ],
    "https://jira.infotact.internal/browse/ENG-1705",
  ),
  source(
    "slack-2023-12-06-005",
    "slack",
    "2023-12-06T15:39:00Z",
    "Tom Becker",
    "#data-eng",
    "One open item: BigQuery on-demand queries are easy to forget about and spend spiked in November. Adding per-team quotas and a budget alert — the cost win only holds if we keep governing it.",
    [
      { subject: "Tom Becker", relation: R.RAISED_CONCERN, object: "Cloud cost" },
      { subject: "BigQuery", relation: R.MENTIONED, object: "Cloud cost" },
    ],
  ),
  source(
    "slack-2024-01-17-002",
    "slack",
    "2024-01-17T11:22:00Z",
    "Marcus Chen",
    "#eng-retro",
    "Retrospective: the hard part was data gravity, not compute. If we did it again, we would start with the $48k egress model and the security gate in week one, and skip two months of debate about compute savings.",
    [
      { subject: "Marcus Chen", relation: R.MENTIONED, object: "Data gravity" },
      { subject: "Marcus Chen", relation: R.MENTIONED, object: "Migration risk" },
      { subject: "GCP", relation: R.MENTIONED, object: "Security compliance" },
    ],
  ),
  source(
    "jira-ENG-1810",
    "jira",
    "2024-02-02T10:00:00Z",
    "Sarah Kim",
    "ENG-1810 · Cloud security posture review",
    "Confirm VPC-SC and workload identity controls remain enforced after the decommission. Close out the conditional approval from ENG-1508.",
    [
      { subject: "Sarah Kim", relation: R.CREATED_TICKET, object: "Security compliance" },
      { subject: "VPC-SC", relation: R.MENTIONED, object: "Security compliance" },
    ],
    "https://jira.infotact.internal/browse/ENG-1810",
  ),
];

export const SAMPLE_QUESTIONS = [
  "Why did we switch from AWS to GCP in 2023, and what were the main engineering concerns?",
  "Who drove the GCP migration forward and who pushed back?",
  "What were the biggest data migration risks and how were they handled?",
  "How did security concerns shape the cloud decision?",
  "What happened after the cutover in October 2023?",
  "How did we handle cloud cost overruns after the migration?",
];
