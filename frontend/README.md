# Frontend

React 19 + Vite + Tailwind CSS single-page app for the MW Dashboard App and 1-Click Site Issue Checker.

## Stack

- React 19 + Vite
- React Router
- Tailwind CSS
- Axios (shared client in `src/api/axios.js` defaulting to `/api`)
- Lucide React Icons, TanStack Query, Zustand, XYFlow

## Site Issue Checker Pages & Components

Search and Upload are separated into dedicated pages:

- **Search Page (`src/pages/SiteIssueCheckPage.jsx`)**:
  - Routes: `/admin/site-issue-check` (Admin) and `/client/site-issue-check` (Client team).
  - Clean 1-Click Site ID search with compact DB freshness bar, 4-tracker verdict summary, and full result tables for all 4 trackers (plus an Admin shortcut button to `/admin/site-issue-upload`).
- **Admin Upload Page (`src/pages/admin/AdminTrackerUploadPage.jsx`)**:
  - Route: `/admin/site-issue-upload` (Admin Sidebar -> **Tracker Upload**).
  - 4 dedicated `.xlsx` upload cards (`MW Issue Tracker`, `MW RSL Issue Tracker`, `High Utilization Tracker`, `MW Protection Tracker`) and a tabbed, filterable live preview of uploaded records.
- **Reusable Column-Exact Tables (`src/components/siteIssue/`)**:
  - `RslTrackerTable.jsx` — 19 exact RSL columns.
  - `HighUtilizationTable.jsx` — 20 exact High Utilization columns (sticky `LinkID`).
  - `ProtectionTrackerTable.jsx` — 16 exact MW Protection columns (sticky `SVLAN`).
- **API Client**: `src/api/siteIssueCheckApi.js`.

## Docker & Nginx Serving

- `Dockerfile` builds `dist/` using `node:22-alpine` and serves it via `nginx:1.27-alpine`.
- `nginx.docker.conf` serves the SPA on `/` (port `8080`), proxies `/api/` to `backend:8000`, and sets `client_max_body_size 50M` for large Excel tracker uploads.

## Local Development

```bash
cd frontend
npm ci
npm run dev
```

In development, Vite proxies `/api` to the local FastAPI server so no hardcoded API host is required.
