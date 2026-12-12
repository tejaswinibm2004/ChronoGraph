"""Parameterised Cypher templates used by the temporal RAG engine.

Relation/entity labels are validated against allow-lists before interpolation;
all user-derived values stay as query parameters.
"""

from chronograph.models import EntityType, RelationType

NODE_LABELS: dict[str, str] = {
    "Person": "Person",
    "Technology": "Technology",
    "Concept": "Concept",
    "System": "System",
    "Organization": "Organization",
}

VALID_NODE_LABELS = set(NODE_LABELS.values())
VALID_RELATIONS = set(RelationType.__args__)  # type: ignore[attr-defined]
VALID_ENTITY_TYPES = set(EntityType.__args__)  # type: ignore[attr-defined]

MERGE_EVIDENCE = """
MERGE (e:Evidence {id: $id})
SET e.source = $source,
    e.timestamp = $timestamp,
    e.author = $author,
    e.title = $title,
    e.text = $text,
    e.url = $url
RETURN e.id AS id
"""

MERGE_NODE = """
MERGE (n:{label} {{name: $name}})
ON CREATE SET n.created_at = $timestamp,
              n.description = $description,
              n.first_seen = $timestamp,
              n.last_seen = $timestamp,
              n.occurrences = 1
ON MATCH SET n.last_seen = CASE WHEN $timestamp > n.last_seen
                                THEN $timestamp ELSE n.last_seen END,
             n.first_seen = CASE WHEN $timestamp < n.first_seen
                                 THEN $timestamp ELSE n.first_seen END,
             n.occurrences = coalesce(n.occurrences, 1) + 1,
             n.description = coalesce(n.description, $description)
RETURN n.name AS name
"""

MERGE_RELATIONSHIP = """
MATCH (s {{name: $subject}}), (o {{name: $object}})
MERGE (s)-[r:{relation} {{evidence_id: $evidence_id}}]->(o)
ON CREATE SET r.timestamp = $timestamp,
              r.context = $context,
              r.weight = 1,
              r.evidence_ids = [$evidence_id],
              r.confidence = $confidence,
              r.source = $subject,
              r.target = $object
ON MATCH SET r.evidence_ids = CASE WHEN $evidence_id IN coalesce(r.evidence_ids, [])
                                   THEN r.evidence_ids
                                   ELSE coalesce(r.evidence_ids, []) + $evidence_id END,
             r.weight = coalesce(r.weight, 1) + 1
WITH r
MATCH (e:Evidence {{id: $evidence_id}})
MERGE (r)-[:EVIDENCED_BY]->(e)
RETURN r.timestamp AS timestamp
"""


def node_merge_query(entity_type: str) -> str:
    label = NODE_LABELS.get(entity_type)
    if label is None or label not in VALID_NODE_LABELS:
        raise ValueError(f"Unsupported entity type: {entity_type}")
    return MERGE_NODE.format(label=label)


def relationship_merge_query(relation: str) -> str:
    if relation not in VALID_RELATIONS:
        raise ValueError(f"Unsupported relation: {relation}")
    return MERGE_RELATIONSHIP.format(relation=relation)


def subgraph_query(hops: int = 2, limit: int = 300) -> str:
    """Return the time-filtered subgraph around a set of seed entities."""
    if not isinstance(hops, int) or not 1 <= hops <= 3:
        raise ValueError("hops must be an integer between 1 and 3")
    return f"""
MATCH p = (a)-[r*1..{hops}]-(b)
WHERE any(node IN nodes(p) WHERE node.name IN $seeds)
  AND all(rel IN relationships(p)
          WHERE rel.timestamp >= $time_from AND rel.timestamp <= $time_to)
RETURN DISTINCT
  [n IN nodes(p) | {{name: n.name, labels: labels(n), props: properties(n)}}] AS path_nodes,
  [rel IN relationships(p) | {{props: properties(rel), relation: type(rel)}}] AS path_rels
LIMIT {int(limit)}
"""


EVIDENCE_BY_IDS = """
MATCH (e:Evidence)
WHERE e.id IN $ids
RETURN properties(e) AS document
ORDER BY e.timestamp ASC
"""

GRAPH_STATS = """
MATCH (n)
RETURN labels(n)[0] AS label, count(n) AS count
ORDER BY count DESC
"""
