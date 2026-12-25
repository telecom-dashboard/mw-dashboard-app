from __future__ import annotations

from typing import Any

from sqlalchemy.orm import Session

from app.models.site_issue_tracker import (
    MwHighUtilizationRecord,
    MwIssueTrackerRecord,
    MwProtectionTrackerRecord,
    MwRslTrackerRecord,
    MwUtilizationRecord,
)


def _clean(value: Any) -> str:
    if value is None:
        return ""
    return str(value).strip()


def _extract_key_from_dict(tracker_key: str, row: dict[str, Any]) -> str:
    if tracker_key == "issue_tracker":
        return "|".join(
            [
                _clean(row.get("link_id") or row.get("issue_site_id") or row.get("site_a")).upper(),
                _clean(row.get("issue_type")).upper(),
                _clean(row.get("escalated_date")).upper(),
            ]
        )
    if tracker_key == "rsl_tracker":
        return _clean(row.get("link_id")).upper()
    if tracker_key == "high_utilization":
        return _clean(row.get("link_id") or row.get("link_ba")).upper()
    if tracker_key == "weekly_utilization":
        return _clean(
            row.get("link_name_ab")
            or f"{_clean(row.get('site_a'))}-{_clean(row.get('site_b'))}"
        ).upper()
    # protection_tracker
    return "|".join(
        [
            _clean(row.get("svlan")).upper(),
            _clean(row.get("mw_link_ab") or row.get("unique_link_id")).upper(),
        ]
    )


def _extract_existing_summary(
    db: Session,
    tracker_key: str,
) -> tuple[int, int, set[str], set[str]]:
    """
    Returns (existing_total, existing_active, existing_keys, existing_critical_keys).
    """
    existing_keys: set[str] = set()
    existing_critical_keys: set[str] = set()
    existing_active = 0

    if tracker_key == "issue_tracker":
        rows = db.query(
            MwIssueTrackerRecord.link_id,
            MwIssueTrackerRecord.issue_site_id,
            MwIssueTrackerRecord.site_a,
            MwIssueTrackerRecord.issue_type,
            MwIssueTrackerRecord.escalated_date,
            MwIssueTrackerRecord.is_active_issue,
        ).all()
        for r in rows:
            key = "|".join(
                [
                    _clean(r.link_id or r.issue_site_id or r.site_a).upper(),
                    _clean(r.issue_type).upper(),
                    _clean(r.escalated_date).upper(),
                ]
            )
            if key.strip("|"):
                existing_keys.add(key)
            if r.is_active_issue:
                existing_active += 1
                if key.strip("|"):
                    existing_critical_keys.add(key)
        return len(rows), existing_active, existing_keys, existing_critical_keys

    if tracker_key == "rsl_tracker":
        rows = db.query(
            MwRslTrackerRecord.link_id,
            MwRslTrackerRecord.is_active_issue,
        ).all()
        for r in rows:
            key = _clean(r.link_id).upper()
            if key:
                existing_keys.add(key)
            if r.is_active_issue:
                existing_active += 1
                if key:
                    existing_critical_keys.add(key)
        return len(rows), existing_active, existing_keys, existing_critical_keys

    if tracker_key == "high_utilization":
        rows = db.query(
            MwHighUtilizationRecord.link_id,
            MwHighUtilizationRecord.link_ba,
            MwHighUtilizationRecord.is_high_utilization,
            MwHighUtilizationRecord.has_reported_issue,
        ).all()
        for r in rows:
            key = _clean(r.link_id or r.link_ba).upper()
            if key:
                existing_keys.add(key)
            if r.is_high_utilization:
                existing_active += 1
            if r.is_high_utilization or r.has_reported_issue:
                if key:
                    existing_critical_keys.add(key)
        return len(rows), existing_active, existing_keys, existing_critical_keys

    if tracker_key == "weekly_utilization":
        rows = db.query(
            MwUtilizationRecord.link_name_ab,
            MwUtilizationRecord.site_a,
            MwUtilizationRecord.site_b,
            MwUtilizationRecord.is_high_utilization,
            MwUtilizationRecord.max_week_pct,
            MwUtilizationRecord.max4_avg_pct,
        ).all()
        for r in rows:
            key = _clean(r.link_name_ab or f"{_clean(r.site_a)}-{_clean(r.site_b)}").upper()
            if key and key != "-":
                existing_keys.add(key)
            if r.is_high_utilization:
                existing_active += 1
            eff_pct = r.max_week_pct if r.max_week_pct is not None else r.max4_avg_pct
            if eff_pct is not None and eff_pct > 90.0 and key and key != "-":
                existing_critical_keys.add(key)
        return len(rows), existing_active, existing_keys, existing_critical_keys

    # protection_tracker
    rows = db.query(
        MwProtectionTrackerRecord.svlan,
        MwProtectionTrackerRecord.mw_link_ab,
        MwProtectionTrackerRecord.unique_link_id,
        MwProtectionTrackerRecord.is_active_issue,
    ).all()
    for r in rows:
        key = "|".join(
            [
                _clean(r.svlan).upper(),
                _clean(r.mw_link_ab or r.unique_link_id).upper(),
            ]
        )
        if key.strip("|"):
            existing_keys.add(key)
        if r.is_active_issue:
            existing_active += 1
            if key.strip("|"):
                existing_critical_keys.add(key)
    return len(rows), existing_active, existing_keys, existing_critical_keys


def compute_tracker_diff_preview(
    db: Session,
    tracker_key: str,
    sheet_name: str,
    filename: str,
    new_rows: list[dict[str, Any]],
) -> dict[str, Any]:
    """
    Compares parsed Excel rows against the current PostgreSQL table for `tracker_key`
    without modifying the database.
    """
    prev_total, prev_active, prev_keys, prev_critical_keys = _extract_existing_summary(
        db, tracker_key
    )

    new_keys: set[str] = set()
    missing_key_rows = 0
    new_active = 0
    new_critical_items: list[dict[str, str]] = []
    seen_critical_keys: set[str] = set()

    for row in new_rows:
        key = _extract_key_from_dict(tracker_key, row)
        if not key or not key.strip("|-"):
            missing_key_rows += 1
        else:
            new_keys.add(key)

        if tracker_key in {"issue_tracker", "rsl_tracker", "protection_tracker"}:
            is_active = bool(row.get("is_active_issue"))
            if is_active:
                new_active += 1
                if key and key not in prev_critical_keys and key not in seen_critical_keys:
                    seen_critical_keys.add(key)
                    if tracker_key == "issue_tracker":
                        new_critical_items.append(
                            {
                                "label": _clean(row.get("link_id") or row.get("issue_site_id") or key),
                                "detail": f"{_clean(row.get('issue_type') or 'Active Issue')} ({_clean(row.get('current_status') or 'Open')})",
                                "severity": "issue",
                            }
                        )
                    elif tracker_key == "rsl_tracker":
                        new_critical_items.append(
                            {
                                "label": _clean(row.get("link_id") or key),
                                "detail": f"RSL Diff: {_clean(row.get('rsl_difference') or '-')} | {_clean(row.get('status') or 'Open')}",
                                "severity": "issue",
                            }
                        )
                    else:
                        new_critical_items.append(
                            {
                                "label": f"SVLAN {_clean(row.get('svlan') or '-')} • {_clean(row.get('mw_link_ab') or row.get('unique_link_id'))}",
                                "detail": _clean(row.get("mw_link_status") or "Down / Issue"),
                                "severity": "issue",
                            }
                        )
        elif tracker_key == "high_utilization":
            is_high = bool(row.get("is_high_utilization"))
            has_issue = bool(row.get("has_reported_issue"))
            if is_high:
                new_active += 1
            if (is_high or has_issue) and key and key not in prev_critical_keys and key not in seen_critical_keys:
                seen_critical_keys.add(key)
                new_critical_items.append(
                    {
                        "label": _clean(row.get("link_id") or row.get("link_ba") or key),
                        "detail": f"{_clean(row.get('vendor') or '-')} • {_clean(row.get('utilization_status') or row.get('issue_type') or 'High Util')}",
                        "severity": "warning",
                    }
                )
        else:
            # weekly_utilization
            is_high = bool(row.get("is_high_utilization"))
            if is_high:
                new_active += 1
            eff_pct = (
                row.get("max_week_pct")
                if row.get("max_week_pct") is not None
                else row.get("max4_avg_pct")
            )
            if (
                eff_pct is not None
                and float(eff_pct) > 90.0
                and key
                and key not in prev_critical_keys
                and key not in seen_critical_keys
            ):
                seen_critical_keys.add(key)
                new_critical_items.append(
                    {
                        "label": _clean(row.get("link_name_ab") or key),
                        "detail": f"{float(eff_pct):.1f}% ({_clean(row.get('tx_vendor') or 'Unknown')})",
                        "severity": "critical",
                    }
                )

    added_keys = sorted(new_keys - prev_keys)
    removed_keys = sorted(prev_keys - new_keys)

    warnings: list[str] = []
    if missing_key_rows > 0:
        warnings.append(
            f"{missing_key_rows} row(s) have blank/missing primary link or site identifiers."
        )
    if prev_total > 0 and len(new_rows) < int(prev_total * 0.5):
        warnings.append(
            f"Row count drops by more than 50% ({prev_total:,} -> {len(new_rows):,}). Double-check you selected the right sheet/file."
        )

    return {
        "tracker_type": tracker_key,
        "filename": filename,
        "sheet_name": sheet_name,
        "previous_total": prev_total,
        "new_total": len(new_rows),
        "row_delta": len(new_rows) - prev_total,
        "previous_active": prev_active,
        "new_active": new_active,
        "active_delta": new_active - prev_active,
        "added_count": len(added_keys),
        "removed_count": len(removed_keys),
        "sample_added": [k.replace("|", " • ") for k in added_keys[:10]],
        "sample_removed": [k.replace("|", " • ") for k in removed_keys[:10]],
        "new_critical_count": len(new_critical_items),
        "new_critical_items": new_critical_items[:15],
        "warnings": warnings,
    }
