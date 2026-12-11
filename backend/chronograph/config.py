"""Central configuration. All values can be overridden with environment vars."""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env", env_file_encoding="utf-8", extra="ignore"
    )

    # Neo4j
    neo4j_uri: str = "bolt://localhost:7687"
    neo4j_user: str = "neo4j"
    neo4j_password: str = "chronograph"
    neo4j_database: str = "neo4j"

    # Local extraction model (OpenAI-compatible API)
    local_llm_base_url: str = "http://localhost:11434/v1"
    local_llm_model: str = "llama3.1"
    local_llm_api_key: str = "ollama"
    extraction_temperature: float = 0.0
    extraction_max_tokens: int = 1200

    # Synthesis model
    openai_api_key: str = ""
    synthesis_model: str = "gpt-4o"
    synthesis_temperature: float = 0.2

    # Connectors
    slack_bot_token: str = ""
    slack_channel_ids: str = ""
    github_token: str = ""
    github_repository: str = ""
    jira_url: str = ""
    jira_user: str = ""
    jira_api_token: str = ""

    # Retrieval defaults
    default_lookback_months: int = 18
    max_evidence_items: int = 40
    max_graph_hops: int = 2

    # API
    api_host: str = "0.0.0.0"
    api_port: int = 8000

    @property
    def slack_channels(self) -> list[str]:
        return [c.strip() for c in self.slack_channel_ids.split(",") if c.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
