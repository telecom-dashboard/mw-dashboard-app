from __future__ import annotations

from datetime import datetime

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from sqlalchemy import and_, case, desc, func, or_
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.site_issue_tracker import (
    MwHighUtilizationRecord,
    MwIssueTrackerRecord,
    MwProtectionTrackerRecord,
    MwRslTrackerRecord,
    MwUtilizationRecord,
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
    parse_weekly_utilization_excel,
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


def _serialize_weekly_util(rec: MwUtilizationRecord) -> dict:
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
        "link_name_ba": rec.link_name_ba,
        "status": rec.status,
        "remarks": rec.remarks,
        "link_type": rec.link_type,
        "max_actual_capacity_mbps": rec.max_actual_capacity_mbps,
        "media_type": rec.media_type,
        "modulation": rec.modulation,
        "channel_width": rec.channel_width,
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

    wu_total = db.query(func.count(MwUtilizationRecord.id)).scalar() or 0
    wu_over = (
        db.query(func.count(MwUtilizationRecord.id))
        .filter(MwUtilizationRecord.is_high_utilization.is_(True))
        .scalar()
        or 0
    )
    wu_issues = (
        db.query(func.count(MwUtilizationRecord.id))
        .filter(MwUtilizationRecord.has_reported_issue.is_(True))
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
        if not b and key == "weekly_utilization":
            b = batches.get("utilization")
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
        "weekly_utilization": format_batch(
            "weekly_utilization",
            wu_total,
            wu_over,
            {
                "under_utilized_rows": max(0, wu_total - wu_over),
                "reported_issue_rows": wu_issues,
            },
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


@router.get("/protection-check")
def check_protection_links(
    q: str | None = Query(default=None, max_length=120),
    status_filter: str = Query(
        default="all",
        pattern="^(all|issue|working|mw_down)$",
    ),
    svlan: str | None = Query(default=None, max_length=100),
    limit: int = Query(default=500, ge=1, le=2000),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_client_or_admin),
):
    """
    Dedicated Protection Links & POP-to-POP Topology endpoint:
    - Answers in 1 click whether a Link ID or Site ID is on a protection path.
    - Computes multi-route awareness (which POP-to-POP routes share each MW link/node).
    - Returns complete route hops (`topology_records`) for POP-to-POP visual topology.
    """
    del current_user

    all_rows = (
        db.query(MwProtectionTrackerRecord)
        .order_by(MwProtectionTrackerRecord.id.asc())
        .all()
    )

    def _canonical_link_key(rec: MwProtectionTrackerRecord) -> str:
        raw = (rec.mw_link_ab or rec.unique_link_id or "").strip()
        return raw.upper()

    def _route_key(rec: MwProtectionTrackerRecord) -> str:
        sv = (rec.svlan or "").strip()
        pop = (rec.pop_to_pop_paths or "").strip()
        return f"{sv}::{pop}"

    def _is_mw_issue(rec: MwProtectionTrackerRecord) -> bool:
        s = (rec.mw_link_status or "").strip().lower()
        return bool(s and s != "working")

    # Build global multi-route index across ALL protection records
    link_routes_map: dict[str, list[dict]] = {}
    link_route_seen: dict[str, set[str]] = {}
    routes_summary_map: dict[str, dict] = {}
    records_by_route: dict[str, list[MwProtectionTrackerRecord]] = {}

    for rec in all_rows:
        r_key = _route_key(rec)
        sv_clean = (rec.svlan or "").strip()
        pop_clean = (rec.pop_to_pop_paths or "").strip()
        is_issue = _is_mw_issue(rec)

        records_by_route.setdefault(r_key, []).append(rec)

        if r_key not in routes_summary_map:
            routes_summary_map[r_key] = {
                "route_key": r_key,
                "svlan": sv_clean,
                "pop_to_pop_paths": pop_clean,
                "hop_count": 0,
                "issue_count": 0,
                "min_capacity": rec.min_capacity_on_mw_paths or "-",
            }
        routes_summary_map[r_key]["hop_count"] += 1
        if is_issue:
            routes_summary_map[r_key]["issue_count"] += 1
        if (
            routes_summary_map[r_key]["min_capacity"] == "-"
            and rec.min_capacity_on_mw_paths
        ):
            routes_summary_map[r_key]["min_capacity"] = rec.min_capacity_on_mw_paths

        l_key = _canonical_link_key(rec)
        if l_key:
            seen = link_route_seen.setdefault(l_key, set())
            if r_key not in seen:
                seen.add(r_key)
                link_routes_map.setdefault(l_key, []).append(
                    {
                        "route_key": r_key,
                        "svlan": sv_clean,
                        "pop_to_pop_paths": pop_clean,
                    }
                )

    routes_list = sorted(
        routes_summary_map.values(),
        key=lambda item: (
            -item["issue_count"],
            item["svlan"] or "ZZZ",
            item["pop_to_pop_paths"] or "",
        ),
    )

    # Filter matching records for search query `q`
    query_clean = q.strip() if q and q.strip() else ""
    if query_clean:
        q_lower = query_clean.lower()
        q_upper = query_clean.upper()
        token_needle = f" {q_upper} "

        def _matches_query(rec: MwProtectionTrackerRecord) -> bool:
            if rec.searchable_sites and token_needle in rec.searchable_sites.upper():
                return True
            fields = (
                rec.svlan,
                rec.pop_to_pop_paths,
                rec.point_to_point_peering,
                rec.mw_link_ab,
                rec.unique_link_id,
                rec.mw_vendor,
                rec.mw_link_status,
                rec.owner,
                rec.rca,
                rec.mw_remark,
                rec.ip_mw_remark,
            )
            return any(f and q_lower in f.lower() for f in fields)

        matched_rows = [r for r in all_rows if _matches_query(r)]
    else:
        matched_rows = list(all_rows)

    # Compute dropdown routes_list scoped to the search query + status filter (before SVLAN isolation)
    # so searching MWW3128 only lists its 3 matched routes in the dropdown, even after isolating 1 SVLAN.
    if status_filter in {"issue", "mw_down"}:
        dropdown_scoped_rows = [r for r in matched_rows if _is_mw_issue(r)]
    elif status_filter == "working":
        dropdown_scoped_rows = [r for r in matched_rows if not _is_mw_issue(r)]
    else:
        dropdown_scoped_rows = matched_rows

    dropdown_route_keys = {_route_key(r) for r in dropdown_scoped_rows}
    routes_list = [r for r in routes_list if r["route_key"] in dropdown_route_keys]

    svlan_clean = svlan.strip() if svlan and svlan.strip() else ""
    if svlan_clean:
        sv_lower = svlan_clean.lower()
        matched_rows = [
            r for r in matched_rows if (r.svlan or "").strip().lower() == sv_lower
        ]

    total_links = len(matched_rows)
    active_issues = sum(1 for r in matched_rows if _is_mw_issue(r))
    working_links = max(0, total_links - active_issues)
    matched_route_keys = {_route_key(r) for r in matched_rows}
    total_routes = len(matched_route_keys)

    matched_link_keys = {
        _canonical_link_key(r) for r in matched_rows if _canonical_link_key(r)
    }
    shared_links_count = sum(
        1 for lk in matched_link_keys if len(link_routes_map.get(lk, [])) > 1
    )

    # Apply status filter for list/table view
    if status_filter in {"issue", "mw_down"}:
        filtered_rows = [r for r in matched_rows if _is_mw_issue(r)]
    elif status_filter == "working":
        filtered_rows = [r for r in matched_rows if not _is_mw_issue(r)]
    else:
        filtered_rows = matched_rows

    route_first_id: dict[str, int] = {}
    route_has_issue: dict[str, bool] = {}
    for rec in all_rows:
        rk = _route_key(rec)
        if rk not in route_first_id:
            route_first_id[rk] = rec.id
        if _is_mw_issue(rec):
            route_has_issue[rk] = True

    filtered_rows.sort(
        key=lambda r: (
            0 if route_has_issue.get(_route_key(r), False) else 1,
            route_first_id.get(_route_key(r), r.id),
            r.id,
        )
    )
    filtered_total = len(filtered_rows)
    paged_rows = filtered_rows[offset : offset + limit]

    # Build topology_records: complete POP-to-POP chains for all matched routes
    # so searching a single Site ID or Link ID displays the FULL POP-to-POP routes passing through it.
    if query_clean or svlan_clean or status_filter != "all":
        topo_route_keys = sorted(
            {_route_key(r) for r in filtered_rows},
            key=lambda rk: (
                0 if route_has_issue.get(rk, False) else 1,
                route_first_id.get(rk, 0),
            ),
        )
        topology_rows: list[MwProtectionTrackerRecord] = []
        for rk in topo_route_keys:
            topology_rows.extend(records_by_route.get(rk, []))
    else:
        topology_rows = list(all_rows)

    def _serialize_enriched(rec: MwProtectionTrackerRecord) -> dict:
        item = _serialize_protection(rec)
        l_key = _canonical_link_key(rec)
        routes_for_link = link_routes_map.get(l_key, [])
        item["is_mw_issue"] = _is_mw_issue(rec)
        item["route_key"] = _route_key(rec)
        item["routes_on_link"] = routes_for_link
        item["route_count_on_link"] = len(routes_for_link)
        return item

    verdict = None
    if query_clean:
        if total_links == 0:
            verdict = "NOT_ON_PROTECTION"
        elif active_issues > 0:
            verdict = "ON_PROTECTION_ISSUE"
        else:
            verdict = "ON_PROTECTION_OK"

    return {
        "query": query_clean,
        "status_filter": status_filter,
        "svlan": svlan_clean,
        "verdict": verdict,
        "summary": {
            "total_links": total_links,
            "total_routes": total_routes,
            "active_issues": active_issues,
            "working_links": working_links,
            "shared_links_count": shared_links_count,
            "filtered_total": filtered_total,
        },
        "routes_list": routes_list,
        "records": [_serialize_enriched(r) for r in paged_rows],
        "topology_records": [_serialize_enriched(r) for r in topology_rows],
    }


@router.get("/utilization-check")
def check_all_link_utilization(
    q: str | None = Query(default=None, max_length=120),
    usage_filter: str = Query(default="all", pattern="^(all|over|under|issue|80_90|gt_90)$"),
    vendor: str | None = Query(default=None, max_length=100),
    limit: int = Query(default=200, ge=1, le=1000),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_client_or_admin),
):
    """
    Dedicated Utilization Check endpoint:
    Returns ALL matching radio links (both over-utilized >=70% and under-utilized <70%)
    from MW Weekly Utilization Report, plus vendor-wise 80-90% and >90% counts
    and matching High Utilization Tracker rows.
    """
    del current_user

    base_q = db.query(MwUtilizationRecord)
    hu_rows: list[MwHighUtilizationRecord] = []

    if q and q.strip():
        normalized = q.strip().upper()
        token_like = f"% {normalized} %"
        raw_like = f"%{q.strip()}%"
        base_q = base_q.filter(
            or_(
                MwUtilizationRecord.searchable_sites.ilike(token_like),
                MwUtilizationRecord.site_a.ilike(raw_like),
                MwUtilizationRecord.site_b.ilike(raw_like),
                MwUtilizationRecord.link_name_ab.ilike(raw_like),
                MwUtilizationRecord.link_name_ba.ilike(raw_like),
                MwUtilizationRecord.pba_site_id.ilike(raw_like),
                MwUtilizationRecord.township.ilike(raw_like),
                MwUtilizationRecord.state_province.ilike(raw_like),
                MwUtilizationRecord.zone.ilike(raw_like),
                MwUtilizationRecord.tx_vendor.ilike(raw_like),
                MwUtilizationRecord.ring_id.ilike(raw_like),
            )
        )
        hu_rows = (
            db.query(MwHighUtilizationRecord)
            .filter(
                or_(
                    MwHighUtilizationRecord.searchable_sites.ilike(token_like),
                    MwHighUtilizationRecord.link_id.ilike(raw_like),
                    MwHighUtilizationRecord.link_ba.ilike(raw_like),
                    MwHighUtilizationRecord.mw_reroute_link_id.ilike(raw_like),
                    MwHighUtilizationRecord.tx_zone.ilike(raw_like),
                    MwHighUtilizationRecord.vendor.ilike(raw_like),
                )
            )
            .order_by(
                desc(MwHighUtilizationRecord.has_reported_issue),
                desc(MwHighUtilizationRecord.is_high_utilization),
                MwHighUtilizationRecord.id,
            )
            .limit(200)
            .all()
        )

    effective_pct = func.coalesce(
        MwUtilizationRecord.max_week_pct,
        MwUtilizationRecord.max4_avg_pct,
    )
    band_80_90_cond = and_(effective_pct >= 80.0, effective_pct <= 90.0)
    gt_90_cond = effective_pct > 90.0

    total_links = base_q.count()
    over_utilized = base_q.filter(MwUtilizationRecord.is_high_utilization.is_(True)).count()
    under_utilized = max(0, total_links - over_utilized)
    reported_issues = base_q.filter(MwUtilizationRecord.has_reported_issue.is_(True)).count()
    band_80_90_count = base_q.filter(band_80_90_cond).count()
    gt_90_count = base_q.filter(gt_90_cond).count()

    vendor_expr = func.coalesce(
        func.nullif(func.trim(MwUtilizationRecord.tx_vendor), ""),
        "Unknown",
    )
    vendor_rows = (
        base_q.with_entities(
            vendor_expr.label("vendor"),
            func.count(MwUtilizationRecord.id).label("total_links"),
            func.sum(case((band_80_90_cond, 1), else_=0)).label("band_80_90"),
            func.sum(case((gt_90_cond, 1), else_=0)).label("gt_90"),
            func.sum(
                case((MwUtilizationRecord.is_high_utilization.is_(True), 1), else_=0)
            ).label("over_utilized"),
        )
        .group_by(vendor_expr)
        .all()
    )
    vendor_breakdown = [
        {
            "vendor": row.vendor,
            "total_links": int(row.total_links or 0),
            "band_80_90": int(row.band_80_90 or 0),
            "gt_90": int(row.gt_90 or 0),
            "over_utilized": int(row.over_utilized or 0),
        }
        for row in vendor_rows
    ]
    vendor_breakdown.sort(
        key=lambda item: (-(item["gt_90"] + item["band_80_90"]), -item["total_links"], item["vendor"])
    )

    vendor_clean = vendor.strip() if vendor and vendor.strip() else ""
    filtered_q = base_q
    if vendor_clean:
        if vendor_clean.lower() == "unknown":
            filtered_q = filtered_q.filter(
                or_(
                    MwUtilizationRecord.tx_vendor.is_(None),
                    func.trim(MwUtilizationRecord.tx_vendor) == "",
                )
            )
        else:
            filtered_q = filtered_q.filter(
                func.lower(func.trim(MwUtilizationRecord.tx_vendor)) == vendor_clean.lower()
            )

    if usage_filter == "over":
        filtered_q = filtered_q.filter(MwUtilizationRecord.is_high_utilization.is_(True))
    elif usage_filter == "under":
        filtered_q = filtered_q.filter(MwUtilizationRecord.is_high_utilization.is_(False))
    elif usage_filter == "issue":
        filtered_q = filtered_q.filter(MwUtilizationRecord.has_reported_issue.is_(True))
    elif usage_filter == "80_90":
        filtered_q = filtered_q.filter(band_80_90_cond)
    elif usage_filter == "gt_90":
        filtered_q = filtered_q.filter(gt_90_cond)

    filtered_total = filtered_q.count()
    rows = (
        filtered_q.order_by(
            desc(MwUtilizationRecord.is_high_utilization),
            desc(effective_pct).nullslast(),
            MwUtilizationRecord.id,
        )
        .offset(offset)
        .limit(limit)
        .all()
    )

    return {
        "query": q.strip() if q else "",
        "usage_filter": usage_filter,
        "vendor": vendor_clean,
        "summary": {
            "total_links": total_links,
            "over_utilized": over_utilized,
            "under_utilized": under_utilized,
            "reported_issues": reported_issues,
            "band_80_90": band_80_90_count,
            "gt_90": gt_90_count,
            "filtered_total": filtered_total,
            "high_utilization_tracker_matches": len(hu_rows),
        },
        "vendor_breakdown": vendor_breakdown,
        "records": [_serialize_weekly_util(r) for r in rows],
        "high_utilization_records": [_serialize_high_util(r) for r in hu_rows],
    }


@router.get("/lookup")
def lookup_site_issues(
    site_id: str = Query(..., min_length=2, max_length=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_client_or_admin),
):
    """
    1-Click Site Issue Check:
    Only returns over-utilized (>=70%) or reported-issue links from MW Weekly Utilization Report.
    Under-utilized (<70%) links are intentionally excluded here and viewed on the Utilization Check page.
    """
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

    wu_all_rows = (
        db.query(MwUtilizationRecord)
        .filter(
            or_(
                MwUtilizationRecord.searchable_sites.ilike(token_like),
                MwUtilizationRecord.site_a.ilike(raw_like),
                MwUtilizationRecord.site_b.ilike(raw_like),
                MwUtilizationRecord.pba_site_id.ilike(raw_like),
                MwUtilizationRecord.link_name_ab.ilike(raw_like),
                MwUtilizationRecord.link_name_ba.ilike(raw_like),
            )
        )
        .order_by(
            desc(MwUtilizationRecord.has_reported_issue),
            desc(MwUtilizationRecord.is_high_utilization),
            desc(MwUtilizationRecord.max_week_pct).nullslast(),
        )
        .all()
    )

    # Site Issue Check page ONLY shows weekly utilization links >= 70% or with reported issues
    wu_issue_rows = [
        r for r in wu_all_rows if r.is_high_utilization or r.has_reported_issue
    ]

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

    wu_over_serialized = [_serialize_weekly_util(r) for r in wu_issue_rows]
    wu_over_count = sum(1 for r in wu_issue_rows if r.is_high_utilization)
    wu_reported_issue_count = sum(1 for r in wu_issue_rows if r.has_reported_issue)

    active_prot = [_serialize_protection(r) for r in prot_rows if r.is_active_issue]
    working_prot = [_serialize_protection(r) for r in prot_rows if not r.is_active_issue]

    total_records_found = (
        len(issue_rows) + len(rsl_rows) + len(hu_rows) + len(wu_all_rows) + len(prot_rows)
    )
    total_active_issues = (
        len(active_issues)
        + len(active_rsl)
        + hu_issue_count
        + wu_reported_issue_count
        + len(active_prot)
    )
    total_high_util_warnings = hu_active_count + wu_over_count

    if total_active_issues > 0:
        verdict = "ISSUE"
    elif total_high_util_warnings > 0:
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
            "weekly_utilization_over_70": wu_over_count,
            "weekly_utilization_total_links": len(wu_all_rows),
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
        "weekly_utilization": {
            "issues": wu_over_serialized,
            "total_links_for_site": len(wu_all_rows),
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
        tracker_key = "weekly_utilization"

    if tracker_key not in {
        "issue_tracker",
        "rsl_tracker",
        "high_utilization",
        "weekly_utilization",
        "protection_tracker",
    }:
        raise HTTPException(
            status_code=400,
            detail="Invalid tracker_type. Must be one of: issue_tracker, rsl_tracker, high_utilization, weekly_utilization, protection_tracker",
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
        elif tracker_key == "weekly_utilization":
            sheet_name, rows = parse_weekly_utilization_excel(content)
            model_cls = MwUtilizationRecord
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
