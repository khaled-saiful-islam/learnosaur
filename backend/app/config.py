"""Settings come from the environment. The server refuses to start if one is missing or unsafe."""

from typing import Literal, Self

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings

DEVELOPMENT_KEY_PREFIX = "only-for-"


class Settings(BaseSettings):
    # No default: forgetting it on a real server must not switch the safety rules off.
    environment: Literal["development", "production"]
    database_url: str
    secret_key: str = Field(min_length=32, repr=False)
    cookie_secure: bool = True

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
