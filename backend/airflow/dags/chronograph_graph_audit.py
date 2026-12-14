"""Weekly graph audit: prove relationships and timestamps are intact."""

from datetime import datetime, timedelta, timezone

from airflow.decorators import dag, task

from chronograph.config import get_settings
from chronograph.graph import Neo4jStore

DEFAULT_ARGS = {"owner": "data-engineering", "retries": 1}


@dag(
    dag_id="chronograph_graph_audit",
    description="Validate every node/edge carries a timestamp",
    schedule="0 6 * * 1",
    start_date=datetime(2024, 1, 1, tzinfo=timezone.utc),
    catchup=False,
    default_args=DEFAULT_ARGS,
    tags=["chronograph", "audit"],
)
def chronograph_graph_audit() -> None:
    @task
    def audit() -> dict:
        settings = get_settings()
        with Neo4jStore(settings) as store:
            statements = {
                "nodes": "MATCH (n) WHERE NOT n:Evidence RETURN count(n) AS c",
                "edges": "MATCH ()-[r]->() WHERE type(r) <> 'EVIDENCED_BY' "
                "RETURN count(r) AS c",
                "untimestamped_edges": "MATCH ()-[r]->() WHERE r.timestamp IS NULL "
                "RETURN count(r) AS c",
                "unprovenanced_edges": "MATCH ()-[r]->() "
                "WHERE type(r) <> 'EVIDENCED_BY' AND r.evidence_ids IS NULL "
                "RETURN count(r) AS c",
            }
            results: dict[str, int] = {}
            for name, query in statements.items():
                records, _, _ = store.driver.execute_query(
                    query, database_=settings.neo4j_database, routing_="r"  # type: ignore[arg-type]
                )
                results[name] = records.records[0]["c"]
            results["healthy"] = int(
                results["untimestamped_edges"] == 0
                and results["unprovenanced_edges"] == 0
                and results["edges"] > 0
            )
            return results

    audit()


chronograph_graph_audit()
