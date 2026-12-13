import warnings
from functools import lru_cache
from typing import Literal

from pydantic import SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

DEFAULT_SECRET_KEY = "unsafe-development-key-change-me"
MIN_SECRET_KEY_LENGTH = 32

# Fragments that mark a key as copied from a template rather than generated.
# Matched case-insensitively anywhere in the key, so old and future
# placeholders (e.g. "replace-this-with-a-long-random-secret-before-running")
# are caught even when they are long enough to pass the length check.
PLACEHOLDER_PATTERNS = ("replace", "change-me", "changeme", "change_me", "your-secret", "example")

GENERATE_KEY_HINT = (
    'Generate one with: python -c "import secrets; print(secrets.token_urlsafe(64))" '
    "and set it as SECRET_KEY in the environment or .env."
)


def normalize_database_url(url: str) -> str:
    """Point plain PostgreSQL URLs at the psycopg (v3) driver.

    Hosts such as Neon and Render hand out URLs like "postgresql://..." or the
    older "postgres://...". SQLAlchemy reads both as the psycopg2 driver,
    which is not installed, so they are rewritten to "postgresql+psycopg://".
    URLs that already name a driver (and MySQL/SQLite URLs) are left as they are.
    """
    for prefix in ("postgres://", "postgresql://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url[len(prefix):]
    return url


def secret_key_problems(secret_key: str) -> list[str]:
    """Describe why a key is unsafe. Never includes the key itself."""
    key = secret_key.strip()
    problems: list[str] = []
    if key == DEFAULT_SECRET_KEY:
        problems.append("it is the built-in default value")
    lowered = key.lower()
    if any(pattern in lowered for pattern in PLACEHOLDER_PATTERNS):
        problems.append("it looks like a placeholder copied from a template")
    if len(key) < MIN_SECRET_KEY_LENGTH:
        problems.append(f"it is shorter than {MIN_SECRET_KEY_LENGTH} characters")
    return problems


class Settings(BaseSettings):
    app_name: str = "UniWork API"
    app_env: Literal["development", "test", "production"] = "development"
    api_v1_prefix: str = "/api/v1"
    secret_key: SecretStr = SecretStr(DEFAULT_SECRET_KEY)
    access_token_expire_minutes: int = 60
    database_url: str = "sqlite:///./uniwork_dev.db"
    cors_origins: str = "http://127.0.0.1:5173,http://localhost:5173"

    # Login rate limiting (app/services/login_throttle.py): failed password
    # checks allowed per sliding window, counted on three keys. Email+IP
    # stops brute force from one place; the per-email limit (higher) stops it
    # across many IPs without letting one stranger lock the owner out; the
    # per-IP limit stops password spraying over many accounts.
    # Uploaded company documents (app/services/storage.py): "s3" in
    # production, "local" (a folder) for development, "memory" for tests.
    storage_backend: Literal["local", "memory", "s3"] = "local"
    local_storage_dir: str = "./uploads"
    s3_endpoint_url: str = ""
    s3_region: str = ""
    s3_bucket: str = ""
    s3_access_key_id: SecretStr = SecretStr("")
    s3_secret_access_key: SecretStr = SecretStr("")

    login_window_seconds: int = 900
    login_max_failures_per_email_ip: int = 5
    login_max_failures_per_email: int = 20
    login_max_failures_per_ip: int = 30

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
        # Keep raw input (which includes SECRET_KEY) out of validation errors.
        hide_input_in_errors=True,
    )

    @model_validator(mode="after")
    def use_psycopg_for_postgres(self) -> "Settings":
        self.database_url = normalize_database_url(self.database_url)
        return self

    @model_validator(mode="after")
    def check_secret_key(self) -> "Settings":
        problems = secret_key_problems(self.secret_key.get_secret_value())
        if not problems:
            return self
        message = f"SECRET_KEY is unsafe: {'; '.join(problems)}. {GENERATE_KEY_HINT}"
        if self.app_env == "production":
            raise ValueError(f"Refusing to start with APP_ENV=production. {message}")
        warnings.warn(f"{message} This is only allowed outside production.", UserWarning, stacklevel=2)
        return self

    @property
    def s3_configured(self) -> bool:
        return all((
            self.s3_endpoint_url,
            self.s3_region,
            self.s3_bucket,
            self.s3_access_key_id.get_secret_value(),
            self.s3_secret_access_key.get_secret_value(),
        ))

    @property
    def cors_origin_list(self) -> list[str]:
        return [
            origin.strip()
            for origin in self.cors_origins.split(",")
            if origin.strip()
        ]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
