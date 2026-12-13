"""Temporal RAG engine: natural language -> Cypher traversal -> cited narrative."""

import json
import logging
import re
from datetime import datetime, timedelta, timezone

from langchain_core.messages import HumanMessage, SystemMessage
from langchain_openai import ChatOpenAI

from chronograph.config import Settings, get_settings
from chronograph.graph.neo4j_store import Neo4jStore
from chronograph.models import (
    AskRequest,
    AskResponse,
    Citation,
    Narrative,
    RelationType,
    Subgraph,
)
from chronograph.rag.prompts import SYNTHESIS_SYSTEM, SYNTHESIS_USER
from chronograph.rag.summarizer import summarize
from chronograph.utils.time import year_bounds

logger = logging.getLogger(__name__)

MONTHS = {
    "january": 1, "february": 2, "march": 3, "april": 4, "may": 5, "june": 6,
    "july": 7, "august": 8, "september": 9, "october": 10, "november": 11,
    "december": 12, "jan": 1, "feb": 2, "mar": 3, "apr": 4, "jun": 6, "jul": 7,
    "aug": 8, "sep": 9, "sept": 9, "oct": 10, "nov": 11, "dec": 12,
}

RELATION_HINTS: list[tuple[re.Pattern[str], list[str]]] = [
    (re.compile(r"concern|risk|worr|blocker|blocked", re.I), ["RAISED_CONCERN", "BLOCKED_BY"]),
    (re.compile(r"argu|push ?back|oppos|against|debate", re.I), ["ARGUED_AGAINST"]),
    (re.compile(r"advocat|champion|drove|pushed for|who wanted", re.I), ["ADVOCATED_FOR", "SUPPORTED"]),
    (re.compile(r"decid|approv|green light|sign ?off", re.I), ["DECIDED"]),
    (re.compile(r"commit|code|pull request|\bPR\b", re.I), ["COMMITTED_CODE"]),
    (re.compile(r"switch|migrat|cutover|move to", re.I), ["MIGRATED_TO"]),
]


class TemporalRAGEngine:
    def __init__(
        self,
        store: Neo4jStore,
        settings: Settings | None = None,
    ) -> None:
        self.store = store
        self.settings = settings or get_settings()
        self.llm = ChatOpenAI(
            model=self.settings.synthesis_model,
            api_key=self.settings.openai_api_key or "unused",
            temperature=self.settings.synthesis_temperature,
        )

    # --- intent -----------------------------------------------------------
    def parse_intent(
        self, question: str
    ) -> tuple[list[str], datetime, datetime, list[str]]:
        lowered = question.lower()
        years = [int(y) for y in re.findall(r"\b(20\d{2})\b", question)]
        now = datetime.now(timezone.utc)

        if not years and re.search(r"last year|previous year", lowered):
            years = [now.year - 1]
        month = next((m for name, m in MONTHS.items() if re.search(rf"\b{name}\b", lowered)), None)

        if years and month:
            year = years[0]
            start = datetime(year, month, 1, tzinfo=timezone.utc)
            end_month = month + 1 if month < 12 else 1
            end_year = year if month < 12 else year + 1
            end = datetime(end_year, end_month, 1, tzinfo=timezone.utc) - timedelta(seconds=1)
        elif years:
            start, end = year_bounds(years[0])
        else:
            end = datetime.max.replace(tzinfo=timezone.utc)
            start = datetime.min.replace(tzinfo=timezone.utc)

        known = self.store.fetch_entity_names()
        seeds = sorted(
            [name for name in known if name.lower() in lowered],
            key=lambda name: (-len(name), name),
        )[:8]
        if not seeds:
            seeds = self.store.top_entities(self.settings.max_graph_hops * 4)

        hinted = sorted(
            {
                relation
                for pattern, relations in RELATION_HINTS
                if pattern.search(question)
                for relation in relations
            }
        )
        return seeds, start, end, hinted

    # --- retrieval --------------------------------------------------------
    def retrieve(
        self,
        question: str,
        prior_ids: list[str] | None = None,
        time_range: dict[str, str] | None = None,
    ) -> Subgraph:
        seeds, start, end, _relations = self.parse_intent(question)
        if time_range:
            from chronograph.utils.time import parse_iso

            start = parse_iso(time_range["from"])
            end = parse_iso(time_range["to"])
        subgraph = self.store.fetch_subgraph(seeds, start, end)

        if prior_ids:
            existing = {d.id for d in subgraph.evidence}
            prior_docs = [d for d in self.store.fetch_documents(prior_ids) if d.id not in existing]
            subgraph.evidence.extend(prior_docs)
            subgraph.evidence.sort(key=lambda d: d.timestamp)

        subgraph.seed_nodes = seeds
        return subgraph

    # --- synthesis --------------------------------------------------------
    def generate(self, question: str, subgraph: Subgraph) -> Narrative:
        evidence_lines: list[str] = []
        for i, doc in enumerate(subgraph.evidence, start=1):
            evidence_lines.append(
                f"[{i}] id={doc.id} | {doc.timestamp.isoformat()} | {doc.author} | "
                f"{doc.title}\n    {' '.join(doc.text.split())[:1200]}"
            )
        edge_lines = [
            f"{e.timestamp.isoformat()} | {e.source} -[{e.relation}]-> {e.target} "
            f"| evidence={','.join(e.evidence_ids)} | {e.context[:220]}"
            for e in subgraph.edges
        ]

        prompt = SYNTHESIS_USER.format(
            question=question,
            time_from=(subgraph.time_from or datetime.min.replace(tzinfo=timezone.utc)).isoformat(),
            time_to=(subgraph.time_to or datetime.max.replace(tzinfo=timezone.utc)).isoformat(),
            subgraph="\n".join(edge_lines) or "(no relationships)",
            evidence="\n".join(evidence_lines) or "(no evidence)",
        )
        try:
            response = self.llm.invoke(
                [SystemMessage(content=SYNTHESIS_SYSTEM), HumanMessage(content=prompt)]
            )
            content = response.content if isinstance(response.content, str) else str(response.content)
            match = re.search(r"\{.*\}", content, flags=re.DOTALL)
            if match:
                data = json.loads(match.group(0))
                return Narrative(**data)
        except Exception as exc:  # noqa: BLE001 - fall back to deterministic report
            logger.warning("GPT-4o synthesis failed, using deterministic fallback: %s", exc)
        return summarize(subgraph)

    def answer(self, request: AskRequest) -> AskResponse:
        started = datetime.now(timezone.utc)
        prior_ids = [
            evidence_id
            for message in request.history
            for evidence_id in (message.get("evidence_ids") or [])
            if isinstance(evidence_id, str)
        ]
        subgraph = self.retrieve(request.question, prior_ids, request.time_range)
        narrative = self.generate(request.question, subgraph)

        citations = [
            Citation(
                number=i + 1,
                document=doc,
                quote=" ".join(doc.text.split())[:400],
            )
            for i, doc in enumerate(subgraph.evidence)
        ]
        return AskResponse(
            answer=narrative,
            citations=citations,
            subgraph=subgraph,
            meta={
                "mode": "production",
                "engine": f"{self.settings.synthesis_model} + Neo4j",
                "follow_up": bool(prior_ids),
                "latency_ms": int(
                    (datetime.now(timezone.utc) - started).total_seconds() * 1000
                ),
                "generated_at": started.isoformat(),
                "seeds": subgraph.seed_nodes,
            },
        )
