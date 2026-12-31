# AGENTS.md — MW Dashboard App

Canonical engineering instructions for AI coding agents working on `telecom-dashboard/mw-dashboard-app`.

## Project Overview

- **Purpose**: Microwave (MW) Operations Dashboard, Link Level Topology + 1-Click Path Trace + Live Team Ping/Trace History + Multi-IDU Login, Cross-Tracker Protection Impact Detection, Global Command Palette (`Cmd+K`/`Ctrl+K`), 1-Click Site Issue Checker, MW Link Utilization Check, Protection Links & POP-to-POP Topology, and 5-Tracker Excel Upload (with Diff Preview) for a 10-person telecom engineering team.
- **Stack**: FastAPI + SQLAlchemy 2.x + PostgreSQL 16 (`backend/`), React 19 + Vite + Tailwind CSS v4 + Nginx (`frontend/`), deployed via Docker Compose (`docker-compose.yml`).
- **Production Host**: Windows 10 PC (`DESKTOP-EBK9GB0`, 16 GB RAM, LAN `192.168.100.100:8080`) running **WSL2 Ubuntu** (`/mnt/d/HZ/issue_db/mw-dashboard-app`) + **Docker Engine** (no Docker Desktop, no GitHub Actions, no legacy AWS scripts).
- **Local Dev Repo (macOS)**: `/Users/heinzaw/Work/development/issue_db/mw-dashboard-app` (branch `main`).

## Architecture & Network Invariants (Do Not Break)

1. **Non-root Backend + ICMP Ping, 1-Click Path Trace & DB-Backed Team History**:
   - `backend/Dockerfile` runs as non-root `appuser`, installs `libpq5`, `curl`, and `iputils-ping`, and uses Singapore Debian mirror `ARG APT_MIRROR=https://mirror.sg.gs` with `Acquire::ForceIPv4=true` to bypass Fastly CDN (`deb.debian.org` / `151.101.x.x`) blocks.
   - `docker-compose.yml` sets `sysctls: net.ipv4.ping_group_range: "0 2147483647"` on `backend` so `appuser` can send ICMP pings without root escalation.
   - `backend/app/routers/tools.py` provides:
     - `GET /api/tools/ping?host=<IP_OR_HOST>&site_id=<OPTIONAL>` — single-target ping with `_validate_target`, OS-specific timeout flags (`-W 2` Linux, `-W 2000` macOS, `-w 2000` Windows) + 15s process timeout, never returning HTTP `500` on missing binary/timeout, classifying outputs into structured `status_code`, `status_label`, and `error_message`, and recording to `ping_trace_history`.
     - `POST /api/tools/ping-path` — parallel hop pinging with 30s TTL cache (`force_refresh` bypass), automatic break-point detection (`summary_status`: `break_detected`, `all_reachable`, `all_unreachable`, `no_pingable_ips`), cross-tracker `protection_impact` lookup via `site_issue_cache.get_protection_impact_for_sites()`, and logging to `ping_trace_history`.
     - `GET /api/tools/history` & `DELETE /api/tools/history` (admin-only clear) — PostgreSQL-backed shared history (`backend/app/models/ping_trace_history.py`, registered in `backend/app/db/base.py`, auto-pruned to 250 rows) so team history works across Uvicorn `--workers 2`, with 30-minute flapping detection (`flapping_targets`). Never move team history to worker-local RAM.
   - `backend/app/routers/link_level.py` (`GET /api/link-level`) live-joins `site_connectivity` + `mw_link_summaries` (matching `link_id` or `revise`, fallback to `microwave_link_budgets`) + `mw_total_links` (aggregated by `link_id` using `sitea_link_availability_port`, `sitea_ip`, and `protocol`, plus a site-level `tl_by_site` fallback by `SPLIT_PART(sitea_name, '-', 1)` for Section Fiber / POP devices like `MAW2772` → `172.17.61.242`), tags `Section Fiber` and `Section Fiber | <Vendor>` rows, and auto-loads standalone Single POPs from `mw_total_links` so every node (including POP & Single POP nodes) exposes `site_name_s1_ip`, `site_name_s2_ip`, `site_name_s1_port`, `site_name_s2_port`, and `protocol`.
2. **Custom Docker Subnet (Telecom `172.17.0.0/16` Collision Guard)**:
   - Telecom microwave management IPs live in `172.17.x.x` (e.g., `172.17.40.8`, `172.17.40.47`).
   - Host WSL2 `/etc/docker/daemon.json` must keep `"bip": "192.168.240.1/24"`, `"default-address-pools": [{"base": "192.168.244.0/22", "size": 24}]`, and `"dns": ["8.8.4.4", "9.9.9.9", "208.67.222.222"]` (avoiding `8.8.8.8` / `1.1.1.1` which can be filtered by MM DPI firewalls). Never hardcode `172.17.x.x` for Docker bridges.
3. **Production Hardening, Indexes & Caching**:
   - `APP_ENV=production` fails fast if `SECRET_KEY` is missing/`<16` chars (32+ recommended) or `DB_PASSWORD`/`DATABASE_URL` is empty; Swagger/ReDoc are disabled in production.
   - `GET /api/health` executes `SELECT 1` against PostgreSQL and returns `503` if DB is unreachable.
   - SQLAlchemy tables are created once in `backend/docker-entrypoint.sh` before Uvicorn forks (`--workers 2`), avoiding import-time DDL race conditions.
   - `backend/app/db/indexes.py` (`ensure_performance_indexes(engine)`) runs idempotent `CREATE INDEX IF NOT EXISTS` statements and `mw_total_links.protocol` schema/backfill checks on FastAPI startup (`app/main.py`) across `site_connectivity`, `mw_link_summaries`, `mw_total_links`, `mw_utilization_records`, `mw_high_utilization_records`, `mw_protection_tracker_records`, and `ping_trace_history`.
   - `backend/app/services/` holds modularized services: `master_upload_service.py` (one-click raw `MW Level report` + `MW Total Link` parser, auto-unpivot, Section Fiber extractor, dry-run diff preview & atomic bulk sync), `site_issue_serializers.py`, `site_issue_cache.py` (30s `/status` TTL cache + 60s protection-impact index cache with `invalidate_tracker_caches()` on upload; pads `searchable_sites` and indexes `pop_to_pop_paths`), and `tracker_diff_service.py` (upload diff preview).
   - `frontend/nginx.docker.conf` keeps `client_max_body_size 50M` (for large `.xlsx` uploads), `gzip`, `/assets/` immutable caching, security headers, and `/nginx-health`.
   - `docker-compose.yml` maintains healthchecks, JSON log rotation (`10m` x 3), `restart: unless-stopped`, and RAM limits (`db: 2g`, `backend: 2g`, `frontend: 256m`).
4. **UI / UX, Modularization & Domain Invariants**:
   - **Vendor Node Colors & Section Fiber Theme**: Preserve vendor hue identity across themes — Light Mode (`NEC` `#C6E0B4`, `ZTE` `#D9E2F3`, `ALU` `#FFF200`, `SIAE` dashed red `#FF4D4F`, `Planned` dotted blue `#2F5597`, `POP` `#4472C4`, `Section Fiber` copper-brown `#C55A11` with white text & dashed border) and Dark Mode (`NEC` `#166534` / `#4ADE80` border, `ZTE` `#0369A1` / `#38BDF8` border, `ALU` Brighter Gold `#EAB308` with `#0F172A` text / `#FACC15` border, `SIAE` `#450A0A` / `#F87171` dashed border, `Planned` `#172554` / `#818CF8` dotted border, `POP` `#1E3A8A` / `#60A5FA` border, `Section Fiber` luminous amber-brown `#B45309` / `#FB923C` dashed border); render `Section Fiber` links with dashed copper edges (`#C55A11` light / `#FB923C` dark, `strokeDasharray: "6 4"`) and an always-visible `Section Fiber` edge label pill (also shown in `LinkLevelLegend.jsx`); reserve red strictly for `✕ BREAK` / `DOWN` alerts, Violet Focus Ring + `MATCH` pill (`#7c3aed` / `#a855f7`) for searched/selected site highlights across both Link Level and Protection Links (never yellow/amber or red), and sky blue (`bg-sky-600`) for primary actions.
   - **ALU Java App Guard**: ALU microwave units cannot be logged into via web browser (legacy Java app only). Keep `Login` dimmed/disabled for ALU across node cards, `SiteIduPickerModal`, `TracePathResultCard` break-point shortcut, `LinkLevelContextMenu`, and `LinkLevelIpInfoModal`, while keeping `Ping` active.
   - **Multi-IDU, Single POP & IP Search Parity**: `buildLinkLevelFlow.js` attaches `siteIdus` and `uniqueIduIpCount` to every node including POP and Single POP nodes. `AdminLinkLevelPage.jsx` (`searchableNodes` & `findAndFocusSite`) supports searching by **Site ID, POP, Link ID, or IP address** (e.g. `172.17.61.242`). `SiteIduPickerModal.jsx` groups shared links into 1 card per unique IP (`2 links shared`), sorts `✕ FACING BREAK` downlinks to the top, and supports both `Ping` and `Login`. Path trace resolves the POP's downlink IDU IP facing Hop 1 (or traces all unique POP IDU IPs when tracing a POP directly).
   - **Unified Link Level Workspace (`AdminLinkLevelPage.jsx`)**: Modularized with `LinkLevelTopBar.jsx`, `LinkLevelLegend.jsx`, `PingResultModal.jsx`, `TracePathResultCard.jsx`, and `PingTraceHistoryDrawer.jsx`. Features 1-Search (Site/Link/IP) + 2-Tab layout (`Topology & Trace` | `Site Issues` with live verdict/count badge via `SiteIssueResultsPanel.jsx`), clickable **Protection Impact Badge** in `LinkLevelTopBar`, `TracePathResultCard` (both minimized and expanded), and `SiteIssueResultsPanel`, `TX Status` (default) vs `RSL / RF` mode toggle, `Auto-Trace` on search (default `true`), hidden-by-default `Legend`, `Trace History` drawer toggle with flapping count badge, and URL deep-link support (`/admin/link-level?site=<SITE_ID>&trace=1`).
   - **Global Command Palette (`CommandPalette.jsx`)**: Mounted in both `AdminLayout.jsx` and `ClientTopNav.jsx` (`Cmd+K` / `Ctrl+K`) for instant Site ID jump, page navigation (including `Master Network Upload`, `Link Summary`, and `MW Total Link`), and Day/Night theme toggle.
   - **Frontend Bundle Splitting**: Keep `React.lazy()` + `Suspense` route splitting in `frontend/src/app/router.jsx` and Vite `manualChunks` (`vendor-flow`, `vendor-query`, `vendor-icons`, `vendor-react`) in `frontend/vite.config.js`.
   - **3-Tier Sidebar, NOC Command Home & Night-Shift Dark Theme**:
     - `adminMenuConfig.js` + `AdminSidebar.jsx` organize navigation into **Operations** (`Dashboard`, `Link Level & Trace`, `Protection Links`, `Utilization Check`, `Site Issue Check`), **Network Data** (`Master Upload`, `Link Summary`, `MW Total Link`, `Site Connectivity`, `Site Dependency`), and **Administration** (`Tracker Upload` directly above `Client Pages`, `Users`, `Audit Logs`).
     - `AdminDashboard.jsx` serves as NOC Command Home (global site quick-search -> `/admin/link-level?site=...&trace=1`, 5 live tracker freshness cards, 3-tier launchpad).
     - `ThemeContext.jsx` + `index.css` (`@custom-variant dark`) provide Day/Night mode toggle in both `AdminLayout.jsx` and `ClientTopNav.jsx` persisted to `localStorage` (`mw_dashboard_theme`).
5. **Data, Master Network Upload & Tracker Rules**:
   - **One-Click Master Network Upload (`/admin/master-upload`, `POST /api/master-upload/{status,preview,apply}`)**:
     - Raw **`MW Level report_*.xlsx`**: imports `Link summary` (exact 60 cols into `mw_link_summaries`, dropping duplicate cols 61–62, including `Dismantled` links), auto-unpivots `Site connectivity` (`1st Site`..`40th Site` → `Child Site connectivity` & `Child Site Name`), extracts `Section Fiber` + downstream hops from `Link Level` sheet into `site_connectivity`, and imports `Dependent site` into `site_dependencies`.
     - Raw **`MW Total Link *.xlsx`**: imports `Total Link` (15 cols into `mw_total_links`) and auto-derives `protocol` (`https` if `SiteA Name` contains `NR9120`, `VR4`, `NR8250`, `VR2`, `VR10`, `VR`, `NR9150`, or `NR8120`, else `http`).
     - Direct import on `/api/site-connectivity/import` also auto-detects `"Site connectivity"` sheet and auto-unpivots raw `MW Level report` files (and still accepts already-unpivoted files).
     - **Link Summary (`/admin/link-summary`)** replaces legacy `Link Budget` in the UI (`/admin/microwave-link-budgets` redirects to `/admin/link-summary`; `microwave_link_budgets` table/API kept only as fallback).
   - **5 Excel Trackers (`POST /api/site-issue-check/import/{tracker_type}` & `/preview`)**: Supports dry-run diff preview before full-replace **per tracker table only** (invalidating backend TTL caches on commit):
     1. `issue_tracker` (`mw_issue_tracker_records`, sheet `Issue Tracker`)
     2. `rsl_tracker` (`mw_rsl_tracker_records`, sheet `Details` — **19 exact columns**)
     3. `high_utilization` (`mw_high_utilization_records`, sheet `High Utilized Link` — **20 exact columns**)
     4. `weekly_utilization` (`mw_utilization_records`, sheet `MW Radio Link Utilization` — all links)
     5. `protection_tracker` (`mw_protection_tracker_records`, sheet `MW Protection Link Status` — **16 exact columns**, merged `SVLAN` forward-fill)
   - **Site Issue Check vs. Utilization Check vs. Protection Links**:
     - `/admin/site-issue-check` & `/client/site-issue-check` (`SiteIssueCheckPage.jsx` reuses `SiteIssueResultsPanel.jsx`, supports `?site_id=`/`?site=`): Weekly Utilization shows **only** `>=70%` over-utilized or reported-issue links, plus Cross-Tracker Protection Impact Badge.
     - `/admin/utilization-check` & `/client/utilization-check`: Shows **all** links (`all`, `over`, `80_90`, `gt_90`, `under`, `issue`, `vendor`) with single-query KPI aggregation and Vendor-wise `80% – 90%` / `>90%` cards.
     - `/admin/protection-links` & `/client/protection-links` (`ProtectionCheckPage.jsx`, `GET /api/site-issue-check/protection-check`): Read-only Protection Links & POP-to-POP Topology view. **ISIS peering and vendor-wise protection status cards are intentionally excluded.** Default view is **`POP-to-POP Topology`** (`ProtectionRouteSummaryTable.jsx` + modularized `ProtectionTopologyView.jsx` / `protectionTopologyUtils.js` / `ProtectionTopologyInspector.jsx`); second view is **`By Link ID (Excel Table)`** (`ProtectionTrackerTable.jsx`, 16 columns with merged `SVLAN` `rowSpan`).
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
  - Frontend build check: `cd frontend && npm run build` (or relative-import / bracket-balance check on macOS when building in WSL2 Docker)
- Update matching docs whenever architecture, endpoints, tracker columns, or deployment scripts change.

## Documentation & Reusable Workflows

- Deployment & Auto-Recovery: `docs/DEPLOYMENT_GUIDE.md`
- Network Topology, Custom Docker Subnet & Ping/Path-Trace Diagnostics: `docs/NETWORK_AND_PING_ARCHITECTURE.md`
- Site Issue Checker, Utilization, Protection & Link Level Guide: `docs/SITE_ISSUE_CHECKER_GUIDE.md`
- Component References: `README.md`, `backend/README.md`, `frontend/README.md`, `deploy/README.md`
- Reusable Agent Skills (`.agents/skills/`):
  - `.agents/skills/mw-tracker-update/SKILL.md` — Checklist for updating/adding Excel tracker schemas, parsers, APIs, and React tables.
  - `.agents/skills/wsl-docker-deploy/SKILL.md` — Checklist for deploying and troubleshooting on the Windows 10 WSL2 Ubuntu + Docker host.
