"""Neo4j persistence for the temporal knowledge graph."""

from datetime import datetime, timezone
from typing import Iterable

from neo4j import GraphDatabase

from chronograph.config import Settings, get_settings
from chronograph.graph.cypher import (
    EVIDENCE_BY_IDS,
    GRAPH_STATS,
    MERGE_EVIDENCE,
    NODE_LABELS,
    VALID_ENTITY_TYPES,
    node_merge_query,
    relationship_merge_query,
    subgraph_query,
)
from chronograph.models import (
    EntityType,
    ExtractedTriple,
    GraphEdgeModel,
    GraphNodeModel,
    RawDocument,
    RelationType,
    Subgraph,
)
from chronograph.utils.time import parse_iso, to_iso


class Neo4jStore:
    """MERGEs documents/triples into Neo4j and retrieves temporal subgraphs."""

    def __init__(self, settings: Settings | None = None) -> None:
        self.settings = settings or get_settings()
        self.database = self.settings.neo4j_database
        self.hops = self.settings.max_graph_hops
        self.driver = GraphDatabase.driver(
            self.settings.neo4j_uri,
            auth=(self.settings.neo4j_user, self.settings.neo4j_password),
        )

    def close(self) -> None:
        self.driver.close()

    def __enter__(self) -> "Neo4jStore":
        return self

    def __exit__(self, *args: object) -> None:
        self.close()

    def verify_connectivity(self) -> bool:
        self.driver.verify_connectivity()
        return True

    def ensure_constraints(self) -> None:
        statements = [
            "CREATE CONSTRAINT evidence_id IF NOT EXISTS "
            "FOR (e:Evidence) REQUIRE e.id IS UNIQUE"
        ]
        for label in NODE_LABELS.values():
            statements.append(
                f"CREATE CONSTRAINT {label.lower()}_name IF NOT EXISTS "
                f"FOR (n:{label}) REQUIRE n.name IS UNIQUE"
            )
        for statement in statements:
            self.driver.execute_query(statement, database_=self.database)

    def upsert_documents(self, documents: Iterable[RawDocument]) -> int:
        count = 0
        for document in documents:
            self.driver.execute_query(
                MERGE_EVIDENCE,
                id=document.id,
                source=document.source,
                timestamp=to_iso(document.timestamp),
                author=document.author,
                title=document.title,
                text=document.text,
                url=document.url,
                database_=self.database,
            )
            count += 1
        return count

    def upsert_triples(self, triples: Iterable[ExtractedTriple]) -> int:
        count = 0
        for triple in triples:
            self.driver.execute_query(
                node_merge_query(triple.subject_type),
                name=triple.subject,
                timestamp=to_iso(triple.timestamp),
                description=None,
                database_=self.database,
            )
            self.driver.execute_query(
                node_merge_query(triple.object_type),
                name=triple.object,
                timestamp=to_iso(triple.timestamp),
                description=None,
                database_=self.database,
            )
            self.driver.execute_query(
                relationship_merge_query(triple.relation),
                subject=triple.subject,
                object=triple.object,
                evidence_id=triple.evidence_id,
                timestamp=to_iso(triple.timestamp),
                context=triple.context,
                confidence=triple.confidence,
                database_=self.database,
            )
            count += 1
        return count

    def fetch_subgraph(
        self,
        seeds: list[str],
        time_from: datetime,
        time_to: datetime,
        limit: int = 300,
    ) -> Subgraph:
        records, _, _ = self.driver.execute_query(
            subgraph_query(hops=self.hops, limit=limit),
            seeds=seeds,
            time_from=to_iso(time_from),
            time_to=to_iso(time_to),
            database_=self.database,
            routing_="r",  # type: ignore[arg-type]
        )

        nodes: dict[str, GraphNodeModel] = {}
        edges: dict[str, GraphEdgeModel] = {}
        evidence_ids: set[str] = set()

        for record in records.records:
            for raw_node in record["path_nodes"]:
                name = raw_node["name"]
                props = raw_node["props"]
                labels = [l for l in raw_node["labels"] if l in VALID_ENTITY_TYPES]
                entity_type: EntityType = labels[0] if labels else "Concept"  # type: ignore[assignment]
                nodes[name] = GraphNodeModel(
                    id=name,
                    name=name,
                    type=entity_type,
                    description=props.get("description"),
                    first_seen=parse_iso(props["first_seen"]),
                    last_seen=parse_iso(props["last_seen"]),
                    occurrences=int(props.get("occurrences", 1)),
                )
            for raw_edge in record["path_rels"]:
                props = raw_edge["props"]
                source = props.get("source", "")
                target = props.get("target", "")
                relation: RelationType = raw_edge["relation"]  # type: ignore[assignment]
                edge_id = f"{source}|{relation}|{target}"
                evidence_ids.update(props.get("evidence_ids", []))
                edges[edge_id] = GraphEdgeModel(
                    id=edge_id,
                    source=source,
                    target=target,
                    relation=relation,
                    timestamp=parse_iso(props["timestamp"]),
                    context=props.get("context", ""),
                    evidence_ids=props.get("evidence_ids", []),
                    weight=int(props.get("weight", 1)),
                )

        for edge in edges.values():
            if edge.source in nodes:
                nodes[edge.source].degree += edge.weight
            if edge.target in nodes:
                nodes[edge.target].degree += edge.weight

        evidence = self.fetch_documents(sorted(evidence_ids))
        ordered_edges = sorted(edges.values(), key=lambda e: e.timestamp)
        return Subgraph(
            nodes=sorted(nodes.values(), key=lambda n: n.name),
            edges=ordered_edges,
            evidence=evidence,
            relation_types=sorted({e.relation for e in ordered_edges}),  # type: ignore[arg-type]
            time_from=time_from,
            time_to=time_to,
            seed_nodes=seeds,
            score=min(1.0, len(ordered_edges) / 60 + len(evidence) / 40),
        )

    def fetch_documents(self, ids: list[str]) -> list[RawDocument]:
        if not ids:
            return []
        records, _, _ = self.driver.execute_query(
            EVIDENCE_BY_IDS,
            ids=ids,
            database_=self.database,
            routing_="r",  # type: ignore[arg-type]
        )
        documents: list[RawDocument] = []
        for record in records.records:
            document = record["document"]
            documents.append(
                RawDocument(
                    id=document["id"],
                    source=document["source"],
                    timestamp=parse_iso(document["timestamp"]),
                    author=document["author"],
                    title=document["title"],
                    text=document["text"],
                    url=document.get("url"),
                )
            )
        return sorted(documents, key=lambda d: d.timestamp)

    def fetch_entity_names(self) -> list[str]:
        records, _, _ = self.driver.execute_query(
            "MATCH (n) WHERE NOT n:Evidence RETURN DISTINCT n.name AS name "
            "ORDER BY name",
            database_=self.database,
            routing_="r",  # type: ignore[arg-type]
        )
        return [r["name"] for r in records.records]

    def top_entities(self, limit: int = 8) -> list[str]:
        records, _, _ = self.driver.execute_query(
            "MATCH (n)-[r]-() WHERE NOT n:Evidence "
            "RETURN n.name AS name, count(r) AS degree "
            "ORDER BY degree DESC LIMIT $limit",
            limit=limit,
            database_=self.database,
            routing_="r",  # type: ignore[arg-type]
        )
        return [r["name"] for r in records.records]

    def stats(self) -> dict[str, int]:
        records, _, _ = self.driver.execute_query(
            GRAPH_STATS, database_=self.database, routing_="r"  # type: ignore[arg-type]
        )
        return {r["label"]: r["count"] for r in records.records}
