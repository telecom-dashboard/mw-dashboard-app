from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from app.core.config import settings
from app.core.database import Base, engine
from app.db import base  # noqa: F401
from app.db.indexes import ensure_performance_indexes
from app.routers import (
    auth,
    audit_logs,
    tools,
    microwave_link_budgets,
    mw_total_links,
    mw_link_summaries,
    master_upload,
    client_pages,
    site_dependencies,
    site_connectivity,
    link_level,
    users,
    site_issue_check,
)

API_PREFIX = "/api"
IS_PRODUCTION = settings.app_env.strip().lower() == "production"

app = FastAPI(
    title="Network Ops Dashboard API",
    docs_url=None if IS_PRODUCTION else "/docs",
    redoc_url=None if IS_PRODUCTION else "/redoc",
    openapi_url=None if IS_PRODUCTION else "/openapi.json",
)


@app.on_event("startup")
def _ensure_indexes_on_startup():
    Base.metadata.create_all(bind=engine)
    ensure_performance_indexes(engine)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix=API_PREFIX)
app.include_router(audit_logs.router, prefix=API_PREFIX)
app.include_router(tools.router, prefix=API_PREFIX)
app.include_router(microwave_link_budgets.router, prefix=API_PREFIX)
app.include_router(mw_total_links.router, prefix=API_PREFIX)
app.include_router(mw_link_summaries.router, prefix=API_PREFIX)
app.include_router(master_upload.router, prefix=API_PREFIX)
app.include_router(client_pages.router, prefix=API_PREFIX)
app.include_router(site_dependencies.router, prefix=API_PREFIX)
app.include_router(site_connectivity.router, prefix=API_PREFIX)
app.include_router(link_level.router, prefix=API_PREFIX)
app.include_router(users.router, prefix=API_PREFIX)
app.include_router(site_issue_check.router, prefix=API_PREFIX)


@app.get("/")
@app.get(API_PREFIX)
def root():
    return {
        "message": "Network Ops Dashboard backend is running",
        "environment": settings.app_env,
    }


@app.get("/health")
@app.get(f"{API_PREFIX}/health")
def health():
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return {
            "status": "ok",
            "database": "ok",
            "environment": settings.app_env,
        }
    except Exception:
        return JSONResponse(
            status_code=503,
            content={
                "status": "degraded",
                "database": "unreachable",
                "environment": settings.app_env,
            },
        )
