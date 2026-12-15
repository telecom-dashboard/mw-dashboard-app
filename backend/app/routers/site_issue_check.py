from __future__ import annotations

from datetime import datetime

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from sqlalchemy import desc, func, or_
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.site_issue_tracker import (
    MwHighUtilizationRecord,
    MwIssueTrackerRecord,
    MwProtectionTrackerRecord,
    MwRslTrackerRecord,
    TrackerImportBatch,
)
from app.models.user import User
from app.routers.auth import require_admin, require_client_or_admin
from app.utils.audit import create_audit_log
from app.utils.site_issue_parser import (
    parse_high_utilization_excel,
    parse_issue_tracker_excel,
    parse_protection_tracker_excel,
    parse_rsl_tracker_excel,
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


def _serialize_high_util(rec: MwHighUtilizationRecord) -> dict:
    return {
        "id": rec.id,
        "link_id": rec.link_id,
        "link_ba": rec.link_ba,
        "tx_zone": rec.tx_zone,
        "vendor": rec.vendor,
        "capacity": rec.capacity,
        "bandwidth": rec.bandwidth,
        "identified_week": rec.identified_week,
        "capacity_of_link": rec.capacity_of_link,
        "throughput_mbps": rec.throughput_mbps,
        "planning_capacity": rec.planning_capacity,
        "utilization_status": rec.utilization_status,
        "planning_utilization": rec.planning_utilization,
        "case_close_week_no": rec.case_close_week_no,
        "mw_project_planning": rec.mw_project_planning,
        "mw_solution_final": rec.mw_solution_final,
        "mw_reroute_link_id": rec.mw_reroute_link_id,
        "mw_solution_temporary": rec.mw_solution_temporary,
        "issue_type": rec.issue_type,
        "issue_closed_date": rec.issue_closed_date,
        "wo_no": rec.wo_no,
        "is_high_utilization": rec.is_high_utilization,
        "has_reported_issue": rec.has_reported_issue,
    }


def _serialize_protection(rec: MwProtectionTrackerRecord) -> dict:
    return {
        "id": rec.id,
        "svlan": rec.svlan,
        "pop_to_pop_paths": rec.pop_to_pop_paths,
        "point_to_point_peering": rec.point_to_point_peering,
        "mw_link_ab": rec.mw_link_ab,
        "unique_link_id": rec.unique_link_id,
        "mw_vendor": rec.mw_vendor,
        "config": rec.config,
        "plan_capacity": rec.plan_capacity,
        "report_capacity": rec.report_capacity,
        "min_capacity_on_mw_paths": rec.min_capacity_on_mw_paths,
        "mw_link_status": rec.mw_link_status,
        "owner": rec.owner,
        "rca": rec.rca,
        "isis_protocol_status": rec.isis_protocol_status,
        "mw_remark": rec.mw_remark,
        "ip_mw_remark": rec.ip_mw_remark,
        "is_active_issue": rec.is_active_issue,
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

    hu_total = db.query(func.count(MwHighUtilizationRecord.id)).scalar() or 0
    hu_active = (
        db.query(func.count(MwHighUtilizationRecord.id))
        .filter(MwHighUtilizationRecord.is_high_utilization.is_(True))
        .scalar()
        or 0
    )
    hu_issues = (
        db.query(func.count(MwHighUtilizationRecord.id))
        .filter(MwHighUtilizationRecord.has_reported_issue.is_(True))
        .scalar()
        or 0
    )

    prot_total = db.query(func.count(MwProtectionTrackerRecord.id)).scalar() or 0
    prot_active = (
        db.query(func.count(MwProtectionTrackerRecord.id))
        .filter(MwProtectionTrackerRecord.is_active_issue.is_(True))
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
        "high_utilization": format_batch(
            "high_utilization",
            hu_total,
            hu_active,
            {"reported_issue_rows": hu_issues},
        ),
        "protection_tracker": format_batch("protection_tracker", prot_total, prot_active),
    }


@router.get("/rsl-tracker")
def list_rsl_tracker_records(
    q: str | None = Query(default=None, max_length=100),
    limit: int = Query(default=500, ge=1, le=2000),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_client_or_admin),
):
    del current_user

    query = db.query(MwRslTrackerRecord)
    if q and q.strip():
        raw_like = f"%{q.strip()}%"
        query = query.filter(
            or_(
                MwRslTrackerRecord.link_id.ilike(raw_like),
                MwRslTrackerRecord.region.ilike(raw_like),
                MwRslTrackerRecord.vendor.ilike(raw_like),
                MwRslTrackerRecord.status.ilike(raw_like),
                MwRslTrackerRecord.wo_number.ilike(raw_like),
            )
        )

    rows = (
        query.order_by(desc(MwRslTrackerRecord.is_active_issue), MwRslTrackerRecord.id)
        .limit(limit)
        .all()
    )
    return {
        "total": query.count(),
        "records": [_serialize_rsl(r) for r in rows],
    }


@router.get("/high-utilization")
def list_high_utilization_records(
    q: str | None = Query(default=None, max_length=100),
    limit: int = Query(default=500, ge=1, le=2000),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_client_or_admin),
):
    del current_user

    query = db.query(MwHighUtilizationRecord)
    if q and q.strip():
        raw_like = f"%{q.strip()}%"
        query = query.filter(
            or_(
                MwHighUtilizationRecord.link_id.ilike(raw_like),
                MwHighUtilizationRecord.link_ba.ilike(raw_like),
                MwHighUtilizationRecord.tx_zone.ilike(raw_like),
                MwHighUtilizationRecord.vendor.ilike(raw_like),
                MwHighUtilizationRecord.utilization_status.ilike(raw_like),
                MwHighUtilizationRecord.issue_type.ilike(raw_like),
                MwHighUtilizationRecord.wo_no.ilike(raw_like),
                MwHighUtilizationRecord.mw_reroute_link_id.ilike(raw_like),
            )
        )

    rows = (
        query.order_by(
            desc(MwHighUtilizationRecord.has_reported_issue),
            desc(MwHighUtilizationRecord.is_high_utilization),
            MwHighUtilizationRecord.id,
        )
        .limit(limit)
        .all()
    )
    return {
        "total": query.count(),
        "records": [_serialize_high_util(r) for r in rows],
    }


@router.get("/protection-tracker")
def list_protection_tracker_records(
    q: str | None = Query(default=None, max_length=100),
    limit: int = Query(default=500, ge=1, le=2000),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_client_or_admin),
):
    del current_user

    query = db.query(MwProtectionTrackerRecord)
    if q and q.strip():
        raw_like = f"%{q.strip()}%"
        query = query.filter(
            or_(
                MwProtectionTrackerRecord.svlan.ilike(raw_like),
                MwProtectionTrackerRecord.pop_to_pop_paths.ilike(raw_like),
                MwProtectionTrackerRecord.point_to_point_peering.ilike(raw_like),
                MwProtectionTrackerRecord.mw_link_ab.ilike(raw_like),
                MwProtectionTrackerRecord.unique_link_id.ilike(raw_like),
                MwProtectionTrackerRecord.mw_vendor.ilike(raw_like),
                MwProtectionTrackerRecord.mw_link_status.ilike(raw_like),
                MwProtectionTrackerRecord.isis_protocol_status.ilike(raw_like),
                MwProtectionTrackerRecord.owner.ilike(raw_like),
                MwProtectionTrackerRecord.rca.ilike(raw_like),
            )
        )

    rows = (
        query.order_by(
            desc(MwProtectionTrackerRecord.is_active_issue),
            MwProtectionTrackerRecord.id,
        )
        .limit(limit)
        .all()
    )
    return {
        "total": query.count(),
        "records": [_serialize_protection(r) for r in rows],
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

    hu_rows = (
        db.query(MwHighUtilizationRecord)
        .filter(
            or_(
                MwHighUtilizationRecord.searchable_sites.ilike(token_like),
                MwHighUtilizationRecord.link_id.ilike(raw_like),
                MwHighUtilizationRecord.link_ba.ilike(raw_like),
                MwHighUtilizationRecord.mw_reroute_link_id.ilike(raw_like),
            )
        )
        .order_by(
            desc(MwHighUtilizationRecord.has_reported_issue),
            desc(MwHighUtilizationRecord.is_high_utilization),
            MwHighUtilizationRecord.id,
        )
        .all()
    )

    prot_rows = (
        db.query(MwProtectionTrackerRecord)
        .filter(
            or_(
                MwProtectionTrackerRecord.searchable_sites.ilike(token_like),
                MwProtectionTrackerRecord.pop_to_pop_paths.ilike(raw_like),
                MwProtectionTrackerRecord.point_to_point_peering.ilike(raw_like),
                MwProtectionTrackerRecord.mw_link_ab.ilike(raw_like),
                MwProtectionTrackerRecord.unique_link_id.ilike(raw_like),
            )
        )
        .order_by(
            desc(MwProtectionTrackerRecord.is_active_issue),
            MwProtectionTrackerRecord.id,
        )
        .all()
    )

    active_issues = [_serialize_issue(r) for r in issue_rows if r.is_active_issue]
    closed_issues = [_serialize_issue(r) for r in issue_rows if not r.is_active_issue]

    active_rsl = [_serialize_rsl(r) for r in rsl_rows if r.is_active_issue]
    closed_rsl = [_serialize_rsl(r) for r in rsl_rows if not r.is_active_issue]

    hu_serialized = [_serialize_high_util(r) for r in hu_rows]
    hu_active_count = sum(1 for r in hu_rows if r.is_high_utilization)
    hu_issue_count = sum(1 for r in hu_rows if r.has_reported_issue)

    active_prot = [_serialize_protection(r) for r in prot_rows if r.is_active_issue]
    working_prot = [_serialize_protection(r) for r in prot_rows if not r.is_active_issue]

    total_records_found = len(issue_rows) + len(rsl_rows) + len(hu_rows) + len(prot_rows)
    total_active_issues = (
        len(active_issues) + len(active_rsl) + hu_issue_count + len(active_prot)
    )

    if total_active_issues > 0:
        verdict = "ISSUE"
    elif hu_active_count > 0:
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
            "high_utilization_total": len(hu_serialized),
            "high_utilization_active": hu_active_count,
            "high_utilization_reported_issues": hu_issue_count,
            "protection_tracker_active": len(active_prot),
            "protection_tracker_working": len(working_prot),
        },
        "issue_tracker": {
            "active": active_issues,
            "closed": closed_issues,
        },
        "rsl_tracker": {
            "active": active_rsl,
            "closed": closed_rsl,
        },
        "high_utilization": {
            "links": hu_serialized,
        },
        "protection_tracker": {
            "active": active_prot,
            "working": working_prot,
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
    if tracker_key == "utilization":
        tracker_key = "high_utilization"

    if tracker_key not in {
        "issue_tracker",
        "rsl_tracker",
        "high_utilization",
        "protection_tracker",
    }:
        raise HTTPException(
            status_code=400,
            detail="Invalid tracker_type. Must be one of: issue_tracker, rsl_tracker, high_utilization, protection_tracker",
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
        elif tracker_key == "high_utilization":
            sheet_name, rows = parse_high_utilization_excel(content)
            model_cls = MwHighUtilizationRecord
            active_count = sum(1 for r in rows if r["is_high_utilization"])
        else:
            sheet_name, rows = parse_protection_tracker_excel(content)
            model_cls = MwProtectionTrackerRecord
            active_count = sum(1 for r in rows if r["is_active_issue"])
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
