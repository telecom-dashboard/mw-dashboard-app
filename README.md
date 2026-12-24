# MW Dashboard App

Centralized Microwave (MW) Operations Dashboard and **1-Click Site Issue Checker** built with FastAPI, PostgreSQL 16, React 19 (Vite + Tailwind CSS), and Nginx — deployed on a Windows 10 host via **WSL2 Ubuntu + Docker Compose** for a 10-person engineering team.

## Key Features

- **1-Click Site Issue Checker (Search Page)**: `/admin/site-issue-check` and `/client/site-issue-check` — enter any Site ID to check all 5 MW trackers simultaneously (Weekly Utilization shows `>=70%` / reported issues only) with instant color-coded verdicts (`ACTIVE ISSUE FOUND`, `HIGH UTILIZATION WARNING`, `NO ACTIVE ISSUE`, `SITE NOT FOUND`).
- **MW Link Utilization Check Page (All Links + Vendor Breakdown)**: `/admin/utilization-check` and `/client/utilization-check` — search and filter all MW radio links (both over-utilized `>=70%` and under-utilized `<70%`) from the Weekly Utilization Report alongside High Utilization Tracker matches, with **clickable KPI & Vendor-wise `80% – 90%` and `>90%` cards** that filter and scroll directly to the matching table rows.
- **Protection Links & POP-to-POP Topology Page**: `/admin/protection-links` and `/client/protection-links` — 1-click read-only check of whether any Site ID or Link ID is on a MW protection path (`ON PROTECTION PATH — ALL WORKING`, `ON PROTECTION PATH — MW ISSUE FOUND`, `NOT ON PROTECTION PATH`), featuring a 4-card KPI summary (with multi-route shared link count) and a prominent 2-tab view switcher:
  - **`POP-to-POP Topology`** *(Default)*: **`POP-to-POP Route Hop Summary`** arrow-chained table (`SVLAN` | `POP to POP Paths` | `Hops (MW Link A-B)` | `Hops / Status`) paired with an interactive `@xyflow/react` topology (Smart Anchor-Centered Auto-Layout, draggable nodes, `Reset Layout`, `Compact Labels` / `Full Link Labels`, matched-route dropdown, and click-to-inspect multi-route side panel).
  - **`By Link ID (Excel Table)`**: Original 16-column Excel-style spreadsheet table preserving Excel hop order with vertically merged `SVLAN` cells.
- **Dedicated Admin Tracker Upload Page**: `/admin/site-issue-upload` — upload updated `.xlsx` trackers directly to PostgreSQL (full-replace per tracker table) without opening Excel, with tabbed live previews and filters:
  1. **MW Issue Tracker** (`Issue Tracker` sheet)
  2. **MW RSL Issue Tracker** (`Details` sheet — 19 columns)
  3. **High Utilization Tracker** (`High Utilized Link` sheet — 20 columns)
  4. **MW Weekly Utilization Report** (`MW Radio Link Utilization` sheet — all radio links)
  5. **MW Protection Tracker** (`MW Protection Link Status` sheet — 16 columns with merged `SVLAN` forward-fill)
- **Network Ops Modules**: Microwave Link Budgets (Upsert by `LinkID` on Excel import), Site Connectivity, Site Dependency, **Link Level (with Live ICMP Ping & Diagnostic Statuses)**, Client Page Builder, Role-Based Users (`admin` / `client`), and Audit Logs. *(Standalone Topology placeholder page has been removed.)*

## Repo Layout

- `backend/` — FastAPI + SQLAlchemy (pooled) + OpenPyXL API, non-root Docker image (`backend/Dockerfile` with `iputils-ping` and Singapore Debian mirror `mirror.sg.gs`), and startup entrypoint (`backend/docker-entrypoint.sh`).
- `frontend/` — React 19 + Vite + Tailwind CSS SPA, Docker build (`frontend/Dockerfile`), and hardened Nginx config (`frontend/nginx.docker.conf` with `gzip`, asset caching, security headers, and `50MB` Excel upload limit).
- `docker-compose.yml` — 3-container stack (`mw-dashboard-db`, `mw-dashboard-backend`, `mw-dashboard-frontend`) with persistent PostgreSQL volume (`mw_dashboard_postgres_data`), `net.ipv4.ping_group_range` sysctl for non-root ICMP ping, healthchecks, container log rotation (`10m` x 3), RAM limits (`db: 2g`, `backend: 2g`, `frontend: 256m`), and `restart: unless-stopped`.
- `deploy/windows/` — Windows 10 WSL2 Ubuntu auto-recovery script (`start_wsl_docker.ps1`, PowerShell `eth0` IPv4 detection + hidden WSL2 keep-alive + log rotation) and verified daily compressed PostgreSQL backup script (`backup_db.ps1`, `pg_dump -Fc` + `pg_restore --list`).
- `docs/` — Step-by-step Burmese Deployment, Network & Ping Architecture, Power-Off Auto-Recovery, and User/Admin guides.

## Architecture (Docker Compose on Windows 10 WSL2 Ubuntu)

- `/` serves the React SPA static build from `mw-dashboard-frontend` (Nginx on port `8080`).
- `/api/` reverse-proxies to `mw-dashboard-backend` (FastAPI/Uvicorn on internal port `8000`, non-root `appuser`, production Swagger disabled, DB-backed `/api/health`, and `GET /api/tools/ping` for live microwave site reachability checks).
- `mw-dashboard-db` (PostgreSQL `16-alpine`) stores all application and tracker records in `mw_dashboard_postgres_data`.
- Windows `netsh interface portproxy` + Firewall TCP `8080` exposes the dashboard to the LAN team at `192.168.100.100:8080`.
- Docker Engine uses custom subnets (`bip: 192.168.240.1/24`, `default-address-pools: 192.168.244.0/22` size `/24`) in `/etc/docker/daemon.json` so it never collides with telecom management IPs in `172.17.0.0/16`.

## Quick Deploy & Update (WSL2 Ubuntu)

```bash
cd /mnt/d/HZ/issue_db/mw-dashboard-app
git pull origin main
docker compose up -d --build
```

*(Note: GitHub Actions and legacy AWS `deploy.sh`/`start.sh` scripts have been removed; deployments run via Docker Compose on Windows 10 WSL2 Ubuntu or local/cloud Linux hosts using `backend/.env.production.example` and `deploy/init_local_postgres.sh` if needed.)*

## Related Docs

- [docs/DEPLOYMENT_GUIDE.md](./docs/DEPLOYMENT_GUIDE.md) — Windows 10 WSL2 Ubuntu + Docker Deployment, Backup & Auto-Recovery Guide (Burmese)
- [docs/NETWORK_AND_PING_ARCHITECTURE.md](./docs/NETWORK_AND_PING_ARCHITECTURE.md) — Network Topology, Custom Docker Subnet (`172.17.0.0/16` Fix), WSL2 DNS & Link Level Ping Guide (Burmese)
- [docs/SITE_ISSUE_CHECKER_GUIDE.md](./docs/SITE_ISSUE_CHECKER_GUIDE.md) — 1-Click MW Site Issue Checker, Utilization Check & 5-Tracker Upload Guide (Burmese)
- [backend/README.md](./backend/README.md) — FastAPI Backend, Hardening, Ping API & Tracker Tables Reference
- [frontend/README.md](./frontend/README.md) — React Frontend & Pages Reference
- [deploy/README.md](./deploy/README.md) — Windows 10 WSL2 Automation, Host Network & Verified Backup Scripts Reference
