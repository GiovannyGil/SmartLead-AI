from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

# apps/worker/app/core/config.py -> raiz del monorepo
REPO_ROOT = Path(__file__).resolve().parents[4]


class Settings(BaseSettings):
    """Variables de entorno compartidas con el resto del monorepo."""

    model_config = SettingsConfigDict(
        env_file=(str(REPO_ROOT / ".env"), ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    node_env: str = "development"
    service_name: str = "smartlead-worker"
    service_version: str = "0.1.0"
    api_base_url: str = "http://127.0.0.1:3001/api/v1"
    ollama_base_url: str = "http://127.0.0.1:11434"
    ollama_model: str = ""
    ollama_timeout_ms: int = 60000


@lru_cache
def get_settings() -> Settings:
    return Settings()
