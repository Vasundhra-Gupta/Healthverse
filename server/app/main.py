"""FastAPI entry point: app, CORS, exception handlers, routers, tables."""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import get_settings
from .database import Base, engine
from .errors import DomainError, domain_error_handler

# Import routers first so their models get registered with Base
from .routers import auth, documents, chat, meals, checkins, progress, loop, coach, insights

settings = get_settings()

app = FastAPI(title="HealthVerse API", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_methods=["*"],
    allow_headers=["*"],
    allow_credentials=False,
)
app.add_exception_handler(DomainError, domain_error_handler)


# Create tables after model imports
Base.metadata.create_all(bind=engine)


@app.get("/api/health")
def health():
    return {"status": "ok", "version": app.version}


for r in (auth, documents, chat, meals, checkins, progress, loop, coach, insights):
    app.include_router(r.router, prefix="/api")