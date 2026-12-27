"""The Learnosaur server."""

import asyncio
import logging
from typing import Literal

from fastapi import FastAPI, Response, status
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.accounts.routes import router as accounts
from app.db import Database
from app.errors import add_error_replies

logger = logging.getLogger(__name__)

DATABASE_REPLY_SECONDS = 3.0

app = FastAPI(title="Learnosaur", openapi_url="/api/openapi.json", docs_url="/api/docs")
add_error_replies(app)
app.include_router(accounts)


class Health(BaseModel):
    status: Literal["ok", "error"]
    database: Literal["ok", "unreachable"]


@app.get("/api/health")
async def health(db: Database, response: Response) -> Health:
    try:
        async with asyncio.timeout(DATABASE_REPLY_SECONDS):
            await db.execute(text("select 1"))
    except (SQLAlchemyError, OSError):  # A timeout is an OSError too.
        logger.exception("The database can't be reached")
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
        return Health(status="error", database="unreachable")
    return Health(status="ok", database="ok")
