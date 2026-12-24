# Frontend

React 19 + Vite + Tailwind CSS single-page app for the MW Dashboard App, 1-Click Site Issue Checker, and MW Link Utilization Check.

## Stack

- React 19 + Vite
- React Router
- Tailwind CSS
- Axios (shared client in `src/api/axios.js` defaulting to `/api`)
- Lucide React Icons, TanStack Query, Zustand, XYFlow

## Site Issue Checker & Utilization Pages & Components

Search, Utilization Check, and Upload are separated into dedicated pages *(note: the unused standalone Topology placeholder page `/admin/topology` has been removed)*:

- **Site Issue Check Page (`src/pages/SiteIssueCheckPage.jsx`)**:
  - Routes: `/admin/site-issue-check` (Admin) and `/client/site-issue-check` (Client team).
  - Clean 1-Click Site ID search with compact 5-tracker DB freshness bar, verdict summary, and issue tables (Weekly Utilization shows **only** `>=70%` over-utilized or reported-issue links, with a direct link to Utilization Check for `<70%` links).
- **Utilization Check Page (`src/pages/UtilizationCheckPage.jsx`)**:
  - Routes: `/admin/utilization-check` (Admin Sidebar -> **Utilization Check**) and `/client/utilization-check` (Client Top Nav -> **Utilization Check**).
  - Search and filter **all** MW radio links (both over-utilized `>=70%` and under-utilized `<70%`) by Site ID, Link Name, Township, Zone, TX Vendor, Ring ID, or PBA Site.
  - Features **clickable KPI cards** (`Total Links`, `Over >=70%`, `80% – 90%`, `>90% Critical`, `Under <70%`, `Reported Issues`) and a **Vendor-wise `80% – 90%` & `>90%` card grid** — clicking any vendor or count filters the table and smoothly scrolls directly to the matching link list.
- **Protection Links & POP-to-POP Topology Page (`src/pages/ProtectionCheckPage.jsx`)**:
  - Routes: `/admin/protection-links` (Admin Sidebar -> **Protection Links**) and `/client/protection-links` (Client Top Nav -> **Protection Links**).
  - Instant 1-click protection path verdict banner, 4-card KPI summary (including multi-route shared link count), and a prominent 2-tab switcher:
    - **`POP-to-POP Topology`** *(Default)*: Combines **`ProtectionRouteSummaryTable.jsx`** (`SVLAN`, `POP to POP Paths`, arrow-chained `Hops (MW Link A-B)`, and `Hops / Status`) with **`ProtectionTopologyView.jsx`** (`@xyflow/react` Smart Anchor-Centered Auto-Layout, draggable nodes, `Reset Layout`, `Compact Labels` / `Full Link Labels`, matched-route dropdown, and click-to-inspect multi-route side panel).
    - **`By Link ID (Excel Table)`**: Original 16-column Excel-style spreadsheet view (`ProtectionTrackerTable.jsx`) with gridlines and vertically merged `SVLAN` cells (`rowSpan`).
- **Admin Upload Page (`src/pages/admin/AdminTrackerUploadPage.jsx`)**:
  - Route: `/admin/site-issue-upload` (Admin Sidebar -> **Tracker Upload**).
  - 5 dedicated `.xlsx` upload cards (`MW Issue Tracker`, `MW RSL Issue Tracker`, `High Utilization Tracker`, `MW Weekly Utilization Report`, `MW Protection Tracker`) and a tabbed, filterable live preview of uploaded records.
- **Reusable Column-Exact Tables & Protection Views (`src/components/siteIssue/`)**:
  - `RslTrackerTable.jsx` — 19 exact RSL columns.
  - `HighUtilizationTable.jsx` — 20 exact High Utilization columns (sticky `LinkID`).
  - `WeeklyUtilizationTable.jsx` — MW Weekly Utilization Report columns with `Over (>=70%)` / `Over (>=90%)` / `Under (<70%)` badges.
  - `ProtectionTrackerTable.jsx` — 16 exact MW Protection columns with Excel gridlines and merged sticky `SVLAN` (`rowSpan`).
  - `ProtectionRouteSummaryTable.jsx` — Compact `SVLAN` / `POP to POP Paths` / arrow-chained `Hops (MW Link A-B)` summary table.
  - `ProtectionTopologyView.jsx` — Interactive `@xyflow/react` POP-to-POP multi-route topology with anchor-centered auto-layout, node dragging, compact/full labels, and route inspector.
  - `ProtectionVisualViews.jsx` — Shared endpoint parsing helper (`parseLinkEndpoints`).
- **Link Level & Live Ping Diagnostics (`src/pages/admin/AdminLinkLevelPage.jsx`, `src/api/linkLevelApi.js`)**:
  - Interactive link-level flow view with per-site live ICMP ping (`GET /api/tools/ping?host=<IP>`).
  - `PingResultModal` renders color-coded `status_label` badges (`Reachable` green, `Reachable (Packet Loss)` amber, failure states red), an explicit failure reason banner (`Request timed out`, `TTL expired in transit`, `Destination host unreachable`, `Destination network unreachable`, `Unknown host`, etc.), `Sent / Recv / Loss / Min / Avg / Max` cards, and the full Raw Output log.
- **API Client**: `src/api/siteIssueCheckApi.js`, `src/api/linkLevelApi.js`.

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
