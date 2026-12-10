from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.core.config import settings
from app.db.session import engine
from app.db import base  # noqa: F401 — import models so relationships resolve
from app.api.router import api_router

# The schema is managed by Alembic (`alembic upgrade head`), not created at startup.
app = FastAPI(
    title=settings.app_name,
    description="UniWork — students and companies micro-task marketplace API.",
    version="0.1.0",
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    # Browsers hide non-safelisted response headers from cross-origin JS.
    # The frontend reads Retry-After on 429 to show how long to wait.
    expose_headers=["Retry-After"],
)

app.include_router(api_router, prefix=settings.api_v1_prefix)


@app.get("/", tags=["System"])
def root():
    return {
        "name": settings.app_name,
        "status": "running",
        "docs": "/docs",
        "api_prefix": settings.api_v1_prefix,
    }


@app.get("/health", tags=["System"])
def health():
    with engine.connect() as connection:
        connection.execute(text("SELECT 1"))
    return {"status": "ok", "database": "connected"}
