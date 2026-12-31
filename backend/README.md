# Backend

FastAPI + SQLAlchemy + PostgreSQL 16 backend for the MW Dashboard App, Link Level Live Ping / 1-Click Path Trace + Shared History, Cross-Tracker Protection Impact Lookup, 5-Tracker 1-Click Site Issue Checker (with Upload Diff Preview), Protection Links, and MW Link Utilization Check.

## Stack

- FastAPI & Uvicorn (`--workers 2`)
- SQLAlchemy 2.x (connection pooled: `pool_size=5`, `max_overflow=10`, `pool_recycle=1800`, `pool_pre_ping=True`) + `psycopg2-binary`
- Pydantic / `pydantic-settings` + `email-validator`
- OpenPyXL / Pandas for streaming Excel (`.xlsx`) ingestion

## App Structure

- `app/main.py` — FastAPI app entrypoint, router registration under `/api`, startup index bootstrap (`ensure_performance_indexes(engine)`), production Swagger/ReDoc disable (`APP_ENV=production`), and DB-verified `/api/health` (`SELECT 1`, returns `503` if PostgreSQL is unreachable).
- `app/core/` — Runtime config (`config.py` with fail-fast production secret validation & URL-encoded DB credentials), pooled database engine (`database.py`), and JWT/bcrypt security helpers (`security.py`).
- `app/db/base.py` & `app/db/indexes.py` — Central model registry used by `docker-entrypoint.sh` (`Base.metadata.create_all(bind=engine)`) and idempotent `CREATE INDEX IF NOT EXISTS` performance indexes + `mw_total_links.protocol` schema/backfill checks across connectivity, link summary, total link, utilization, protection, and ping history tables.
- `app/models/` — SQLAlchemy models, including `mw_link_summary.py` (`mw_link_summaries`, 60 cols), `mw_total_link.py` (`mw_total_links`, 15 cols + `protocol`), `site_connectivity.py`, `site_dependency.py`, `site_issue_tracker.py` (5 MW tracker tables + import batch metadata), and `ping_trace_history.py` (`ping_trace_history` table shared across Uvicorn workers).
- `app/services/` — Modularized business & caching layer:
  - `master_upload_service.py` — Raw Excel parser & atomic sync engine for `MW Level report` (`Link summary` 60-col, `Site connectivity` auto-unpivot, `Link Level` Section Fiber extraction, `Dependent site`) and `MW Total Link` (`Total Link` 15-col + `Protocol` auto-derive), with dry-run diff preview.
  - `site_issue_serializers.py` — Serializers for all 5 tracker record models.
  - `site_issue_cache.py` — Thread-safe TTL caches (30s `/status` cache, 60s protection-impact index cache with `invalidate_tracker_caches()` on upload) and `get_protection_impact_for_sites(db, site_ids)`.
  - `tracker_diff_service.py` — Dry-run Excel upload diff engine (`compute_tracker_diff_preview`) calculating row deltas, active deltas, new critical items (`>90%` utilization / new open issues), and validation warnings.
- `app/utils/` — `mw_link_summary_column_map.py` (exact 60-col map), `mw_total_link_column_map.py` (15-col map + `derive_protocol_from_sitea`), `site_issue_parser.py` (5-tracker Excel parsers & token extractor), and `audit.py`.
- `app/routers/` — API route handlers (`audit_logs`, `auth`, `users`, `tools`, `master_upload`, `mw_link_summaries`, `mw_total_links`, `microwave_link_budgets`, `site_connectivity`, `site_dependencies`, `client_pages`, `link_level`, `site_issue_check`).
- `Dockerfile` & `docker-entrypoint.sh` — Non-root (`appuser`) container build installing `libpq5`, `curl`, and `iputils-ping` via Singapore Debian mirror (`ARG APT_MIRROR=https://mirror.sg.gs`, `Acquire::ForceIPv4=true` to bypass Fastly CDN blocks), plus startup bootstrap (auto-creates new tables before Uvicorn workers fork, avoiding multi-worker DDL race conditions, and seeds initial admin user).

## Master Network Upload & Network Data APIs

- **One-Click Master Upload (`app/routers/master_upload.py`)**:
  - `GET /api/master-upload/status` — Live row counts and `last_updated` timestamps for `mw_link_summaries`, `mw_total_links` (with `https_count`), `site_connectivity` (with `section_fiber_count`), and `site_dependencies`.
  - `POST /api/master-upload/preview` — Dry-run diff preview (`Current`, `Incoming`, `New Keys`, `Removed Keys`, Section Fiber samples, Status & HTTPS/HTTP breakdowns) for `mw_level_file` and/or `mw_total_link_file`.
  - `POST /api/master-upload/apply` — Atomic one-click bulk sync for `MW Level report` and/or `MW Total Link` with `master_upload` audit logging.
- **Link Summary (`app/routers/mw_link_summaries.py`)**: `/api/mw-link-summaries` — Full CRUD, `status`/`vendor`/`media_type` filters (including `Dismantled`), `/summary` KPIs, Excel export/template, and 60-column `Link summary` bulk import.
- **MW Total Link (`app/routers/mw_total_links.py`)**: `/api/mw-total-links` — Full CRUD, `vendor`/`link_type`/`protocol` filters, `/summary` KPIs, Excel export/template, and `Total Link` bulk import with auto-derived `Protocol` (`https` vs `http`).
- **Site Connectivity (`app/routers/site_connectivity.py`)**: `POST /api/site-connectivity/import` — Accepts both already-unpivoted templates and raw `MW Level report` Excel files (auto-detecting `"Site connectivity"` sheet, auto-unpivoting `1st Site`..`40th Site`, and extracting `"Section Fiber"` hops from `"Link Level"` sheet when present).
- **Site Dependency (`app/routers/site_dependencies.py`)**: `POST /api/site-dependencies/import/excel` — Accepts raw `MW Level report` Excel files directly (auto-detecting `"Dependent site"` sheet, keeping the 5 columns `Site ID`, `FE`, `Site existed or not in MW Protection Path`, `Child Site ID`, `POP Site`, ignoring extra columns, and running fast atomic full-replace sync).

## Link Level & Live Ping / Path Trace APIs

### Link Level (`app/routers/link_level.py`)
- `GET /api/link-level?search=` — Returns active `site_connectivity` rows live-joined with `mw_link_summaries` (fallback to `microwave_link_budgets`) and `mw_total_links` (`SiteA Link Availability PORT`, `SiteA IP`, `Protocol`, plus `tl_by_site` site-level IP fallback for Section Fiber / POP devices), tags `Section Fiber` and `Section Fiber | <Vendor>` rows, and appends standalone **Single POP** devices from `mw_total_links` so every node (including POP & Single POP nodes) supports Ping, Login, IP Info, and IP search.
- `GET /api/link-level/view/{link_id}` — Returns full 40+ field Link Summary / Link Budget metadata joined with `mw_total_links` IP & Port details for the Link Detail and NE/FE IP modals.

### Live Ping, 1-Click Path Trace & Shared History (`app/routers/tools.py`)
- `GET /api/tools/ping?host=<IP_OR_HOST>&site_id=<OPTIONAL>` — Authenticated endpoint (`admin` or `client`) used to ping individual microwave site IPs directly from the backend container and log results to `ping_trace_history`.
  - Validates IPv4/IPv6/hostname inputs (`_validate_target`), enforces per-packet (`-W 2` on Linux) and 15-second process timeouts, catches `FileNotFoundError` / `TimeoutExpired` / `OSError` cleanly without HTTP `500`, and classifies ICMP responses into structured `status_code`, `status_label`, and `error_message` fields (`Reachable`, `Reachable (Packet Loss)`, `Request Timed Out`, `TTL Expired`, `Destination Host Unreachable`, `Destination Net Unreachable`, `Destination Unreachable`, `Unknown Host`, `Permission Denied`, `Ping Unavailable`).
- `POST /api/tools/ping-path` — Parallel multi-hop path trace endpoint used by **1-Click Path Trace** on the Link Level page.
  - Accepts ordered hop nodes (`node_id`, `site_id`, `ip`, `is_pop`) plus `force_refresh` flag.
  - Pings all unique pingable hop IPs concurrently with a 30-second TTL cache, identifies `last_reachable` and `first_unreachable`, marks `is_break_point`, attaches cross-tracker `protection_impact` for break/target sites, logs to `ping_trace_history`, and returns `summary_status` (`break_detected`, `all_reachable`, `all_unreachable`, `no_pingable_ips`).
- `GET /api/tools/history?limit=50` — Returns recent team-wide ping & path trace checks from PostgreSQL (`ping_trace_history`, auto-pruned to latest 250 rows) plus `flapping_targets` detected over a rolling 30-minute window.
- `DELETE /api/tools/history` — Admin-only endpoint to clear the ping/trace history log.
- Requires `sysctls: net.ipv4.ping_group_range: "0 2147483647"` in `docker-compose.yml` so non-root `appuser` can send ICMP echo requests.

## Site Issue Checker & Utilization Tables & Endpoints

Tables registered in `app/db/base.py` (auto-created on container startup without wiping existing data):

- `tracker_import_batches` — Tracks filename, sheet name, row counts, uploader, and timestamp per tracker.
- `mw_issue_tracker_records` — **1. MW Issue Tracker** (`Issue Tracker` sheet).
- `mw_rsl_tracker_records` — **2. MW RSL Issue Tracker** (`Details` sheet, 19 columns).
- `mw_high_utilization_records` — **3. High Utilization Tracker** (`High Utilized Link` sheet, 20 columns).
- `mw_utilization_records` — **4. MW Weekly Utilization Report** (`MW Radio Link Utilization` sheet, all links: over `>=70%` and under `<70%`).
- `mw_protection_tracker_records` — **5. MW Protection Tracker** (`MW Protection Link Status` sheet, 16 columns, with merged `SVLAN` forward-fill).
- `ping_trace_history` — Shared team-wide live Ping & Path Trace audit/history log with flapping detection support.

Endpoints under `/api/site-issue-check`:

- `GET /status?force_refresh=false` — Database record counts and last import timestamps for all 5 trackers (5 single-query conditional aggregates + 30s TTL cache).
- `GET /lookup?site_id=<SITE_ID>` — 1-Click Site ID lookup across all 5 trackers with verdict (`ISSUE`, `WARNING`, `OK`, `NOT_FOUND`) and `protection_impact` metadata. For `weekly_utilization`, returns **only** over-utilized (`>=70%`) or reported-issue links.
- `GET /utilization-check?q=&usage_filter=all|over|under|issue|80_90|gt_90&vendor=&limit=200&offset=0` — Returns all matching radio links (over `>=70%`, `80%–90%`, `>90%`, under `<70%`, or reported issues) from `mw_utilization_records` (single-query KPI aggregation), **vendor-wise `80_90` and `gt_90` breakdown counts**, plus matching `mw_high_utilization_records` rows.
- `GET /protection-check?q=&status_filter=all|issue|working|mw_down&svlan=&limit=500&offset=0` — Dedicated read-only Protection Links & POP-to-POP Topology endpoint returning 1-click protection verdict (`ON_PROTECTION_OK`, `ON_PROTECTION_ISSUE`, `NOT_ON_PROTECTION`), 4-card KPI summary (`total_links`, `total_routes`, `active_issues`, `working_links`, `shared_links_count`), query/status-scoped `routes_list`, Excel-ordered `records` with multi-route convergence metadata (`routes_on_link`, `route_count_on_link`, `is_mw_issue`), and complete POP-to-POP hop chains in `topology_records`.
- `GET /rsl-tracker?q=...` — Filterable 19-column RSL Tracker records.
- `GET /high-utilization?q=...` — Filterable 20-column High Utilization records.
- `GET /protection-tracker?q=...` — Filterable 16-column MW Protection records.
- `POST /import/{tracker_type}/preview` — Admin-only dry-run diff preview returning row-count deltas, active deltas, new critical items, and validation warnings before writing to PostgreSQL.
- `POST /import/{tracker_type}` — Admin-only `.xlsx` upload (`issue_tracker`, `rsl_tracker`, `high_utilization`, `weekly_utilization`, `protection_tracker`). **Full-replace** per tracker table, returns `diff_summary`, and calls `invalidate_tracker_caches()`.

### Import Behavior Note
- **5 Excel Trackers (`/api/site-issue-check/import/{tracker_type}`)**: Replaces all rows in the uploaded tracker's table only (other trackers and Link Budgets are untouched).
- **Microwave Link Budgets (`/api/microwave-link-budgets/import/excel`)**: Upserts by `LinkID` — existing matching `LinkID` rows are overwritten with Excel values (including blank cells), new `LinkID` rows are inserted, and `LinkID` rows omitted from Excel are preserved.

## Important Runtime Rules

- **Production Secret Guard**: When `APP_ENV=production`, startup fails fast if `SECRET_KEY` is missing/`<16` chars (32+ chars recommended) or if `DB_PASSWORD` / `DATABASE_URL` is empty.
- **Environment Template**: Use `backend/.env.production.example` as the generic Docker Compose / Linux `.env` template (legacy AWS Parameter Store / EC2 references removed).
- **Email validation**: Pydantic `EmailStr` rejects `.local` domains. Always use a valid `.com` domain (e.g. `admin@telecom.com`) for `SEED_ADMIN_EMAIL` and created user accounts.
- **`.env` line endings**: When running inside WSL2 Ubuntu, strip Windows CRLF line endings with `sed -i 's/\r$//' .env`.
- **Docker rebuild**: Run `docker compose up -d --build` from the repo root to rebuild backend changes; `docker-entrypoint.sh` automatically creates any new SQLAlchemy tables and `app/main.py` ensures performance indexes on startup.
