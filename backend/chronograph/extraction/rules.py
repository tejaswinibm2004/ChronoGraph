"""Deterministic fallback extractor used when no local LLM is available.

Useful for demos and tests: it applies transparent, auditable keyword rules
instead of a model, and produces the same ExtractedTriple schema.
"""

import re

from chronograph.config import Settings
from chronograph.models import ExtractedTriple, RawDocument

PEOPLE = {
    "Priya Nair", "Marcus Chen", "Elena Rodriguez", "Tom Becker", "Sarah Kim",
    "David Okafor",
}
TECHNOLOGIES = {
    "AWS", "GCP", "Kubernetes", "EKS", "BigQuery", "Redshift", "Terraform",
    "Cloud Run", "Pub/Sub", "Kafka", "S3", "GCS", "VPC-SC", "Workload Identity",
}
CONCEPTS = {
    "Cloud cost": "Cloud cost", "cost": "Cloud cost", "spend": "Cloud cost",
    "data gravity": "Data gravity", "egress": "Data gravity",
    "migration risk": "Migration risk", "rollback": "Migration risk",
    "security": "Security compliance", "IAM": "Security compliance",
    "latency": "Query latency", "p95": "Query latency",
}

PATTERNS: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"\b(?:advocate|should evaluate|champion|pushed for)\b", re.I), "ADVOCATED_FOR"),
    (re.compile(r"\b(?:counterpoint|push ?back|not convinced|concerned|worried)\b", re.I), "ARGUED_AGAINST"),
    (re.compile(r"\b(?:concern|risk|blocker|hard gate|correctness issue)\b", re.I), "RAISED_CONCERN"),
    (re.compile(r"\b(?:decision|approve|green light|signed off|approved)\b", re.I), "DECIDED"),
    (re.compile(r"\b(?:merged|PR|commit|module|adapter|runbook|prototype)\b", re.I), "COMMITTED_CODE"),
    (re.compile(r"\b(?:ticket|ENG-\d+)\b", re.I), "CREATED_TICKET"),
    (re.compile(r"\b(?:migrat|switched|cutover|moved to)\b", re.I), "MIGRATED_TO"),
]


def _entity_type(name: str) -> str:
    if name in PEOPLE:
        return "Person"
    if name in TECHNOLOGIES:
        return "Technology"
    return "Concept"


class RuleBasedExtractor:
    def __init__(self, settings: Settings | None = None) -> None:
        # Kept for interface parity with TripleExtractor.
        self.settings = settings

    def extract(self, document: RawDocument) -> list[ExtractedTriple]:
        text = document.text
        relations = [relation for pattern, relation in PATTERNS if pattern.search(text)]
        if not relations:
            relations = ["MENTIONED"]

        subjects = [p for p in PEOPLE if p in text] or [document.author]
        objects = [t for t in TECHNOLOGIES if t in text]
        objects += [
            canonical
            for needle, canonical in CONCEPTS.items()
            if needle.lower() in text.lower() and canonical not in objects
        ]
        if not objects:
            objects = ["Legacy Platform"]

        triples: list[ExtractedTriple] = []
        for subject in subjects[:2]:
            for relation in relations[:3]:
                for object_name in objects[:3]:
                    triples.append(
                        ExtractedTriple(
                            subject=subject,
                            subject_type=_entity_type(subject),
                            relation=relation,  # type: ignore[arg-type]
                            object=object_name,
                            object_type=_entity_type(object_name),
                            timestamp=document.timestamp,
                            evidence_id=document.id,
                            context=text[:400],
                            confidence=0.5,
                        )
                    )
        return triples[:8]

    def extract_many(self, documents: list[RawDocument]) -> list[ExtractedTriple]:
        return [triple for doc in documents for triple in self.extract(doc)]
