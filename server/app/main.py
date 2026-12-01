"""FastAPI entry point: app, CORS, exception handlers, routers, tables."""
import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import get_settings
from .database import Base, engine
from .errors import DomainError, domain_error_handler

# Import routers first so their models get registered with Base
from .routers import (
    auth, chat, checkins, coach, demo, documents, foods, insights, loop, meals,
    notifications, progress,
)

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
settings = get_settings()

app = FastAPI(title="HealthVerse API", version="2.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_methods=["*"],
    allow_headers=["*"],
    allow_credentials=False,
)
app.add_exception_handler(DomainError, domain_error_handler)


# Create tables after model imports (new tables are added to an existing DB too)
Base.metadata.create_all(bind=engine)


@app.get("/")
def root():
    return {"name": "HealthVerse API", "version": app.version, "docs": "/docs"}


@app.get("/api/health")
def health():
    return {"status": "ok", "version": app.version}


for r in (auth, documents, chat, meals, foods, checkins, progress, loop, coach,
          insights, notifications, demo):
    app.include_router(r.router, prefix="/api")
