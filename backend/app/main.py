import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

import app.models  # noqa: F401  (registers tables on Base.metadata)
from app.api.router import api_router
from app.config import DEFAULT_DEV_SECRET, get_settings
from app.database.base import Base
from app.database.session import engine
from app.utils.errors import register_error_handlers

logging.basicConfig(level=logging.INFO)


@asynccontextmanager
async def lifespan(_: FastAPI):
    s = get_settings()
    if s.is_production and (s.jwt_secret == DEFAULT_DEV_SECRET or len(s.jwt_secret) < 32):
        raise RuntimeError("JWT_SECRET must be set to a strong random value (32+ chars) in production.")
    # Phase 1 convenience. Phase 9 replaces this with Alembic migrations.
    Base.metadata.create_all(bind=engine)
    yield


def create_app() -> FastAPI:
    s = get_settings()
    app = FastAPI(title=f"{s.app_name} API", version="0.1.0", lifespan=lifespan,
                  description="Cook Smart. Eat Better.")
    app.add_middleware(
        CORSMiddleware, allow_origins=s.cors_origin_list, allow_methods=["*"], allow_headers=["*"],
    )
    register_error_handlers(app)
    app.include_router(api_router)
    return app


app = create_app()
