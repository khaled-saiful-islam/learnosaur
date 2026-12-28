"""Settings come from the environment. The server refuses to start if one is missing or unsafe."""

from pathlib import Path
from typing import Literal, Self

from pydantic import Field, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

DEVELOPMENT_KEY_PREFIX = "only-for-"


class Settings(BaseSettings):
    # Error messages would otherwise print the secret key.
    model_config = SettingsConfigDict(hide_input_in_errors=True)

    # No default: forgetting it on a real server must not switch the safety rules off.
    environment: Literal["development", "production"]
    database_url: str
    secret_key: str = Field(min_length=32, repr=False)
    cookie_secure: bool = True

    # Our AI (D-23). Without a key, the device's own voice reads instead.
    ilmu_url: str = "https://api.ilmu.ai/v1"
    ilmu_api_key: SecretStr = SecretStr("")
    sounds_folder: Path = Path("/sounds")

    @model_validator(mode="after")
    def production_is_safe(self) -> Self:
        if self.environment != "production":
            return self
        if self.secret_key.startswith(DEVELOPMENT_KEY_PREFIX):
            raise ValueError("SECRET_KEY is the development one. Set a new random value.")
        if not self.cookie_secure:
            raise ValueError("COOKIE_SECURE must be true in production.")
        return self


settings = Settings()
