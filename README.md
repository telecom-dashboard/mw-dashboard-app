# MW Dashboard App

Centralized Microwave (MW) Operations Dashboard and **1-Click Site Issue Checker** built with FastAPI, PostgreSQL, React (Vite + Tailwind CSS), and Nginx — deployed on a Windows 10 host via **WSL2 Ubuntu + Docker Compose** for a 10-person engineering team.

## Key Features

- **1-Click Site Issue Checker (Search Page)**: `/admin/site-issue-check` and `/client/site-issue-check` — enter any Site ID to check all 5 MW trackers simultaneously (Weekly Utilization shows `>=70%` / reported issues only) with instant color-coded verdicts (`ACTIVE ISSUE FOUND`, `HIGH UTILIZATION WARNING`, `NO ACTIVE ISSUE`, `SITE NOT FOUND`).
- **MW Link Utilization Check Page (All Links)**: `/admin/utilization-check` and `/client/utilization-check` — search and filter all MW radio links (both over-utilized `>=70%` and under-utilized `<70%`) from the Weekly Utilization Report alongside High Utilization Tracker matches.
- **Dedicated Admin Tracker Upload Page**: `/admin/site-issue-upload` — upload updated `.xlsx` trackers directly to PostgreSQL without opening Excel, with tabbed live previews and filters:
  1. **MW Issue Tracker** (`Issue Tracker` sheet)
  2. **MW RSL Issue Tracker** (`Details` sheet — 19 columns)
  3. **High Utilization Tracker** (`High Utilized Link` sheet — 20 columns)
  4. **MW Weekly Utilization Report** (`MW Radio Link Utilization` sheet — all radio links)
  5. **MW Protection Tracker** (`MW Protection Link Status` sheet — 16 columns)
- **Network Ops Modules**: Topology, Microwave Link Budgets, Site Connectivity, Site Dependency, Link Level, Client Page Builder, Role-Based Users (`admin` / `client`), and Audit Logs.

## Repo Layout

- `backend/` — FastAPI + SQLAlchemy + OpenPyXL API, Docker image (`backend/Dockerfile`), and startup entrypoint (`backend/docker-entrypoint.sh`).
- `frontend/` — React 19 + Vite + Tailwind CSS SPA, Docker build (`frontend/Dockerfile`), and Nginx reverse-proxy config (`frontend/nginx.docker.conf`, `50MB` Excel upload limit).
- `docker-compose.yml` — 3-container stack (`mw-dashboard-db`, `mw-dashboard-backend`, `mw-dashboard-frontend`) with persistent PostgreSQL volume (`mw_dashboard_postgres_data`) and `restart: unless-stopped`.
- `deploy/windows/` — Windows 10 WSL2 Ubuntu auto-recovery script (`start_wsl_docker.ps1`) and daily PostgreSQL backup script (`backup_db.ps1`).
- `docs/` — Step-by-step Burmese Deployment, Power-Off Auto-Recovery, and User/Admin guides.

## Architecture (Docker Compose on Windows 10 WSL2 Ubuntu)

- `/` serves the React SPA static build from `mw-dashboard-frontend` (Nginx on port `8080`).
- `/api/` reverse-proxies to `mw-dashboard-backend` (FastAPI/Uvicorn on internal port `8000`).
- `mw-dashboard-db` (PostgreSQL `16-alpine`) stores all application and tracker records in `mw_dashboard_postgres_data`.
- Windows `netsh interface portproxy` + Firewall TCP `8080` exposes the dashboard to the LAN team at `192.168.100.100:8080`.

## Quick Deploy & Update (WSL2 Ubuntu)

```bash
cd /mnt/d/HZ/issue_db/mw-dashboard-app
git pull origin main
docker compose up -d --build
```

*(Note: GitHub Actions workflow has been removed; deployments and updates are managed directly on the Windows 10 WSL2 Ubuntu host.)*

## Related Docs

- [docs/DEPLOYMENT_GUIDE.md](./docs/DEPLOYMENT_GUIDE.md) — Windows 10 WSL2 Ubuntu + Docker Deployment & Auto-Recovery Guide (Burmese)
- [docs/SITE_ISSUE_CHECKER_GUIDE.md](./docs/SITE_ISSUE_CHECKER_GUIDE.md) — 1-Click MW Site Issue Checker & 4-Tracker Upload Guide (Burmese)
- [backend/README.md](./backend/README.md) — FastAPI Backend & Tracker Tables Reference
- [frontend/README.md](./frontend/README.md) — React Frontend & Separate Search/Upload Pages Reference
- [deploy/README.md](./deploy/README.md) — Windows 10 WSL2 Automation & Backup Scripts Reference
