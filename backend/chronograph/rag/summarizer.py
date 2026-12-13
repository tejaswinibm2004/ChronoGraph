"""Deterministic narrative fallback (also used by the demo UI).

Guarantees the service still answers if GPT-4o is unavailable, with every
sentence grounded in an evidence id from the retrieved subgraph.
"""

from collections import defaultdict
from datetime import datetime, timezone

from chronograph.models import Narrative, NarrativeSection, Subgraph


def _label(iso: str) -> str:
    return datetime.fromisoformat(iso.replace("Z", "+00:00")).strftime("%b %Y")


def summarize(subgraph: Subgraph) -> Narrative:
    evidences = subgraph.evidence
    if not evidences:
        return Narrative(
            summary="No historical evidence matched this question.",
            sections=[],
            concerns=[],
            outcome="Extend the time range or ask about a different topic.",
        )

    first, last = evidences[0], evidences[-1]
    citations = {doc.id: i + 1 for i, doc in enumerate(evidences)}

    def cite(doc_id: str) -> str:
        number = citations.get(doc_id)
        return f"[{number}]" if number else ""

    groups: dict[str, list[str]] = defaultdict(list)
    for doc in evidences:
        month = doc.timestamp.strftime("%Y-%m")
        text = " ".join(doc.text.split())
        quote = text if len(text) <= 240 else text[:237] + "..."
        groups[month].append(
            f"{doc.timestamp.strftime('%Y-%m-%d')} — {doc.author} ({doc.title}): "
            f"{quote} {cite(doc.id)}"
        )

    sections = [
        NarrativeSection(heading=month, paragraphs=items)
        for month, items in sorted(groups.items())
    ]

    concern_labels = {"RAISED_CONCERN", "ARGUED_AGAINST", "BLOCKED_BY"}
    concerns = []
    for edge in subgraph.edges:
        if edge.relation in concern_labels and edge.evidence_ids:
            doc_id = edge.evidence_ids[0]
            doc = next((d for d in evidences if d.id == doc_id), None)
            if doc:
                concerns.append(
                    {
                        "label": edge.target.replace("_", " ").title(),
                        "detail": " ".join(doc.text.split())[:220],
                        "raisedBy": edge.source,
                        "citation": doc_id,
                    }
                )
        if len(concerns) >= 6:
            break

    summary = (
        f"The retrieved history spans {_label(first.timestamp.isoformat())} to "
        f"{_label(last.timestamp.isoformat())} across {len(evidences)} artefacts and "
        f"{len(subgraph.edges)} relationships. The decisive threads are listed "
        "chronologically below, each linked to its source."
    )
    outcome = (
        f"Latest recorded artefact ({last.timestamp.strftime('%Y-%m-%d')}): "
        f"{' '.join(last.text.split())[:240]} {cite(last.id)}"
    )
    return Narrative(
        summary=summary,
        sections=sections,
        concerns=concerns,
        outcome=outcome,
    )
