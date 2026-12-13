"""Seed Neo4j with the deterministic mock corpus.

Usage:
    python -m chronograph.scripts.seed_mock_data --rules
    python -m chronograph.scripts.seed_mock_data        # uses local Llama 3
"""

import argparse
import logging

from chronograph.config import get_settings
from chronograph.extraction import RuleBasedExtractor, TripleExtractor
from chronograph.graph import Neo4jStore
from chronograph.ingestion import MockIngestor

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
logger = logging.getLogger(__name__)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--rules",
        action="store_true",
        help="use the deterministic rule extractor instead of the local LLM",
    )
    args = parser.parse_args()

    settings = get_settings()
    documents = MockIngestor().fetch()
    extractor = RuleBasedExtractor(settings) if args.rules else TripleExtractor(settings)

    logger.info("Extracting triples from %s documents", len(documents))
    triples = extractor.extract_many(documents)

    with Neo4jStore(settings) as store:
        store.verify_connectivity()
        store.ensure_constraints()
        store.upsert_documents(documents)
        store.upsert_triples(triples)
        logger.info("Seeded %s documents and %s triples", len(documents), len(triples))
        logger.info("Graph stats: %s", store.stats())


if __name__ == "__main__":
    main()
