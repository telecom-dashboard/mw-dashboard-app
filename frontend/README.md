# Frontend

React 19 + Vite + Tailwind CSS v4 single-page app for the MW Dashboard App, Link Level Topology + 1-Click Path Trace + Live Team History, Global Command Palette (`Cmd+K` / `Ctrl+K`), 1-Click Site Issue Checker, Protection Links, and MW Link Utilization Check.

## Stack

- React 19 + Vite (with `React.lazy()` route splitting & `manualChunks`: `vendor-flow`, `vendor-query`, `vendor-icons`, `vendor-react`)
- React Router
- Tailwind CSS v4 (with `@custom-variant dark` night-shift theme support)
- Axios (shared client in `src/api/axios.js` defaulting to `/api`)
- Lucide React Icons, TanStack Query, Zustand, XYFlow

## Layout, Navigation, Shortcuts & Theme

- **Global Command Palette (`src/components/common/CommandPalette.jsx`)**:
  - Mounted in both `AdminLayout.jsx` and `ClientTopNav.jsx` (`Cmd+K` on macOS, `Ctrl+K` on Windows/Linux).
  - Type any Site ID to jump straight to **Link Level & Trace**, **Site Issue Check**, **Protection Links**, or **Utilization Check**, navigate pages, or toggle Day/Night mode.
- **3-Tier Categorized Admin Sidebar (`src/constants/adminMenuConfig.js`, `src/components/layout/AdminSidebar.jsx`)**:
  - **Operations**: `Dashboard`, `Link Level & Trace` *(Primary Workspace)*, `Protection Links`, `Utilization Check`, `Site Issue Check`
  - **Network Data**: `Link Budget`, `Site Connectivity`, `Site Dependency`
  - **Administration**: `Tracker Upload` *(directly above Client Pages)*, `Client Pages`, `Users`, `Audit Logs`
- **NOC Command Home (`src/pages/admin/AdminDashboard.jsx`)**:
  - Global Quick-Search bar (`Trace & Check Site`) jumping directly to `/admin/link-level?site=<SITE_ID>&trace=1`.
  - 5-card **Imported Tracker Database Status** strip with live row counts and timestamps.
  - 3-tier categorized module launchpad highlighting `Link Level & Trace` as the primary workspace.
- **Night-Shift Dark Theme & Mobile/Tablet Polish (`src/context/ThemeContext.jsx`, `src/index.css`, `src/components/layout/AdminLayout.jsx`, `src/components/client/ClientTopNav.jsx`)**:
  - Day/Night toggle button in both Admin and Client headers persisted to `localStorage` (`mw_dashboard_theme`).
  - Adapts surfaces, tables, modals, inputs, and ReactFlow canvases across all Operations and Admin pages to deep slate dark mode while preserving official Link Level vendor node header colors (`NEC`, `ZTE`, `ALU`, `POP`, `SIAE`, `Planned`).

## Core Operations Pages & Components

*(Note: the unused standalone Topology placeholder page `/admin/topology` has been removed.)*

- **Link Level & Trace — Unified 1-Search + 2-Tab Workspace (`src/pages/admin/AdminLinkLevelPage.jsx`, `src/utils/buildLinkLevelFlow.js`, `src/api/linkLevelApi.js`)**:
  - Routes: `/admin/link-level` (Admin) and `/client/link-level` (Client hybrid page). Supports URL deep-linking (`/admin/link-level?site=<SITE_ID>&trace=1`).
  - **Unified Top Search Bar + 2 Tabs (`LinkLevelTopBar.jsx`)**: Search once (or click/trace any node) to sync both **`Topology & Trace`** (keeps ReactFlow mounted so zoom/pan/trace badges persist) and **`Site Issues`** (`SiteIssueResultsPanel.jsx`, displaying a live red/amber/green verdict badge right on the tab).
  - **Cross-Tracker Protection Impact Badge**: Automatically surfaces whenever the searched or traced site is on an active MW Protection SVLAN route — displayed in **`LinkLevelTopBar.jsx`** (`Protection: N Routes (SVLAN...) →`), inside both **minimized (`N Prot →`) and expanded** views of **`TracePathResultCard.jsx`**, and inside **`SiteIssueResultsPanel.jsx`**, linking directly to `${basePath}/protection-links?q=...`.
  - **View Modes & Controls**: **`TX Status`** *(default for Shifting Engineers: sky-blue `Trace Path` hero button + `Ping | Login | Detail` strip)* vs. **`RSL / RF`** *(shows `RSL` edge pill, `Cap`, `TX`, `ATPC`)*, `Auto-Trace` toggle (default ON), `Trace History` drawer toggle with live 30-min flapping badge, and hidden-by-default `Legend` toggle (`LinkLevelLegend.jsx`).
  - **1-Click Path Trace (`TracePathResultCard.jsx`)**: Calls `POST /api/tools/ping-path`, shows corner status badges (`✓`, `✕`, `✕ BREAK`, `!`, `?`, spinner) without changing vendor node colors, sits in the bottom-right corner with drag + `Min`/`Expand` + `Re-Trace` (30s cache bypass), resolves POP-side downlink IPs automatically, and includes a 1-click **`Login <LastUp> Downlink (<ip>)`** + **`Ping`** shortcut inside the `✕ BREAK POINT DETECTED` alert.
  - **Live Team Ping/Trace History (`PingTraceHistoryDrawer.jsx`)**: Fetches `GET /api/tools/history` (PostgreSQL-backed across Uvicorn workers) showing recent team pings/traces, who ran them, break hop, latency, protection impact, 30-minute flapping chips, click-to-focus on any target site, and admin-only clear.
  - **Smart Multi-IDU Login Picker (`src/components/flow/SiteIduPickerModal.jsx`)**:
    - 1 unique IP → direct 1-click Web Login; 2+ unique IPs (cascade/multi-IDU sites and POP sites) → grouped-by-IP modal (`1 card per unique IP`, merging shared links with `2 links shared` badge, direction pills `↓ Downlink → <peer>` / `↑ Uplink ← <parent>`, vendor badge, port, `✕ FACING BREAK` top highlight, `[Ping]`, `[Login]`).
  - **ALU Java App Guard**: Automatically dims/disables browser `Login` for **ALU** equipment (legacy Java app only) across `LinkLevelNode.jsx`, `SiteIduPickerModal.jsx`, `TracePathResultCard.jsx`, `LinkLevelContextMenu.jsx`, and `LinkLevelIpInfoModal.jsx`, while keeping `Ping` active.
  - **POP Site Parity**: POP nodes (`#4472C4`) carry `siteIdus`, `uniqueIduIpCount`, `Trace Path` (traces all unique POP IDU IPs), `Ping` (opens picker for multi-IDU POPs), `Login (N)`, and `Detail`.
  - **Live Single-Node Ping (`PingResultModal.jsx`)**: Calls `GET /api/tools/ping?host=<IP>&site_id=<SITE>` and renders color-coded `status_label` badges, failure reason banner, `Sent / Recv / Loss / Min / Avg / Max` stats, and Raw Output.
- **Site Issue Check Page (`src/pages/SiteIssueCheckPage.jsx`)**:
  - Routes: `/admin/site-issue-check` (Admin) and `/client/site-issue-check` (Client team). Supports `?site_id=` and `?site=` URL deep-links.
  - Reuses `SiteIssueResultsPanel.jsx` for unified 1-Click Site ID search, compact 5-tracker DB freshness bar, verdict summary with clickable Protection Impact Badge, and issue tables (Weekly Utilization shows **only** `>=70%` over-utilized or reported-issue links, with a direct link to Utilization Check for `<70%` links).
- **Utilization Check Page (`src/pages/UtilizationCheckPage.jsx`)**:
  - Routes: `/admin/utilization-check` and `/client/utilization-check`. Supports `?q=` URL deep-links.
  - Search and filter **all** MW radio links (both over-utilized `>=70%` and under-utilized `<70%`) by Site ID, Link Name, Township, Zone, TX Vendor, Ring ID, or PBA Site, with clickable KPI cards and Vendor-wise `80% – 90%` & `>90%` breakdown cards.
- **Protection Links & POP-to-POP Topology Page (`src/pages/ProtectionCheckPage.jsx`)**:
  - Routes: `/admin/protection-links` and `/client/protection-links`. Supports `?q=` and `?svlan=` URL deep-links.
  - Instant 1-click protection path verdict banner, 4-card KPI summary, and 2-tab switcher: **`POP-to-POP Topology`** *(Default: `ProtectionRouteSummaryTable.jsx` + modularized `ProtectionTopologyView.jsx`, `protectionTopologyUtils.js`, `ProtectionTopologyInspector.jsx`)* and **`By Link ID (Excel Table)`** (`ProtectionTrackerTable.jsx`).
- **Admin Upload Page (`src/pages/admin/AdminTrackerUploadPage.jsx`)**:
  - Route: `/admin/site-issue-upload` (Admin Sidebar -> **Administration -> Tracker Upload**).
  - 5 dedicated `.xlsx` upload cards with a **Diff Preview modal** (`POST /api/site-issue-check/import/{tracker_type}/preview`) displaying row deltas, active deltas, newly added critical items, and warnings before confirming full-replace, plus tabbed filterable live previews.
- **Reusable Common, Flow & Tracker Components**:
  - `src/components/common/`: `CommandPalette.jsx`.
  - `src/components/flow/`: `LinkLevelTopBar.jsx`, `LinkLevelLegend.jsx`, `LinkLevelNode.jsx`, `LinkLevelEdge.jsx`, `PingResultModal.jsx`, `TracePathResultCard.jsx`, `PingTraceHistoryDrawer.jsx`, `SiteIduPickerModal.jsx`, `LinkLevelViewModal.jsx`, `LinkLevelIpInfoModal.jsx`, `LinkLevelContextMenu.jsx`.
  - `src/components/siteIssue/`: `SiteIssueResultsPanel.jsx`, `RslTrackerTable.jsx`, `HighUtilizationTable.jsx`, `WeeklyUtilizationTable.jsx`, `ProtectionTrackerTable.jsx`, `ProtectionRouteSummaryTable.jsx`, `ProtectionTopologyView.jsx`, `ProtectionTopologyInspector.jsx`, `protectionTopologyUtils.js`, `ProtectionVisualViews.jsx`.
- **API Clients**: `src/api/siteIssueCheckApi.js`, `src/api/linkLevelApi.js`.

## Docker & Nginx Serving

- `Dockerfile` builds `dist/` using `node:22-alpine` and serves it via `nginx:1.27-alpine`.
- `nginx.docker.conf` serves the SPA on `/` (port `8080`), proxies `/api/` to `backend:8000`, sets `client_max_body_size 50M` for large Excel tracker uploads, enables `gzip` compression, configures immutable caching for `/assets/` (`no-cache` for `index.html`), adds browser security headers, and exposes `/nginx-health`.

## Local Development

```bash
cd frontend
npm ci
npm run dev
```

In development, Vite proxies `/api` to the local FastAPI server so no hardcoded API host is required.
