"""
Application lifecycle hooks.
"""
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.models.base import create_default_admin, init_db


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Manage application startup and shutdown."""
    await startup_event()
    yield
    await shutdown_event()


async def startup_event():
    """Initialize database state before serving requests."""
    print("[START] Starting SkillHub API...")

    applied = init_db()
    if applied['columns'] or applied['indexes']:
        print(f"[START] Schema sync applied {len(applied['columns'])} columns and {len(applied['indexes'])} indexes")
        for item in applied['columns']:
            print(f"[START] Added column: {item}")
        for item in applied['indexes']:
            print(f"[START] Added index: {item}")
    else:
        print("[START] Schema already up to date")

    create_default_admin()

    print("[START] Application started successfully")


async def shutdown_event():
    """Release lifecycle resources on shutdown."""
    print("[STOP] Shutting down application...")
    print("[STOP] Application stopped")
