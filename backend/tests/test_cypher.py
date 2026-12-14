import pytest

from chronograph.graph.cypher import (
    node_merge_query,
    relationship_merge_query,
    subgraph_query,
)


def test_subgraph_query_contains_temporal_filter() -> None:
    query = subgraph_query(hops=2)
    assert "r*1..2" in query
    assert "$seeds" in query
    assert "rel.timestamp >= $time_from" in query


@pytest.mark.parametrize("hops", [0, 5, -1])
def test_invalid_hops_are_rejected(hops: int) -> None:
    with pytest.raises(ValueError):
        subgraph_query(hops=hops)


def test_node_label_is_validated() -> None:
    assert "MERGE (n:Person" in node_merge_query("Person")
    with pytest.raises(ValueError):
        node_merge_query("UnknownLabel")


def test_relation_label_is_validated() -> None:
    query = relationship_merge_query("ADVOCATED_FOR")
    assert "MERGE (s)-[r:ADVOCATED_FOR" in query
    assert "{evidence_id: $evidence_id}" in query
    with pytest.raises(ValueError):
        relationship_merge_query("DROP DATABASE")
