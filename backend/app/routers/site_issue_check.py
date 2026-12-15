from __future__ import annotations

from datetime import datetime

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from sqlalchemy import desc, func, or_
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.site_issue_tracker import (
    MwIssueTrackerRecord,
    MwRslTrackerRecord,
    MwUtilizationRecord,
    TrackerImportBatch,
)
from app.models.user import User
from app.routers.auth import require_admin, require_client_or_admin
from app.utils.audit import create_audit_log
from app.utils.site_issue_parser import (
    parse_issue_tracker_excel,
    parse_rsl_tracker_excel,
    parse_utilization_excel,
)

router = APIRouter(prefix="/site-issue-check", tags=["Site Issue Check"])


def _serialize_issue(rec: MwIssueTrackerRecord) -> dict:
    return {
        "id": rec.id,
        "row_no": rec.row_no,
        "week": rec.week,
        "priority": rec.priority,
        "vendor": rec.vendor,
        "region": rec.region,
        "issue_site_id": rec.issue_site_id,
        "site_a": rec.site_a,
        "site_b": rec.site_b,
        "link_id": rec.link_id,
        "configuration": rec.configuration,
        "issue_type": rec.issue_type,
        "alarm_description": rec.alarm_description,
        "mw_bo_suggestion": rec.mw_bo_suggestion,
        "utilization_pct": rec.utilization_pct,
        "escalated_date": rec.escalated_date,
        "resolved_date": rec.resolved_date,
        "current_status": rec.current_status,
        "owner": rec.owner,
        "wo_no_remarks": rec.wo_no_remarks,
        "plan_remarks": rec.plan_remarks,
        "aging_days": rec.aging_days,
        "is_active_issue": rec.is_active_issue,
    }


def _serialize_rsl(rec: MwRslTrackerRecord) -> dict:
    return {
        "id": rec.id,
        "row_no": rec.row_no,
        "week": rec.week,
        "region": rec.region,
        "link_id": rec.link_id,
        "capacity": rec.capacity,
        "vendor": rec.vendor,
        "planned_tx_power": rec.planned_tx_power,
        "planned_rsl": rec.planned_rsl,
        "max_actual_rsl": rec.max_actual_rsl,
        "rsl_difference": rec.rsl_difference,
        "impact_site": rec.impact_site,
        "priority": rec.priority,
        "status": rec.status,
        "closed_date": rec.closed_date,
        "wo_number": rec.wo_number,
        "bo_remarks": rec.bo_remarks,
        "field_remarks": rec.field_remarks,
        "field_action_remarks": rec.field_action_remarks,
        "escalated_date": rec.escalated_date,
        "aging_day": rec.aging_day,
        "is_active_issue": rec.is_active_issue,
    }


def _serialize_util(rec: MwUtilizationRecord) -> dict:
    return {
        "id": rec.id,
        "row_no": rec.row_no,
        "site_a": rec.site_a,
        "site_b": rec.site_b,
        "state_province": rec.state_province,
        "township": rec.township,
        "zone": rec.zone,
        "ring_id": rec.ring_id,
        "tx_vendor": rec.tx_vendor,
        "dependent_sites": rec.dependent_sites,
        "link_name_ab": rec.link_name_ab,
        "status": rec.status,
        "remarks": rec.remarks,
        "link_type": rec.link_type,
        "max_actual_capacity_mbps": rec.max_actual_capacity_mbps,
        "max_planned_capacity_mbps": rec.max_planned_capacity_mbps,
        "pba_site_id": rec.pba_site_id,
        "idu_type_model": rec.idu_type_model,
        "mgmt_ip_a": rec.mgmt_ip_a,
        "mgmt_ip_b": rec.mgmt_ip_b,
        "max4_avg_mbps": rec.max4_avg_mbps,
        "max4_avg_pct": rec.max4_avg_pct,
        "max4_avg_category": rec.max4_avg_category,
        "max_week_mbps": rec.max_week_mbps,
        "max_week_pct": rec.max_week_pct,
        "max_week_category": rec.max_week_category,
        "report_remark": rec.report_remark,
        "issue_type": rec.issue_type,
        "actual_status": rec.actual_status,
        "is_high_utilization": rec.is_high_utilization,
        "has_reported_issue": rec.has_reported_issue,
    }


@router.get("/status")
def get_tracker_database_status(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_client_or_admin),
):
    del current_user

    batches = {b.tracker_type: b for b in db.query(TrackerImportBatch).all()}

    issue_total = db.query(func.count(MwIssueTrackerRecord.id)).scalar() or 0
    issue_active = (
        db.query(func.count(MwIssueTrackerRecord.id))
        .filter(MwIssueTrackerRecord.is_active_issue.is_(True))
        .scalar()
        or 0
    )

    rsl_total = db.query(func.count(MwRslTrackerRecord.id)).scalar() or 0
    rsl_active = (
        db.query(func.count(MwRslTrackerRecord.id))
        .filter(MwRslTrackerRecord.is_active_issue.is_(True))
        .scalar()
        or 0
    )

    util_total = db.query(func.count(MwUtilizationRecord.id)).scalar() or 0
    util_high = (
        db.query(func.count(MwUtilizationRecord.id))
        .filter(MwUtilizationRecord.is_high_utilization.is_(True))
        .scalar()
        or 0
    )
    util_issues = (
        db.query(func.count(MwUtilizationRecord.id))
        .filter(MwUtilizationRecord.has_reported_issue.is_(True))
        .scalar()
        or 0
    )

    def format_batch(key: str, total: int, active: int, extra: dict | None = None):
        b = batches.get(key)
        res = {
            "tracker_type": key,
            "total_rows": total,
            "active_rows": active,
            "filename": b.filename if b else None,
            "sheet_name": b.sheet_name if b else None,
            "imported_by": b.imported_by if b else None,
            "imported_at": b.imported_at.isoformat() if b and b.imported_at else None,
        }
        if extra:
            res.update(extra)
        return res

    return {
        "issue_tracker": format_batch("issue_tracker", issue_total, issue_active),
        "rsl_tracker": format_batch("rsl_tracker", rsl_total, rsl_active),
        "utilization": format_batch(
            "utilization",
            util_total,
            util_issues,
            {"high_utilization_rows": util_high},
        ),
    }


@router.get("/lookup")
def lookup_site_issues(
    site_id: str = Query(..., min_length=2, max_length=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_client_or_admin),
):
    del current_user

    normalized = site_id.strip().upper()
    if len(normalized) < 2:
        raise HTTPException(status_code=400, detail="Please enter a valid Site ID.")

    # Exact token match (padded with spaces) OR substring match on raw columns
    token_like = f"% {normalized} %"
    raw_like = f"%{normalized}%"

    issue_rows = (
        db.query(MwIssueTrackerRecord)
        .filter(
            or_(
                MwIssueTrackerRecord.searchable_sites.ilike(token_like),
                MwIssueTrackerRecord.issue_site_id.ilike(raw_like),
                MwIssueTrackerRecord.site_a.ilike(raw_like),
                MwIssueTrackerRecord.site_b.ilike(raw_like),
                MwIssueTrackerRecord.link_id.ilike(raw_like),
            )
        )
        .order_by(desc(MwIssueTrackerRecord.is_active_issue), desc(MwIssueTrackerRecord.id))
        .all()
    )

    rsl_rows = (
        db.query(MwRslTrackerRecord)
        .filter(
            or_(
                MwRslTrackerRecord.searchable_sites.ilike(token_like),
                MwRslTrackerRecord.link_id.ilike(raw_like),
            )
        )
        .order_by(desc(MwRslTrackerRecord.is_active_issue), desc(MwRslTrackerRecord.id))
        .all()
    )

    util_rows = (
        db.query(MwUtilizationRecord)
        .filter(
            or_(
                MwUtilizationRecord.searchable_sites.ilike(token_like),
                MwUtilizationRecord.site_a.ilike(raw_like),
                MwUtilizationRecord.site_b.ilike(raw_like),
                MwUtilizationRecord.pba_site_id.ilike(raw_like),
                MwUtilizationRecord.link_name_ab.ilike(raw_like),
            )
        )
        .order_by(
            desc(MwUtilizationRecord.has_reported_issue),
            desc(MwUtilizationRecord.is_high_utilization),
            desc(MwUtilizationRecord.max_week_pct),
        )
        .all()
    )

    active_issues = [_serialize_issue(r) for r in issue_rows if r.is_active_issue]
    closed_issues = [_serialize_issue(r) for r in issue_rows if not r.is_active_issue]

    active_rsl = [_serialize_rsl(r) for r in rsl_rows if r.is_active_issue]
    closed_rsl = [_serialize_rsl(r) for r in rsl_rows if not r.is_active_issue]

    util_serialized = [_serialize_util(r) for r in util_rows]
    util_issue_count = sum(1 for r in util_rows if r.has_reported_issue)
    util_high_count = sum(1 for r in util_rows if r.is_high_utilization)

    total_records_found = len(issue_rows) + len(rsl_rows) + len(util_rows)
    total_active_issues = len(active_issues) + len(active_rsl) + util_issue_count

    if total_active_issues > 0:
        verdict = "ISSUE"
    elif util_high_count > 0:
        verdict = "WARNING"
    elif total_records_found == 0:
        verdict = "NOT_FOUND"
    else:
        verdict = "OK"

    return {
        "site_id": normalized,
        "verdict": verdict,
        "has_issue": verdict in {"ISSUE", "WARNING"},
        "summary": {
            "total_active_issues": total_active_issues,
            "issue_tracker_active": len(active_issues),
            "issue_tracker_closed": len(closed_issues),
            "rsl_tracker_active": len(active_rsl),
            "rsl_tracker_closed": len(closed_rsl),
            "utilization_total": len(util_serialized),
            "utilization_high": util_high_count,
            "utilization_reported_issues": util_issue_count,
        },
        "issue_tracker": {
            "active": active_issues,
            "closed": closed_issues,
        },
        "rsl_tracker": {
            "active": active_rsl,
            "closed": closed_rsl,
        },
        "utilization": {
            "links": util_serialized,
        },
    }


@router.post("/import/{tracker_type}")
async def import_tracker_excel(
    tracker_type: str,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    tracker_key = tracker_type.strip().lower()
    if tracker_key not in {"issue_tracker", "rsl_tracker", "utilization"}:
        raise HTTPException(
            status_code=400,
            detail="Invalid tracker_type. Must be one of: issue_tracker, rsl_tracker, utilization",
        )

    if not file.filename or not file.filename.lower().endswith((".xlsx", ".xlsm")):
        raise HTTPException(status_code=400, detail="Only .xlsx Excel files are supported.")

    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    try:
        if tracker_key == "issue_tracker":
            sheet_name, rows = parse_issue_tracker_excel(content)
            model_cls = MwIssueTrackerRecord
            active_count = sum(1 for r in rows if r["is_active_issue"])
        elif tracker_key == "rsl_tracker":
            sheet_name, rows = parse_rsl_tracker_excel(content)
            model_cls = MwRslTrackerRecord
            active_count = sum(1 for r in rows if r["is_active_issue"])
        else:
            sheet_name, rows = parse_utilization_excel(content)
            model_cls = MwUtilizationRecord
            active_count = sum(1 for r in rows if r["has_reported_issue"] or r["is_high_utilization"])
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Failed to parse Excel file: {str(exc)}") from exc

    if not rows:
        raise HTTPException(status_code=400, detail=f"No valid data rows found in sheet '{sheet_name}'.")

    now = datetime.utcnow()
    for row in rows:
        row["imported_at"] = now

    try:
        db.query(model_cls).delete(synchronize_session=False)
        db.bulk_insert_mappings(model_cls, rows)

        batch = (
            db.query(TrackerImportBatch)
            .filter(TrackerImportBatch.tracker_type == tracker_key)
            .first()
        )
        if batch:
            batch.filename = file.filename
            batch.sheet_name = sheet_name
            batch.total_rows = len(rows)
            batch.active_rows = active_count
            batch.imported_by = current_user.username
            batch.imported_at = now
        else:
            db.add(
                TrackerImportBatch(
                    tracker_type=tracker_key,
                    filename=file.filename,
                    sheet_name=sheet_name,
                    total_rows=len(rows),
                    active_rows=active_count,
                    imported_by=current_user.username,
                    imported_at=now,
                )
            )

        create_audit_log(
            db,
            table_name=model_cls.__tablename__,
            record_id=0,
            action="import",
            current_user=current_user,
            new_values={
                "tracker_type": tracker_key,
                "filename": file.filename,
                "sheet_name": sheet_name,
                "total_rows": len(rows),
                "active_rows": active_count,
            },
        )
        db.commit()
    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Database import failed: {str(exc)}") from exc

    return {
        "message": f"Imported {len(rows)} rows from '{sheet_name}'",
        "tracker_type": tracker_key,
        "filename": file.filename,
        "sheet_name": sheet_name,
        "total_rows": len(rows),
        "active_rows": active_count,
        "imported_at": now.isoformat(),
    }
