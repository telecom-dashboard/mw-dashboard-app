# Backend

FastAPI + SQLAlchemy + PostgreSQL backend for the MW Dashboard App, 5-Tracker 1-Click Site Issue Checker, and MW Link Utilization Check.

## Stack

- FastAPI & Uvicorn
- SQLAlchemy 2.x + `psycopg2-binary` (PostgreSQL 16)
- Pydantic / `pydantic-settings` + `email-validator`
- OpenPyXL / Pandas for streaming Excel (`.xlsx`) ingestion

## App Structure

- `app/main.py` — FastAPI app entrypoint and router registration under `/api`.
- `app/core/` — Runtime config (`config.py`), database engine (`database.py`), and JWT/bcrypt security helpers (`security.py`).
- `app/models/` — SQLAlchemy models, including `site_issue_tracker.py` for the 5 MW tracker tables and import batch metadata.
- `app/utils/site_issue_parser.py` — Excel parsers, site-ID token extractor (`extract_site_tokens`), and status normalizers for all 5 trackers.
- `app/routers/` — API route handlers (`auth`, `users`, `tools`, `microwave_link_budgets`, `site_connectivity`, `site_dependencies`, `client_pages`, `link_level`, `site_issue_check`).
- `app/db/base.py` — Central model registry used by `Base.metadata.create_all(bind=engine)`.
- `Dockerfile` & `docker-entrypoint.sh` — Container build and startup bootstrap (auto-creates new tables and seeds initial admin user).

## Site Issue Checker & Utilization Tables & Endpoints

Tables registered in `app/db/base.py` (auto-created on container startup without wiping existing data):

- `tracker_import_batches` — Tracks filename, sheet name, row counts, uploader, and timestamp per tracker.
- `mw_issue_tracker_records` — **1. MW Issue Tracker** (`Issue Tracker` sheet).
- `mw_rsl_tracker_records` — **2. MW RSL Issue Tracker** (`Details` sheet, 19 columns).
- `mw_high_utilization_records` — **3. High Utilization Tracker** (`High Utilized Link` sheet, 20 columns).
- `mw_utilization_records` — **4. MW Weekly Utilization Report** (`MW Radio Link Utilization` sheet, all links: over `>=70%` and under `<70%`).
- `mw_protection_tracker_records` — **5. MW Protection Tracker** (`MW Protection Link Status` sheet, 16 columns, with merged `SVLAN` forward-fill).

Endpoints under `/api/site-issue-check`:

- `GET /status` — Database record counts and last import timestamps for all 5 trackers.
- `GET /lookup?site_id=<SITE_ID>` — 1-Click Site ID lookup across all 5 trackers with verdict (`ISSUE`, `WARNING`, `OK`, `NOT_FOUND`). For `weekly_utilization`, returns **only** over-utilized (`>=70%`) or reported-issue links.
- `GET /utilization-check?q=&usage_filter=all|over|under|issue&limit=200&offset=0` — Returns all matching radio links (both over-utilized `>=70%` and under-utilized `<70%`) from `mw_utilization_records` plus matching `mw_high_utilization_records` rows.
- `GET /rsl-tracker?q=...` — Filterable 19-column RSL Tracker records.
- `GET /high-utilization?q=...` — Filterable 20-column High Utilization records.
- `GET /protection-tracker?q=...` — Filterable 16-column MW Protection records.
- `POST /import/{tracker_type}` — Admin-only `.xlsx` upload (`issue_tracker`, `rsl_tracker`, `high_utilization`, `weekly_utilization`, `protection_tracker`).

## Important Runtime Rules

- **Email validation**: Pydantic `EmailStr` rejects `.local` domains. Always use a valid `.com` domain (e.g. `admin@telecom.com`) for `SEED_ADMIN_EMAIL` and created user accounts.
- **`.env` line endings**: When running inside WSL2 Ubuntu, strip Windows CRLF line endings with `sed -i 's/\r$//' .env`.
- **Docker rebuild**: Run `docker compose up -d --build` from the repo root to rebuild backend changes; `docker-entrypoint.sh` automatically creates any new SQLAlchemy tables on startup.
