"""The Learnosaur server."""

import asyncio
import logging
from typing import Literal

from fastapi import FastAPI, Response, status
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.access.routes import router as access
from app.accounts.routes import router as accounts
from app.child_area.routes import router as child_area
from app.children.routes import router as children
from app.db import Database
from app.errors import add_error_replies
from app.games.routes import router as games
from app.safety import protect
from app.syllabus.routes import router as syllabus
from app.voice.routes import router as voice

logger = logging.getLogger(__name__)

DATABASE_REPLY_SECONDS = 3.0

app = FastAPI(title="Learnosaur", openapi_url="/api/openapi.json", docs_url="/api/docs")
add_error_replies(app)
app.middleware("http")(protect)
app.include_router(accounts)
app.include_router(access)
app.include_router(children)
app.include_router(games)
app.include_router(child_area)
app.include_router(voice)
app.include_router(syllabus)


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
