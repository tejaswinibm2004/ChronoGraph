"""Graph extraction using a local open-source LLM through LlamaIndex.

The model is called through the OpenAI-compatible API exposed by Ollama,
LM Studio or vLLM, so no cloud API key is required for extraction.
"""

import json
import logging
import re

from llama_index.llms.openai import OpenAI

from chronograph.config import Settings, get_settings
from chronograph.extraction.prompts import SYSTEM_PROMPT, USER_PROMPT_TEMPLATE
from chronograph.models import EntityType, ExtractedTriple, RawDocument, RelationType

logger = logging.getLogger(__name__)

VALID_RELATIONS = set(RelationType.__args__)  # type: ignore[attr-defined]
VALID_ENTITY_TYPES = set(EntityType.__args__)  # type: ignore[attr-defined]


def _parse_json_array(text: str) -> list[dict]:
    """Parse an LLM response tolerating markdown fences and stray prose."""
    cleaned = text.strip()
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    match = re.search(r"\[.*\]", cleaned, flags=re.DOTALL)
    if not match:
        return []
    try:
        parsed = json.loads(match.group(0))
    except json.JSONDecodeError:
        logger.warning("Could not decode extraction response: %.200s", text)
        return []
    return parsed if isinstance(parsed, list) else []


class TripleExtractor:
    """Extracts time-stamped triples from raw documents with a local LLM."""

    def __init__(self, settings: Settings | None = None) -> None:
        settings = settings or get_settings()
        self.max_triplets = 8
        self.llm = OpenAI(
            model=settings.local_llm_model,
            api_base=settings.local_llm_base_url,
            api_key=settings.local_llm_api_key,
            temperature=settings.extraction_temperature,
            max_tokens=settings.extraction_max_tokens,
            max_retries=2,
        )

    def extract(self, document: RawDocument) -> list[ExtractedTriple]:
        prompt = (
            SYSTEM_PROMPT
            + "\n\n"
            + USER_PROMPT_TEMPLATE.format(
                source=document.source,
                timestamp=document.timestamp.isoformat(),
                author=document.author,
                title=document.title,
                text=document.text[:8000],
                max_triplets=self.max_triplets,
            )
        )
        response = self.llm.complete(prompt).text
        triples: list[ExtractedTriple] = []
        for item in _parse_json_array(response):
            try:
                triples.append(
                    ExtractedTriple(
                        subject=str(item["subject"]).strip(),
                        subject_type=item.get("subject_type", "Concept"),
                        relation=item["relation"],
                        object=str(item["object"]).strip(),
                        object_type=item.get("object_type", "Concept"),
                        timestamp=document.timestamp,
                        evidence_id=document.id,
                        context=str(item.get("context", ""))[:500],
                        confidence=float(item.get("confidence", 0.8)),
                    )
                )
            except (KeyError, TypeError, ValueError) as exc:
                logger.debug("Skipping malformed triple %s: %s", item, exc)
        logger.info("Extracted %s triples from %s", len(triples), document.id)
        return triples

    def extract_many(self, documents: list[RawDocument]) -> list[ExtractedTriple]:
        output: list[ExtractedTriple] = []
        for document in documents:
            output.extend(self.extract(document))
        return output
