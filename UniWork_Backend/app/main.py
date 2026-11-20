from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from app.core.config import settings
from app.db.session import Base, engine
from app.db import base  # noqa: F401 — import models so metadata registers them
from app.api.router import api_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Convenient for a local MVP. Use Alembic migrations in production.
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title=settings.app_name,
    description="UniWork — students and companies micro-task marketplace API.",
    version="0.1.0",
    lifespan=lifespan,
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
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
