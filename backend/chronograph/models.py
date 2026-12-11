"""Domain models shared by ingestion, extraction, graph and RAG layers."""

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, Field

SourceType = Literal["slack", "github", "jira"]
EntityType = Literal["Person", "Technology", "Concept", "System", "Organization"]
RelationType = Literal[
    "ADVOCATED_FOR",
    "ARGUED_AGAINST",
    "RAISED_CONCERN",
    "SUPPORTED",
    "COMMITTED_CODE",
    "CREATED_TICKET",
    "DECIDED",
    "MIGRATED_TO",
    "MENTIONED",
    "BLOCKED_BY",
]


class RawDocument(BaseModel):
    """One historical artefact from Slack, GitHub or Jira."""

    id: str
    source: SourceType
    timestamp: datetime
    author: str
    title: str
    text: str
    url: str | None = None
    metadata: dict[str, Any] = Field(default_factory=dict)


class ExtractedTriple(BaseModel):
    """A time-stamped (subject, relation, object) statement with provenance."""

    subject: str
    subject_type: EntityType
    relation: RelationType
    object: str
    object_type: EntityType
    timestamp: datetime
    evidence_id: str
    context: str
    confidence: float = 0.0


class GraphNodeModel(BaseModel):
    id: str
    name: str
    type: EntityType
    description: str | None = None
    first_seen: datetime
    last_seen: datetime
    occurrences: int = 1
    degree: int = 0


class GraphEdgeModel(BaseModel):
    id: str
    source: str
    target: str
    relation: RelationType
    timestamp: datetime
    context: str
    evidence_ids: list[str] = Field(default_factory=list)
    weight: int = 1


class Citation(BaseModel):
    number: int
    document: RawDocument
    quote: str


class Subgraph(BaseModel):
    nodes: list[GraphNodeModel] = Field(default_factory=list)
    edges: list[GraphEdgeModel] = Field(default_factory=list)
    evidence: list[RawDocument] = Field(default_factory=list)
    relation_types: list[RelationType] = Field(default_factory=list)
    time_from: datetime | None = None
    time_to: datetime | None = None
    seed_nodes: list[str] = Field(default_factory=list)
    score: float = 0.0


class NarrativeSection(BaseModel):
    heading: str
    paragraphs: list[str]


class Narrative(BaseModel):
    summary: str
    sections: list[NarrativeSection]
    concerns: list[dict[str, str]]
    outcome: str


class AskRequest(BaseModel):
    question: str = Field(min_length=1)
    history: list[dict[str, Any]] = Field(default_factory=list)
    time_range: dict[str, str] | None = None


class AskResponse(BaseModel):
    answer: Narrative
    citations: list[Citation]
    subgraph: Subgraph
    meta: dict[str, Any] = Field(default_factory=dict)
