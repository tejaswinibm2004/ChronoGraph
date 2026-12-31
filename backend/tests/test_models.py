import pytest
from pydantic import ValidationError

from chronograph.models import AskRequest, ExtractedTriple, RawDocument


def test_raw_document_requires_content_fields() -> None:
    with pytest.raises(ValidationError):
        RawDocument(  # type: ignore[call-arg]
            id="slack-1",
            source="slack",
            timestamp="2023-01-12T09:24:00Z",
        )


def test_extracted_triple_rejects_unknown_relation() -> None:
    with pytest.raises(ValidationError):
        ExtractedTriple(
            subject="Priya Nair",
            subject_type="Person",
            relation="INVENTED_RELATION",  # type: ignore[arg-type]
            object="GCP",
            object_type="Technology",
            timestamp="2023-01-12T09:24:00Z",
            evidence_id="slack-1",
            context="We should evaluate GCP.",
        )


def test_ask_request_defaults() -> None:
    request = AskRequest(question="Why did we move to GCP?")
    assert request.history == []
    assert request.time_range is None
