"""GitHub pull request / commit ingestion via PyGithub."""

import logging
from datetime import datetime, timezone

from github import Github

from chronograph.config import Settings
from chronograph.ingestion.base import Ingestor
from chronograph.models import RawDocument

logger = logging.getLogger(__name__)


class GitHubIngestor(Ingestor):
    source = "github"

    def __init__(self, settings: Settings) -> None:
        if not settings.github_repository:
            raise ValueError("GITHUB_REPOSITORY is not configured")
        self.client = Github(settings.github_token or None)
        self.repository = settings.github_repository

    def fetch(
        self,
        since: datetime | None = None,
        until: datetime | None = None,
    ) -> list[RawDocument]:
        repo = self.client.get_repo(self.repository)
        repo_name = repo.full_name
        documents: list[RawDocument] = []

        # sort=updated, direction=desc lets us stop early on old PRs.
        for pr in repo.get_pulls(state="closed", sort="updated", direction="desc"):
            updated = pr.updated_at.replace(tzinfo=timezone.utc) if pr.updated_at.tzinfo is None else pr.updated_at
            if since and updated < since:
                break
            if until and updated > until:
                continue

            body_parts = [f"PR #{pr.number}: {pr.title}", pr.body or ""]
            for commit in pr.get_commits():
                body_parts.append(f"commit {commit.sha[:8]}: {commit.commit.message}")
            for comment in pr.get_issue_comments():
                body_parts.append(f"comment by {comment.user.login}: {comment.body}")

            documents.append(
                RawDocument(
                    id=f"github-pr-{repo_name.replace('/', '-')}-{pr.number}",
                    source="github",
                    timestamp=pr.merged_at or pr.created_at,
                    author=pr.user.login if pr.user else "unknown",
                    title=f"#{pr.number} · {pr.title}",
                    text="\n\n".join(p for p in body_parts if p),
                    url=pr.html_url,
                    metadata={"number": pr.number, "merged": pr.merged},
                )
            )

        logger.info("Ingested %s GitHub PRs from %s", len(documents), repo_name)
        return sorted(documents, key=lambda d: d.timestamp)
