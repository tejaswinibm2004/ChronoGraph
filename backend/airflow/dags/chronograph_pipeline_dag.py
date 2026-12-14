"""Daily ingestion + extraction + graph construction pipeline.

Set PYTHONPATH=/opt/chronograph/backend so Airflow workers can import the
`chronograph` package (see README). With no connector credentials configured,
the DAG falls back to the deterministic mock corpus.
"""

from datetime import datetime, timedelta, timezone

from airflow.decorators import dag, task

from chronograph.config import get_settings
from chronograph.extraction import RuleBasedExtractor, TripleExtractor
from chronograph.graph import Neo4jStore
from chronograph.ingestion import MockIngestor
from chronograph.ingestion.github import GitHubIngestor
from chronograph.ingestion.jira import JiraIngestor
from chronograph.ingestion.slack import SlackIngestor
from chronograph.models import RawDocument

DEFAULT_ARGS = {
    "owner": "data-engineering",
    "retries": 2,
    "retry_delay": timedelta(minutes=5),
}


def _fetch(ingestor_factory, since: datetime) -> list[dict]:
    try:
        ingestor = ingestor_factory()
    except ValueError:
        ingestor = MockIngestor()
    return [d.model_dump(mode="json") for d in ingestor.fetch(since=since)]


@dag(
    dag_id="chronograph_ingestion",
    description="Slack/Git/Jira -> timestamps -> LLM triples -> Neo4j",
    schedule="@daily",
    start_date=datetime(2024, 1, 1, tzinfo=timezone.utc),
    catchup=False,
    max_active_runs=1,
    default_args=DEFAULT_ARGS,
    tags=["chronograph", "graphrag", "forensics"],
)
def chronograph_ingestion() -> None:
    @task
    def lookback() -> str:
        settings = get_settings()
        since = datetime.now(timezone.utc) - timedelta(days=30)
        return since.isoformat()

    @task
    def ingest_slack(since_iso: str) -> list[dict]:
        settings = get_settings()
        since = datetime.fromisoformat(since_iso)
        return _fetch(lambda: SlackIngestor(settings), since)

    @task
    def ingest_github(since_iso: str) -> list[dict]:
        settings = get_settings()
        since = datetime.fromisoformat(since_iso)
        return _fetch(lambda: GitHubIngestor(settings), since)

    @task
    def ingest_jira(since_iso: str) -> list[dict]:
        settings = get_settings()
        since = datetime.fromisoformat(since_iso)
        return _fetch(lambda: JiraIngestor(settings), since)

    @task
    def merge_documents(*batches: list[dict]) -> list[dict]:
        merged: dict[str, dict] = {}
        for batch in batches:
            for document in batch:
                merged[document["id"]] = document
        return [merged[key] for key in sorted(merged)]

    @task
    def extract_triples(documents: list[dict]) -> list[dict]:
        settings = get_settings()
        docs = [RawDocument.model_validate(d) for d in documents]
        try:
            triples = TripleExtractor(settings).extract_many(docs)
        except Exception:  # noqa: BLE001 - degrade to auditable rules
            triples = RuleBasedExtractor(settings).extract_many(docs)
        return [t.model_dump(mode="json") for t in triples]

    @task
    def write_graph(documents: list[dict], triples: list[dict]) -> dict:
        from chronograph.models import ExtractedTriple

        settings = get_settings()
        with Neo4jStore(settings) as store:
            store.ensure_constraints()
            store.upsert_documents([RawDocument.model_validate(d) for d in documents])
            count = store.upsert_triples(
                [ExtractedTriple.model_validate(t) for t in triples]
            )
            return {"triples_written": count, "stats": store.stats()}

    since = lookback()
    documents = merge_documents(
        ingest_slack(since), ingest_github(since), ingest_jira(since)
    )
    triples = extract_triples(documents)
    write_graph(documents, triples)


chronograph_ingestion()
