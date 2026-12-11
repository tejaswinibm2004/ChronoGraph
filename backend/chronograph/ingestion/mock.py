"""Deterministic mock corpus for demos, tests and CI (no API keys needed)."""

from datetime import datetime, timezone

from chronograph.ingestion.base import Ingestor
from chronograph.models import RawDocument


def _ts(value: str) -> datetime:
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


# Mirrors the corpus in frontend/src/lib/chronograph/mock-data.ts.
_MOCK_ROWS: list[tuple[str, str, str, str, str, str]] = [
    ("slack-2023-01-12-001", "2023-01-12T09:24:00Z", "Priya Nair", "#eng-architecture",
     "Our AWS bill grew 34% in Q4 while traffic was flat. EKS, Redshift and S3 egress are the big three. We should evaluate GCP before the next budget cycle.", ""),
    ("jira-ENG-1421", "2023-01-18T11:05:00Z", "Elena Rodriguez", "ENG-1421 · Evaluate GCP",
     "Time-boxed evaluation of Google Cloud: cost model, security review, migration risk register. Owner: Priya Nair.", "https://jira.infotact.internal/browse/ENG-1421"),
    ("slack-2023-02-02-014", "2023-02-02T14:41:00Z", "Marcus Chen", "#eng-architecture",
     "Counterpoint: EKS has been stable for eighteen months. Every cloud hop costs a quarter of velocity. I want a rollback path that does not require an all-hands weekend.", ""),
    ("github-PR-482", "2023-02-09T16:12:00Z", "Priya Nair", "#482 · Bootstrap GCP org and VPC",
     "Initial Terraform module for GCP org, shared VPC and service accounts. Sandbox only. Cost export to BigQuery.", "https://github.com/infotact/platform/pull/482"),
    ("slack-2023-02-14-007", "2023-02-14T10:03:00Z", "Tom Becker", "#data-eng",
     "Redshift to BigQuery is not a weekend project: 42 TB and many stored procedures. Egress out of S3 will hurt. Put a number on data gravity before we fall in love with compute savings.", ""),
    ("slack-2023-02-21-019", "2023-02-21T13:30:00Z", "Sarah Kim", "#security",
     "GCP IAM is fundamentally different. Before production data moves I need a threat model, VPC-SC boundaries and workload identity. Treat this as a hard gate.", ""),
    ("jira-ENG-1508", "2023-03-28T08:40:00Z", "Sarah Kim", "ENG-1508 · GCP pilot security review",
     "Security gate: IAM redesign, VPC-SC perimeter, workload identity, audit logging, egress policy. Blocks production cutover.", "https://jira.infotact.internal/browse/ENG-1508"),
    ("slack-2023-03-10-004", "2023-03-10T15:18:00Z", "Elena Rodriguez", "#eng-all",
     "Decision: approve a 90-day GCP pilot. No production cutover until security signs off and we have a credible rollback plan. Priya owns the pilot, Marcus the reliability gate, Tom the data plan.", ""),
    ("github-PR-544", "2023-04-05T12:22:00Z", "Priya Nair", "#544 · Move CI runners to Cloud Run",
     "CI runners now execute on Cloud Run. Build times down 18%, paying only for actual usage. First production-adjacent workload off EKS.", "https://github.com/infotact/platform/pull/544"),
    ("slack-2023-04-19-011", "2023-04-19T17:02:00Z", "Marcus Chen", "#eng-architecture",
     "Pilot readout: p95 latency down 22%. But Pub/Sub ordering is not equivalent to Kafka, a real correctness issue for the order service.", ""),
    ("jira-ENG-1567", "2023-05-04T10:15:00Z", "Tom Becker", "ENG-1567 · Redshift to BigQuery",
     "Phase the data migration: dual-write, backfill 42 TB, parity validation, cut reads over. One-time egress ~$48k. BigQuery cheaper at our query volume but needs quotas.", "https://jira.infotact.internal/browse/ENG-1567"),
    ("slack-2023-05-22-006", "2023-05-22T11:47:00Z", "Tom Becker", "#data-eng",
     "Break-even is month seven. The compute story is real; the hard part is genuinely the data, not the bill.", ""),
    ("github-PR-601", "2023-06-07T14:09:00Z", "David Okafor", "#601 · Kafka to Pub/Sub dual-write",
     "Dual-write adapter so both brokers receive the same events. Replay tool and divergence detector keep rollback possible without data loss.", "https://github.com/infotact/platform/pull/601"),
    ("slack-2023-06-21-009", "2023-06-21T09:58:00Z", "Sarah Kim", "#security",
     "Security review approved with conditions: VPC-SC, workload identity, no service account keys in CI. Controls go in the cutover runbook.", ""),
    ("slack-2023-08-03-017", "2023-08-03T16:20:00Z", "Marcus Chen", "#eng-architecture",
     "Blue/green cutover: 5% to 25% to 100% over two weeks, dual-write throughout. If error budget burns 2x, flip back to EKS without touching data.", ""),
    ("slack-2023-09-14-003", "2023-09-14T10:12:00Z", "Elena Rodriguez", "#eng-all",
     "Green light for full cutover on October 1. Pilot met parity and latency targets, security controls are in the runbook, rollback tested.", ""),
    ("github-PR-712", "2023-10-01T18:31:00Z", "Priya Nair", "#712 · Production traffic switched to GCP",
     "100% of serving traffic now runs on GCP with Cloud Run and GCS. Redshift read-only until backfill completes. Dual-write retained 30 days.", "https://github.com/infotact/platform/pull/712"),
    ("slack-2023-10-18-008", "2023-10-18T12:05:00Z", "Priya Nair", "#eng-all",
     "First full month on GCP: infrastructure spend down 19%, p95 improved 8%, no Sev-1s.", ""),
    ("slack-2024-01-17-002", "2024-01-17T11:22:00Z", "Marcus Chen", "#eng-retro",
     "Retrospective: the hard part was data gravity, not compute. Start with the egress model and security gate in week one.", ""),
]


class MockIngestor(Ingestor):
    source = "slack"

    def fetch(
        self,
        since: datetime | None = None,
        until: datetime | None = None,
    ) -> list[RawDocument]:
        documents: list[RawDocument] = []
        for doc_id, timestamp, author, title, text, url in _MOCK_ROWS:
            when = _ts(timestamp)
            if since and when < since:
                continue
            if until and when > until:
                continue
            source = "github" if doc_id.startswith("github") else (
                "jira" if doc_id.startswith("jira") else "slack"
            )
            documents.append(
                RawDocument(
                    id=doc_id,
                    source=source,
                    timestamp=when,
                    author=author,
                    title=title,
                    text=text,
                    url=url or None,
                )
            )
        return sorted(documents, key=lambda d: d.timestamp)
