---
name: mw-tracker-update
description: Step-by-step workflow for modifying or adding one of the 5 MW Excel trackers (parser, SQLAlchemy model, FastAPI endpoint, and column-exact React table) in mw-dashboard-app.
---

# MW Excel Tracker Update Workflow

Use this workflow whenever adding a new column, changing sheet/header mappings, or modifying filtering logic for any of the 5 Excel trackers in `mw-dashboard-app`.

## 1. Inspect Existing Tracker Schema First

Check all 4 layers before editing:
- **SQLAlchemy Model**: `backend/app/models/site_issue_tracker.py` (registered in `backend/app/db/base.py`)
- **Excel Parser & Normalizer**: `backend/app/utils/site_issue_parser.py`
- **API Router**: `backend/app/routers/site_issue_check.py`
- **Frontend UI & API**:
  - `frontend/src/api/siteIssueCheckApi.js`
  - `frontend/src/pages/SiteIssueCheckPage.jsx`
  - `frontend/src/pages/UtilizationCheckPage.jsx`
  - `frontend/src/pages/admin/AdminTrackerUploadPage.jsx`
  - `frontend/src/components/siteIssue/` (`RslTrackerTable.jsx`, `HighUtilizationTable.jsx`, `WeeklyUtilizationTable.jsx`, `ProtectionTrackerTable.jsx`)

## 2. Preserve Non-Negotiable Tracker Rules

- **Import Semantics**: All 5 trackers use **full-replace per tracker table** (`POST /api/site-issue-check/import/{tracker_type}`). Never touch other tracker tables or `microwave_link_budgets` (which uses upsert-by-`LinkID`).
- **Exact Column Contracts**:
  - `rsl_tracker` (`Details`): 19 exact columns
  - `high_utilization` (`High Utilized Link`): 20 exact columns (sticky `LinkID`)
  - `protection_tracker` (`MW Protection Link Status`): 16 exact columns (sticky `SVLAN`, forward-fill merged `SVLAN` cells)
  - `weekly_utilization` (`MW Radio Link Utilization`): stores **all** links (`>=70%` and `<70%`)
- **Page Filtering Contract**:
  - `SiteIssueCheckPage` (`/lookup`): Weekly Utilization must show **only** `>=70%` over-utilized or reported-issue links.
  - `UtilizationCheckPage` (`/utilization-check`): Must show **all** links plus vendor-wise `80_90` and `gt_90` breakdowns.
- **Database Migrations on Startup**:
  - `backend/docker-entrypoint.sh` runs `Base.metadata.create_all(bind=engine)`, which creates *new* tables automatically but **does not alter existing columns**.
  - If adding/renaming a column on an existing PostgreSQL table, provide an explicit `ALTER TABLE ... ADD COLUMN IF NOT EXISTS ...` SQL command for the production `mw-dashboard-db` container.

## 3. Verify & Sync Documentation

1. Run Python syntax verification:
   ```bash
   python3 -m py_compile backend/app/models/site_issue_tracker.py backend/app/utils/site_issue_parser.py backend/app/routers/site_issue_check.py
   ```
2. Run frontend production build:
   ```bash
   cd frontend && npm run build
   ```
3. Update `docs/SITE_ISSUE_CHECKER_GUIDE.md`, `backend/README.md`, and `frontend/README.md` if sheet names, column lists, or API query parameters changed.
