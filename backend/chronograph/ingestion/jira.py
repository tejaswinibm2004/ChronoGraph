"""Jira ticket ingestion via atlassian-python-api."""

import logging
from datetime import datetime, timezone

from atlassian import Jira

from chronograph.config import Settings
from chronograph.ingestion.base import Ingestor
from chronograph.models import RawDocument

logger = logging.getLogger(__name__)


class JiraIngestor(Ingestor):
    source = "jira"

    def __init__(self, settings: Settings) -> None:
        if not all([settings.jira_url, settings.jira_user, settings.jira_api_token]):
            raise ValueError("Jira URL / user / API token are not configured")
        self.jira_url = settings.jira_url.rstrip("/")
        self.client = Jira(
            url=settings.jira_url,
            username=settings.jira_user,
            password=settings.jira_api_token,
        )

    def fetch(
        self,
        since: datetime | None = None,
        until: datetime | None = None,
    ) -> list[RawDocument]:
        clauses = ["project IS NOT EMPTY"]
        if since:
            clauses.append(f"updated >= '{since.strftime('%Y-%m-%d')}'")
        if until:
            clauses.append(f"updated <= '{until.strftime('%Y-%m-%d')}'")
        jql = " AND ".join(clauses) + " ORDER BY updated DESC"

        response = self.jira.jql(
            jql,
            fields="summary,description,created,updated,reporter,comment",
            limit=200,
        )
        documents: list[RawDocument] = []
        for issue in response.get("issues", []):
            fields = issue.get("fields", {}) or {}
            created = self._parse(fields.get("created") or issue.get("created"))
            if created is None:
                continue
            if until and created > until:
                continue

            parts = [fields.get("summary") or "", fields.get("description") or ""]
            for comment in (fields.get("comment") or {}).get("comments", []):
                author = (comment.get("author") or {}).get("displayName", "unknown")
                parts.append(f"comment by {author}: {comment.get('body', '')}")

            key = issue.get("key", issue.get("id", "unknown"))
            documents.append(
                RawDocument(
                    id=f"jira-{key}",
                    source="jira",
                    timestamp=created,
                    author=(fields.get("reporter") or {}).get("displayName", "unknown"),
                    title=f"{key} · {fields.get('summary') or ''}",
                    text="\n\n".join(p for p in parts if p),
                    url=f"{self.jira_url}/browse/{key}",
                    metadata={"key": key},
                )
            )

        logger.info("Ingested %s Jira issues", len(documents))
        return sorted(documents, key=lambda d: d.timestamp)

    @staticmethod
    def _parse(value: str | None) -> datetime | None:
        if not value:
            return None
        try:
            parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
            return parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)
        except ValueError:
            return None
