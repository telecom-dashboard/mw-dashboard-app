# MW Dashboard App

Centralized Microwave (MW) Operations Dashboard, **Link Level Topology + 1-Click Path Trace**, **Live Team Ping/Trace History**, and **1-Click Site Issue Checker** built with FastAPI, PostgreSQL 16, React 19 (Vite + Tailwind CSS v4), and Nginx — deployed on a Windows 10 host via **WSL2 Ubuntu + Docker Compose** for a 10-person engineering team.

## Key Features

- **NOC Command Home (`/admin`), Global Command Palette (`Cmd+K` / `Ctrl+K`) & Night-Shift Dark Mode**:
  - **Command Palette (`Cmd+K` / `Ctrl+K`)**: Press `Cmd+K` (macOS) or `Ctrl+K` (Windows/Linux) from anywhere to jump straight to any Site ID in **Link Level & Trace**, **Site Issue Check**, **Protection Links**, or **Utilization Check**, switch pages, or toggle Day/Night mode.
  - **Global Quick-Search**: Enter any Site ID on `/admin` to jump straight into `/admin/link-level?site=<SITE_ID>&trace=1` with automatic Path Trace and 5-tracker issue lookup.
  - **Live Tracker Database Status Strip**: Instant row counts and last-updated timestamps for all 5 imported trackers (TTL-cached & aggregated in 5 SQL queries).
  - **3-Tier Categorized Sidebar**: Organized into **Operations** (`Dashboard`, `Link Level & Trace`, `Protection Links`, `Utilization Check`, `Site Issue Check`), **Network Data** (`Master Upload`, `Link Summary`, `MW Total Link`, `Site Connectivity`, `Site Dependency`), and **Administration** (`Tracker Upload`, `Client Pages`, `Users`, `Audit Logs`).
  - **Night-Shift Dark Theme & Mobile/Tablet Polish**: Day/Night switch in both Admin and Client headers (persisted in `localStorage`), adapting all surfaces, tables, modals, and ReactFlow canvases while preserving official vendor node colors.
- **One-Click Master Network Upload (`/admin/master-upload`)**:
  - Upload raw **`MW Level report_*.xlsx`** and/or **`MW Total Link *.xlsx`** directly with zero manual Excel prep or Power Query unpivoting, with **Dry-Run Diff Preview** (`POST /api/master-upload/preview`) and atomic **One-Click Sync** (`POST /api/master-upload/apply`):
    - **`MW Level report`**: auto-imports **Link Summary** (`Link summary` sheet — exact 60 columns, including `Dismantled` links, filterable by `Status` and `Vendor` in UI), auto-unpivots **`Site connectivity`** (`1st Site`..`40th Site` → `Child Site connectivity` & `Child Site Name`), extracts **`Section Fiber`** (and downstream MW hops) from the `Link Level` sheet, and syncs **`Dependent site`** (`Site Dependency`).
    - **`MW Total Link`**: imports all 15 master IP/Port/Auto-TT columns from `Total Link` and auto-derives the **`Protocol`** column (`https` if `SiteA Name` contains `NR9120`, `VR4`, `NR8250`, `VR2`, `VR10`, `VR`, `NR9150`, or `NR8120`, else `http`).
- **Link Level & Trace — Unified 1-Search + 2-Tab Workspace (`/admin/link-level`, `/client/link-level`)**:
  - **Unified Search Bar (Site ID, POP, Link ID, or IP) + 2 Tabs**: Search once by Site Name, POP, Link ID, or **IP address** (e.g. `MAW2242`, `MAW2772`, `172.17.61.242`) to inspect both **`Topology & Trace`** and **`Site Issues`** (with live red/amber/green badge count on the tab) without losing canvas zoom/pan or trace badges.
  - **Live SQL Join, Section Fiber & Single POP Support**: `GET /api/link-level` live-joins `site_connectivity` + `mw_link_summaries` (fallback to `microwave_link_budgets`) + `mw_total_links` (using `SiteA Link Availability PORT`, `SiteA IP`, and `Protocol`, plus a site-level `tl_by_site` IP fallback for Section Fiber / POP devices), renders **`Section Fiber`** nodes and dashed links in high-contrast copper-brown (Light `#C55A11` / Dark `#B45309` & `#FB923C`, with an always-visible `Section Fiber` edge label pill & Legend entry), and auto-loads **Single POP** standalone IDU devices so they support Ping, Login, IP Info, and IP search like any other NE.
  - **Cross-Tracker Protection Impact Badge**: Automatically flags when a searched site, traced target, or break-point hop participates in active MW Protection SVLAN routes — surfaced directly in the Link Level toolbar (`Protection: N Routes (SVLAN...) →`), inside both minimized and expanded `TracePathResultCard` views, and in the `Site Issues` verdict banner, linking straight to `/admin/protection-links?q=...` (or `/client/protection-links?q=...`).
  - **1-Click Path Trace (`POST /api/tools/ping-path`)**: Parallel POP-to-Site hop pinging with 30s TTL cache, automatic break-point detection (`✓`, `✕`, `✕ BREAK`, `!`, `?` corner badges), draggable/minimizable bottom-right result card, POP-side downlink IP resolution, and direct 1-click **`Login <LastUp> Downlink (<ip>)`** shortcut.
  - **Live Team Ping/Trace History Drawer (`GET /api/tools/history`)**: PostgreSQL-backed history shared across Uvicorn `--workers 2` (auto-pruned to latest 250 checks) showing who ran each ping/trace, break hop, latency, protection impact, and **30-minute flapping detection** badges with click-to-focus on any target site.
  - **Two Persona View Modes**: **`TX Status`** *(default for Shifting Engineers: `Trace Path` hero button + `Ping | Login | Detail` strip)* and **`RSL / RF`** *(shows `RSL`, `Cap`, `TX Power`, `ATPC`)*, plus `Auto-Trace` on search and hidden-by-default `Legend` toggle.
  - **Smart Multi-IDU Login Picker & ALU Guard**: Single-IP sites open Web Login in 1 click; cascade/multi-IDU sites (including POP sites) open a grouped-by-IP picker (`↓ Downlink → <peer>`, `↑ Uplink ← <parent>`, vendor badge, port, `✕ FACING BREAK` highlight, `[Ping]`, `[Login]`). Browser `Login` is automatically dimmed/disabled for **ALU** equipment (Java app only), while `Ping` remains active.
- **1-Click Site Issue Checker (Standalone Search Page)**: `/admin/site-issue-check` and `/client/site-issue-check` — enter any Site ID (or deep-link via `?site_id=...` / `?site=...`) to check all 5 MW trackers simultaneously (Weekly Utilization shows `>=70%` / reported issues only) with instant color-coded verdicts (`ACTIVE ISSUE FOUND`, `HIGH UTILIZATION WARNING`, `NO ACTIVE ISSUE`, `SITE NOT FOUND`) and clickable Protection Impact Badges.
- **MW Link Utilization Check Page (All Links + Vendor Breakdown)**: `/admin/utilization-check` and `/client/utilization-check` — search and filter all MW radio links (both over-utilized `>=70%` and under-utilized `<70%`) from the Weekly Utilization Report alongside High Utilization Tracker matches, with **clickable KPI & Vendor-wise `80% – 90%` and `>90%` cards** that filter and scroll directly to the matching table rows.
- **Protection Links & POP-to-POP Topology Page**: `/admin/protection-links` and `/client/protection-links` — 1-click read-only check of whether any Site ID or Link ID is on a MW protection path (`ON PROTECTION PATH — ALL WORKING`, `ON PROTECTION PATH — MW ISSUE FOUND`, `NOT ON PROTECTION PATH`), featuring a 4-card KPI summary (with multi-route shared link count) and a 2-tab switcher:
  - **`POP-to-POP Topology`** *(Default)*: **`POP-to-POP Route Hop Summary`** arrow-chained table (`SVLAN` | `POP to POP Paths` | `Hops (MW Link A-B)` | `Hops / Status`) paired with an interactive `@xyflow/react` topology (Smart Anchor-Centered Auto-Layout, draggable nodes, `Reset Layout`, `Compact Labels` / `Full Link Labels`, matched-route dropdown, and click-to-inspect multi-route side panel).
  - **`By Link ID (Excel Table)`**: Original 16-column Excel-style spreadsheet table preserving Excel hop order with vertically merged `SVLAN` cells.
- **Dedicated Admin Tracker Upload Page + Diff Preview**: `/admin/site-issue-upload` — preview row deltas (`+added / -removed`), active issue deltas, newly added critical items (`>90%` utilization or new open issues), and validation warnings (`POST /api/site-issue-check/import/{tracker_type}/preview`) before full-replacing any of the 5 `.xlsx` trackers in PostgreSQL:
  1. **MW Issue Tracker** (`Issue Tracker` sheet)
  2. **MW RSL Issue Tracker** (`Details` sheet — 19 columns)
  3. **High Utilization Tracker** (`High Utilized Link` sheet — 20 columns)
  4. **MW Weekly Utilization Report** (`MW Radio Link Utilization` sheet — all radio links)
  5. **MW Protection Tracker** (`MW Protection Link Status` sheet — 16 columns with merged `SVLAN` forward-fill)
- **Performance & Engineering Optimizations**:
  - **Frontend Bundle Splitting**: `React.lazy()` + `Suspense` route-level lazy loading in `router.jsx` and Vite `manualChunks` (`vendor-flow`, `vendor-query`, `vendor-icons`, `vendor-react`) in `vite.config.js`.
  - **Backend Query & Caching Tuning**: Idempotent PostgreSQL performance indexes & schema backfills auto-ensured on startup (`app/db/indexes.py`), single-query conditional aggregations on `/status` and `/utilization-check`, and TTL caching on `/status` (30s) and the protection-impact lookup index (60s), automatically invalidated on tracker upload.
- **Network Data & Admin Modules**: **Master Upload** (`/admin/master-upload`), **Link Summary** (`/admin/link-summary`, 60-col, replacing `Link Budget` with automatic redirect from `/admin/microwave-link-budgets`), **MW Total Link** (`/admin/mw-total-links`, 15 cols + auto-derived `Protocol`), **Site Connectivity** (supports both pre-unpivoted and raw `MW Level report` auto-unpivot on `/api/site-connectivity/import`), **Site Dependency**, **Client Page Builder**, **Role-Based Users** (`admin` / `client`), and **Audit Logs**.

## Repo Layout

- `backend/` — FastAPI + SQLAlchemy (pooled) + OpenPyXL API, modular services (`app/services/`), startup performance indexes (`app/db/indexes.py`), non-root Docker image (`backend/Dockerfile` with `iputils-ping` and Singapore Debian mirror `mirror.sg.gs`), and startup entrypoint (`backend/docker-entrypoint.sh`).
- `frontend/` — React 19 + Vite (lazy routes + `manualChunks`) + Tailwind CSS v4 SPA, Docker build (`frontend/Dockerfile`), and hardened Nginx config (`frontend/nginx.docker.conf` with `gzip`, asset caching, security headers, and `50MB` Excel upload limit).
- `docker-compose.yml` — 3-container stack (`mw-dashboard-db`, `mw-dashboard-backend`, `mw-dashboard-frontend`) with persistent PostgreSQL volume (`mw_dashboard_postgres_data`), `net.ipv4.ping_group_range` sysctl for non-root ICMP ping, healthchecks, container log rotation (`10m` x 3), RAM limits (`db: 2g`, `backend: 2g`, `frontend: 256m`), and `restart: unless-stopped`.
- `deploy/windows/` — Windows 10 WSL2 Ubuntu auto-recovery script (`start_wsl_docker.ps1`, PowerShell `eth0` IPv4 detection + hidden WSL2 keep-alive + log rotation) and verified daily compressed PostgreSQL backup script (`backup_db.ps1`, `pg_dump -Fc` + `pg_restore --list`).
- `docs/` — Step-by-step Burmese Deployment, Network & Ping Architecture, Power-Off Auto-Recovery, and User/Admin guides.

## Architecture (Docker Compose on Windows 10 WSL2 Ubuntu)

- `/` serves the React SPA static build from `mw-dashboard-frontend` (Nginx on port `8080`).
- `/api/` reverse-proxies to `mw-dashboard-backend` (FastAPI/Uvicorn `--workers 2` on internal port `8000`, non-root `appuser`, production Swagger disabled, DB-backed `/api/health`, `GET /api/tools/ping`, `POST /api/tools/ping-path`, and `GET/DELETE /api/tools/history`).
- `mw-dashboard-db` (PostgreSQL `16-alpine`) stores all application, tracker, and `ping_trace_history` records in `mw_dashboard_postgres_data`.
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
- [docs/NETWORK_AND_PING_ARCHITECTURE.md](./docs/NETWORK_AND_PING_ARCHITECTURE.md) — Network Topology, Custom Docker Subnet (`172.17.0.0/16` Fix), WSL2 DNS & Link Level Ping / Path Trace Guide (Burmese)
- [docs/SITE_ISSUE_CHECKER_GUIDE.md](./docs/SITE_ISSUE_CHECKER_GUIDE.md) — 1-Click MW Site Issue Checker, Utilization Check, Protection Links & Link Level Unified Workspace Guide (Burmese)
- [backend/README.md](./backend/README.md) — FastAPI Backend, Hardening, Ping/Path-Trace API & Tracker Tables Reference
- [frontend/README.md](./frontend/README.md) — React Frontend, NOC UI, Dark Mode & Pages Reference
- [deploy/README.md](./deploy/README.md) — Windows 10 WSL2 Automation, Host Network & Verified Backup Scripts Reference
