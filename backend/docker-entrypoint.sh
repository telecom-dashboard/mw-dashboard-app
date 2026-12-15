#!/bin/sh
set -e

echo "[entrypoint] Ensuring database tables and seeding initial admin user..."
python -c "from app.core.database import Base, engine; import app.db.base; Base.metadata.create_all(bind=engine)"
python -m app.scripts.seed_initial_data || true

echo "[entrypoint] Starting Uvicorn API server..."
exec uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers "${UVICORN_WORKERS:-2}"
