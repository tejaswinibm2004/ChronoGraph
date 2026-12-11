"""Common interface for all source connectors."""

from abc import ABC, abstractmethod
from datetime import datetime

from chronograph.models import RawDocument


class Ingestor(ABC):
    """Streams historical artefacts newer than ``since``."""

    source: str

    @abstractmethod
    def fetch(
        self,
        since: datetime | None = None,
        until: datetime | None = None,
    ) -> list[RawDocument]:
        """Return raw documents in chronological order."""
        raise NotImplementedError
