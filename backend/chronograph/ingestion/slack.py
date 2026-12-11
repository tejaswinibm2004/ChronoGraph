"""Slack history ingestion via the Slack Web API (conversations.history)."""

import logging
from datetime import datetime, timezone

import httpx

from chronograph.config import Settings
from chronograph.ingestion.base import Ingestor
from chronograph.models import RawDocument

logger = logging.getLogger(__name__)


class SlackIngestor(Ingestor):
    source = "slack"

    def __init__(self, settings: Settings) -> None:
        if not settings.slack_bot_token:
            raise ValueError("SLACK_BOT_TOKEN is not configured")
        if not settings.slack_channels:
            raise ValueError("SLACK_CHANNEL_IDS is not configured")
        self.channels = settings.slack_channels
        self.client = httpx.Client(
            base_url="https://slack.com/api/",
            headers={"Authorization": f"Bearer {settings.slack_bot_token}"},
            timeout=30.0,
        )
        self._users: dict[str, str] = {}

    def _resolve_user(self, user_id: str) -> str:
        if not user_id:
            return "unknown"
        if user_id not in self._users:
            response = self.client.get("users.info", params={"user": user_id})
            response.raise_for_status()
            payload = response.json()
            profile = payload.get("user", {}).get("profile", {})
            self._users[user_id] = (
                profile.get("real_name")
                or profile.get("display_name")
                or payload.get("user", {}).get("name")
                or user_id
            )
        return self._users[user_id]

    def fetch(
        self,
        since: datetime | None = None,
        until: datetime | None = None,
    ) -> list[RawDocument]:
        documents: list[RawDocument] = []
        oldest = since.timestamp() if since else None
        latest = until.timestamp() if until else None

        for channel in self.channels:
            cursor: str | None = None
            while True:
                params: dict[str, object] = {"channel": channel, "limit": 200}
                if oldest is not None:
                    params["oldest"] = oldest
                if latest is not None:
                    params["latest"] = latest
                if cursor:
                    params["cursor"] = cursor

                response = self.client.get("conversations.history", params=params)
                response.raise_for_status()
                payload = response.json()
                if not payload.get("ok"):
                    raise RuntimeError(f"Slack API error: {payload.get('error')}")

                for message in payload.get("messages", []):
                    if message.get("subtype") or not message.get("text"):
                        continue  # skip bot/system events and empty messages
                    ts = float(message["ts"])
                    documents.append(
                        RawDocument(
                            id=f"slack-{channel}-{message['ts']}",
                            source="slack",
                            timestamp=datetime.fromtimestamp(ts, tz=timezone.utc),
                            author=self._resolve_user(message.get("user", "")),
                            title=f"#{channel}",
                            text=message["text"],
                            url=(
                                f"https://slack.com/archives/{channel}/p"
                                f"{message['ts'].replace('.', '')}"
                            ),
                            metadata={"channel": channel, "thread_ts": message.get("thread_ts")},
                        )
                    )

                cursor = payload.get("response_metadata", {}).get("next_cursor")
                if not cursor:
                    break
            logger.info("Ingested Slack channel %s", channel)

        return sorted(documents, key=lambda d: d.timestamp)
