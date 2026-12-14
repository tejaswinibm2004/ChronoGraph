from datetime import datetime, timezone

from chronograph.extraction import RuleBasedExtractor
from chronograph.ingestion import MockIngestor
from chronograph.models import RawDocument


def test_rule_extractor_produces_provenance() -> None:
    document = RawDocument(
        id="test-1",
        source="slack",
        timestamp=datetime(2023, 3, 10, tzinfo=timezone.utc),
        author="Elena Rodriguez",
        title="#eng-all",
        text="Decision: approve a 90-day GCP pilot. Security is a hard gate.",
    )
    triples = RuleBasedExtractor().extract(document)
    assert triples
    assert all(t.evidence_id == "test-1" for t in triples)
    assert all(t.timestamp == document.timestamp for t in triples)


def test_mock_corpus_is_chronological() -> None:
    documents = MockIngestor().fetch()
    assert len(documents) >= 10
    assert [d.timestamp for d in documents] == sorted(d.timestamp for d in documents)
