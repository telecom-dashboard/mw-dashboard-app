# AGENTS.md — MW Dashboard App

Canonical engineering instructions for AI coding agents working on `telecom-dashboard/mw-dashboard-app`.

## Project Overview

- **Purpose**: Microwave (MW) Operations Dashboard, 1-Click Site Issue Checker, MW Link Utilization Check, Link Level Live Ping, and 5-Tracker Excel Upload for a 10-person telecom engineering team.
- **Stack**: FastAPI + SQLAlchemy 2.x + PostgreSQL 16 (`backend/`), React 19 + Vite + Tailwind CSS + Nginx (`frontend/`), deployed via Docker Compose (`docker-compose.yml`).
- **Production Host**: Windows 10 PC (`DESKTOP-EBK9GB0`, 16 GB RAM, LAN `192.168.100.100:8080`) running **WSL2 Ubuntu** (`/mnt/d/HZ/issue_db/mw-dashboard-app`) + **Docker Engine** (no Docker Desktop, no GitHub Actions, no legacy AWS scripts).
- **Local Dev Repo (macOS)**: `/Users/heinzaw/Work/development/issue_db/mw-dashboard-app` (branch `main`).

## Architecture & Network Invariants (Do Not Break)

1. **Non-root Backend + ICMP Ping**:
   - `backend/Dockerfile` runs as non-root `appuser`, installs `libpq5`, `curl`, and `iputils-ping`, and uses Singapore Debian mirror `ARG APT_MIRROR=https://mirror.sg.gs` with `Acquire::ForceIPv4=true` to bypass Fastly CDN (`deb.debian.org` / `151.101.x.x`) blocks.
   - `docker-compose.yml` sets `sysctls: net.ipv4.ping_group_range: "0 2147483647"` on `backend` so `appuser` can send ICMP pings without root escalation.
   - `backend/app/routers/tools.py` (`GET /api/tools/ping`) validates targets (`_validate_target`), uses OS-specific timeout flags (`-W 2` Linux, `-W 2000` macOS, `-w 2000` Windows) + 15s process timeout, never returns HTTP `500` on missing binary/timeout, and classifies outputs into structured `status_code`, `status_label`, and `error_message`.
2. **Custom Docker Subnet (Telecom `172.17.0.0/16` Collision Guard)**:
   - Telecom microwave management IPs live in `172.17.x.x` (e.g., `172.17.40.8`, `172.17.40.47`).
   - Host WSL2 `/etc/docker/daemon.json` must keep `"bip": "192.168.240.1/24"`, `"default-address-pools": [{"base": "192.168.244.0/22", "size": 24}]`, and `"dns": ["8.8.4.4", "8.8.8.8", "1.1.1.1"]`. Never hardcode `172.17.x.x` for Docker bridges.
3. **Production Hardening**:
   - `APP_ENV=production` fails fast if `SECRET_KEY` is missing/`<16` chars (32+ recommended) or `DB_PASSWORD`/`DATABASE_URL` is empty; Swagger/ReDoc are disabled in production.
   - `GET /api/health` executes `SELECT 1` against PostgreSQL and returns `503` if DB is unreachable.
   - SQLAlchemy tables are created once in `backend/docker-entrypoint.sh` before Uvicorn forks (`--workers 2`), avoiding import-time DDL race conditions.
   - `frontend/nginx.docker.conf` keeps `client_max_body_size 50M` (for large `.xlsx` uploads), `gzip`, `/assets/` immutable caching, security headers, and `/nginx-health`.
   - `docker-compose.yml` maintains healthchecks, JSON log rotation (`10m` x 3), `restart: unless-stopped`, and RAM limits (`db: 2g`, `backend: 2g`, `frontend: 256m`).
4. **Data & Domain Rules**:
   - **5 Excel Trackers (`POST /api/site-issue-check/import/{tracker_type}`)**: Full-replace **per tracker table only**:
     1. `issue_tracker` (`mw_issue_tracker_records`, sheet `Issue Tracker`)
     2. `rsl_tracker` (`mw_rsl_tracker_records`, sheet `Details` — **19 exact columns**)
     3. `high_utilization` (`mw_high_utilization_records`, sheet `High Utilized Link` — **20 exact columns**)
     4. `weekly_utilization` (`mw_utilization_records`, sheet `MW Radio Link Utilization` — all links)
     5. `protection_tracker` (`mw_protection_tracker_records`, sheet `MW Protection Link Status` — **16 exact columns**, merged `SVLAN` forward-fill)
   - **Site Issue Check vs. Utilization Check vs. Protection Links**:
     - `/admin/site-issue-check` & `/client/site-issue-check`: Weekly Utilization shows **only** `>=70%` over-utilized or reported-issue links.
     - `/admin/utilization-check` & `/client/utilization-check`: Shows **all** links (`all`, `over`, `80_90`, `gt_90`, `under`, `issue`, `vendor`) with clickable KPI and Vendor-wise `80% – 90%` / `>90%` cards.
     - `/admin/protection-links` & `/client/protection-links` (`ProtectionCheckPage.jsx`, `GET /api/site-issue-check/protection-check`): Read-only Protection Links & POP-to-POP Topology view. **ISIS peering and vendor-wise protection status cards are intentionally excluded.** Default view is **`POP-to-POP Topology`** (`ProtectionRouteSummaryTable.jsx` arrow-chained hop summary + `ProtectionTopologyView.jsx` `@xyflow/react` Smart Anchor-Centered Auto-Layout, draggable nodes, `Reset Layout`, `Compact Labels` toggle, and query/status-scoped route dropdown); second view is **`By Link ID (Excel Table)`** (`ProtectionTrackerTable.jsx`, 16 columns in Excel hop order with merged `SVLAN` `rowSpan`).
   - **Microwave Link Budgets (`/admin/microwave-link-budgets`)**: Excel import **upserts by `LinkID`** (overwrites matching rows, preserves omitted rows).
   - **Removed**: Standalone `/admin/topology` placeholder page and legacy AWS `deploy.sh`/`start.sh` scripts. Do not reintroduce them.
   - **Emails**: Pydantic `EmailStr` rejects `.local` domains; always use `.com` emails (e.g., `admin@telecom.com`).
   - **Windows `.env` CRLF**: Always remind/ensure `sed -i 's/\r$//' .env` in WSL2.
   - **PowerShell `start_wsl_docker.ps1`**: Parse WSL2 `eth0` IPv4 using PowerShell regex on `ip -4 -o addr show dev eth0` (never bash `awk '{print $4}'` inside PowerShell quotes), and keep the hidden `wsl.exe -d Ubuntu -u root -- sleep infinity` keep-alive.

## Security & Editing Rules

- **Never commit secrets** (`.env`, passwords, `SECRET_KEY`, database dumps in `backups/`, or logs).
- Keep all code, comments, identifiers, SQL/API schemas, and shell commands in English.
- When modifying backend models/routers or frontend pages, verify syntax/builds before finishing:
  - Backend syntax check: `python3 -m py_compile backend/app/main.py <changed_files>`
  - Frontend build check: `cd frontend && npm run build`
- Update matching docs whenever architecture, endpoints, tracker columns, or deployment scripts change.

## Documentation & Reusable Workflows

- Deployment & Auto-Recovery: `docs/DEPLOYMENT_GUIDE.md`
- Network Topology, Custom Docker Subnet & Ping Diagnostics: `docs/NETWORK_AND_PING_ARCHITECTURE.md`
- Site Issue Checker & Utilization Guide: `docs/SITE_ISSUE_CHECKER_GUIDE.md`
- Component References: `README.md`, `backend/README.md`, `frontend/README.md`, `deploy/README.md`
- Reusable Agent Skills (`.agents/skills/`):
  - `.agents/skills/mw-tracker-update/SKILL.md` — Checklist for updating/adding Excel tracker schemas, parsers, APIs, and React tables.
  - `.agents/skills/wsl-docker-deploy/SKILL.md` — Checklist for deploying and troubleshooting on the Windows 10 WSL2 Ubuntu + Docker host.
