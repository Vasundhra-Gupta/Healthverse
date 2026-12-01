"""Application settings loaded from environment variables."""
from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "sqlite:///./healthverse.db"

    jwt_secret: str = "dev-only-change-me"
    aes_key_b64: str = ""
    token_minutes: int = 60 * 24 * 7

    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    llm_base_url: str = "https://generativelanguage.googleapis.com/v1beta/openai/"
    llm_api_key: str = ""
    llm_model: str = "gemini-2.5-flash"
    llm_fallback_model: str = "gemini-2.5-flash-lite"
    llm_vision_model: str = ""
    llm_timeout_seconds: int = 60

    default_tz_offset_minutes: int = 330
    max_image_mb: int = 8
    max_report_mb: int = 10
    enable_demo_seed: bool = False

    # ─── Web Push (meal / check-in reminders) ─────────────────
    # Generate with:  python -m scripts.generate_vapid_keys
    vapid_public_key: str = ""
    vapid_private_key: str = ""
    vapid_subject: str = "mailto:admin@healthverse.app"
    # Secret for POST /api/internal/send-reminders (call it every 15 min from a cron)
    cron_secret: str = ""
    # Where notification clicks should open (your deployed frontend)
    app_url: str = "http://localhost:5173"

    emergency_text: str = (
        "Call your local emergency number now (112 in India). "
        "If you are with someone, tell them and stay with them until help arrives."
    )
    helpline_text: str = (
        "If you're in distress, please reach out to Tele-MANAS at 14416 (India), "
        "24x7, free and confidential."
    )

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def effective_vision_model(self) -> str:
        return self.llm_vision_model or self.llm_model

    @property
    def push_configured(self) -> bool:
        return bool(self.vapid_public_key and self.vapid_private_key)

    @property
    def is_sqlite(self) -> bool:
        return self.database_url.startswith("sqlite")


@lru_cache
def get_settings() -> Settings:
    return Settings()
