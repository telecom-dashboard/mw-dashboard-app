import os
from urllib.parse import quote_plus

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

app_env = os.getenv("APP_ENV", "development")


class Settings(BaseSettings):
    app_env: str = "development"
    app_debug: bool = True

    db_host: str = "localhost"
    db_port: int = 5432
    db_name: str = "network_ops_db"
    db_user: str = "app"
    db_password: str = ""
    database_url: str = ""

    secret_key: str = ""
    access_token_expire_minutes: int = 60

    frontend_url: str = "http://localhost:5173"
    backend_url: str = "http://localhost:8000"
    allowed_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    model_config = SettingsConfigDict(
        env_file=".env.production" if app_env == "production" else ".env.development",
        extra="ignore",
    )

    @model_validator(mode="after")
    def validate_production_secrets(self):
        if self.app_env.strip().lower() == "production":
            if not self.secret_key or len(self.secret_key.strip()) < 16:
                raise ValueError(
                    "SECRET_KEY must be set (at least 16 characters, 32+ recommended) when APP_ENV=production."
                )
            if not self.database_url and not self.db_password:
                raise ValueError(
                    "DB_PASSWORD (or DATABASE_URL) must be set when APP_ENV=production."
                )
        return self

    @property
    def cors_origins(self):
        return [item.strip() for item in self.allowed_origins.split(",") if item.strip()]

    @property
    def resolved_database_url(self):
        if self.database_url:
            return self.database_url
        user_enc = quote_plus(self.db_user)
        password_enc = quote_plus(self.db_password)
        return (
            f"postgresql://{user_enc}:{password_enc}"
            f"@{self.db_host}:{self.db_port}/{self.db_name}"
        )


settings = Settings()
