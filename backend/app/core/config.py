from functools import lru_cache
from urllib.parse import quote_plus

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


def _split_csv(value: str) -> list[str]:
    """Parse a comma-separated setting into normalized, non-empty values."""
    return [item.strip().lower() for item in value.split(",") if item.strip()]


class Settings(BaseSettings):
    """Runtime configuration loaded from environment variables or .env."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    app_name: str = "CloudOps API"
    app_version: str = "0.1.0"
    app_env: str = "local"
    log_level: str = "INFO"
    api_v1_prefix: str = "/api/v1"

    database_url: str | None = None
    db_host: str = "localhost"
    db_port: int = 5432
    db_name: str = "cloudops"
    db_user: str = "cloudops"
    db_password: str = "cloudops"

    jwt_secret: str = "local-development-secret-change-me"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60
    allow_self_registration: bool = False

    cors_origins: str = "http://localhost:5173,http://localhost:4173"

    github_webhook_secret: str = ""

    seed_demo_users: bool = True
    seed_password: str = "ChangeMe123!"
    # Comma-separated demo accounts per role. Duplicates are ignored.
    seed_admin_emails: str = "admin@cloudops.dev,admin2@cloudops.dev"
    seed_developer_emails: str = (
        "developer@cloudops.dev,developer2@cloudops.dev,developer3@cloudops.dev"
    )
    seed_approver_emails: str = (
        "approver@cloudops.dev,approver2@cloudops.dev,approver3@cloudops.dev,"
        "approver4@cloudops.dev,approver5@cloudops.dev"
    )

    @property
    def seed_admin_email_list(self) -> list[str]:
        return _split_csv(self.seed_admin_emails)

    @property
    def seed_developer_email_list(self) -> list[str]:
        return _split_csv(self.seed_developer_emails)

    @property
    def seed_approver_email_list(self) -> list[str]:
        return _split_csv(self.seed_approver_emails)

    @field_validator("log_level")
    @classmethod
    def normalize_log_level(cls, value: str) -> str:
        return value.upper()

    @property
    def sqlalchemy_database_url(self) -> str:
        """Use DATABASE_URL when supplied, otherwise build one from DB_* parts."""
        if self.database_url:
            return self.database_url
        user = quote_plus(self.db_user)
        password = quote_plus(self.db_password)
        return (
            f"postgresql+psycopg://{user}:{password}@{self.db_host}:{self.db_port}/{self.db_name}"
        )

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def is_production(self) -> bool:
        return self.app_env.lower() == "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()
