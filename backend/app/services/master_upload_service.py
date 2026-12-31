from __future__ import annotations

import io
import time
from datetime import datetime
from typing import Any

from openpyxl import load_workbook
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.mw_link_summary import MwLinkSummary
from app.models.mw_total_link import MwTotalLink
from app.models.site_connectivity import SiteConnectivity
from app.models.site_dependency import SiteDependency
from app.models.user import User
from app.utils.audit import create_audit_log
from app.utils.mw_link_summary_column_map import (
    FLOAT_COLUMNS as LINK_SUMMARY_FLOAT_COLUMNS,
    MW_LINK_SUMMARY_COLUMN_MAP,
)
from app.utils.mw_total_link_column_map import (
    MW_TOTAL_LINK_COLUMN_MAP,
    derive_protocol_from_sitea,
)


def _clean_str(value: Any) -> str | None:
    if value is None:
        return None
    text = str(value).strip()
    return text if text else None


def _clean_int(value: Any) -> int | None:
    if value is None:
        return None
    text = str(value).strip()
    if not text:
        return None
    try:
        return int(float(text))
    except Exception:
        return None


def _clean_float(value: Any) -> float | None:
    if value is None:
        return None
    if isinstance(value, (int, float)):
        return float(value)
    text = str(value).strip()
    if not text:
        return None
    try:
        return float(text)
    except Exception:
        return None


def _to_bool(value: Any) -> bool:
    if value is None:
        return False
    if isinstance(value, bool):
        return value
    if isinstance(value, (int, float)):
        return bool(value)
    return str(value).strip().lower() in {
        "true",
        "1",
        "yes",
        "y",
        "exist",
        "exists",
        "in path",
    }


def _ordinal(n: int) -> str:
    if 10 <= (n % 100) <= 20:
        suffix = "th"
    else:
        suffix = {1: "st", 2: "nd", 3: "rd"}.get(n % 10, "th")
    return f"{n}{suffix}"


def _find_sheet_name(sheetnames: list[str], candidates: tuple[str, ...]) -> str | None:
    lower_map = {name.strip().lower(): name for name in sheetnames}
    for cand in candidates:
        matched = lower_map.get(cand.strip().lower())
        if matched:
            return matched
    return None


def _parse_link_summary_sheet(ws) -> tuple[list[dict[str, Any]], dict[str, int]]:
    rows_iter = ws.iter_rows(values_only=True)
    header_row = next(rows_iter, None)
    if not header_row:
        return [], {}

    # Exact first 60 columns only (ignore trailing duplicate cols 61-62)
    header_slice = list(header_row[:60])
    normalized_map = {k.strip().lower(): v for k, v in MW_LINK_SUMMARY_COLUMN_MAP.items()}
    col_indices: list[tuple[int, str]] = []
    for idx, raw_header in enumerate(header_slice):
        if raw_header is None:
            continue
        field_name = normalized_map.get(str(raw_header).strip().lower())
        if field_name:
            col_indices.append((idx, field_name))

    now = datetime.utcnow()
    records: list[dict[str, Any]] = []
    status_counts: dict[str, int] = {}

    for row in rows_iter:
        if not row:
            continue
        # Quick check: skip rows with empty link_id (col 0) and all blank
        row_data: dict[str, Any] = {}
        has_any = False
        for idx, field_name in col_indices:
            val = row[idx] if idx < len(row) else None
            if field_name in LINK_SUMMARY_FLOAT_COLUMNS:
                parsed = _clean_float(val)
            else:
                parsed = _clean_str(val)
            row_data[field_name] = parsed
            if parsed is not None:
                has_any = True

        if not has_any or not row_data.get("link_id"):
            continue

        row_data["created_at"] = now
        row_data["updated_at"] = now
        records.append(row_data)

        st = row_data.get("status") or "Unknown"
        status_counts[st] = status_counts.get(st, 0) + 1

    return records, status_counts


def _parse_site_connectivity_sheet(ws) -> list[dict[str, Any]]:
    rows_iter = ws.iter_rows(values_only=True)
    header_row = next(rows_iter, None)
    if not header_row:
        return []

    headers = [str(h).strip() if h is not None else "" for h in header_row]
    header_idx = {h.lower(): i for i, h in enumerate(headers) if h}

    idx_sitea = header_idx.get("sitea id", 0)
    idx_siteb = header_idx.get("siteb id", 1)
    idx_link = header_idx.get("link id", 2)
    idx_cat = header_idx.get("category [ne]", 3)
    idx_depth = header_idx.get("depth", 4)
    idx_dep = header_idx.get("dependency", 5)
    idx_pop = header_idx.get("pop site", 6)

    # Detect wide unpivot columns ("1st Site", "2nd Site", ..., "40th Site")
    hop_cols: list[tuple[int, str]] = [
        (i, h) for i, h in enumerate(headers) if i >= 7 and h
    ]
    # Also support already-unpivoted sheets if present
    idx_child_conn = header_idx.get("child site connectivity")
    idx_child_name = header_idx.get("child site name")

    now = datetime.utcnow()
    records: list[dict[str, Any]] = []

    for row in rows_iter:
        if not row:
            continue
        sitea = _clean_str(row[idx_sitea] if idx_sitea < len(row) else None)
        if not sitea:
            continue
        siteb = _clean_str(row[idx_siteb] if idx_siteb < len(row) else None)
        link_id = _clean_str(row[idx_link] if idx_link < len(row) else None)
        cat_raw = row[idx_cat] if idx_cat < len(row) else None
        category_ne = _clean_str(cat_raw)
        if category_ne == "0":
            category_ne = None
        depth = _clean_int(row[idx_depth] if idx_depth < len(row) else None)
        dependency = _clean_str(row[idx_dep] if idx_dep < len(row) else None)
        pop_site = _clean_str(row[idx_pop] if idx_pop < len(row) else None)

        child_conn: str | None = None
        child_name: str | None = None

        if idx_child_conn is not None and idx_child_name is not None:
            child_conn = _clean_str(row[idx_child_conn] if idx_child_conn < len(row) else None)
            child_name = _clean_str(row[idx_child_name] if idx_child_name < len(row) else None)
        else:
            # Auto-unpivot: take the exact last non-empty hop column (which equals SiteA ID)
            for col_i, col_label in reversed(hop_cols):
                val = _clean_str(row[col_i] if col_i < len(row) else None)
                if val:
                    child_conn = col_label
                    child_name = val
                    break

        if not child_name:
            child_name = sitea
        if not child_conn:
            hop_num = max(1, (depth or 2) - 1)
            child_conn = f"{_ordinal(hop_num)} Site"

        records.append(
            {
                "sitea_id": sitea,
                "siteb_id": siteb,
                "link_id": link_id or (f"{sitea}-{siteb}" if siteb else None),
                "category_ne": category_ne,
                "depth": depth,
                "dependency": dependency,
                "pop_site": pop_site or siteb,
                "child_site_connectivity": child_conn,
                "child_site_name": child_name,
                "is_active": True,
                "created_at": now,
                "updated_at": now,
            }
        )

    return records


def _parse_section_fiber_from_link_level(
    ws,
    existing_keys: set[tuple[str, str, str]],
) -> tuple[list[dict[str, Any]], list[dict[str, str]]]:
    """Scan 'Link Level' sheet for Section Fiber branches (and any downstream hops on the same row)."""
    now = datetime.utcnow()
    records: list[dict[str, Any]] = []
    samples: list[dict[str, str]] = []
    seen_local: set[tuple[str, str, str]] = set()
    active_col2_pop: str | None = None

    for row in ws.iter_rows(values_only=True):
        if not row:
            continue
        col2_val = _clean_str(row[1] if len(row) > 1 else None)
        if col2_val and not col2_val.isdigit():
            active_col2_pop = col2_val

        # Check if this row contains 'Section Fiber'
        sf_col_idx: int | None = None
        for idx, cell in enumerate(row):
            if cell is not None and "section fiber" in str(cell).strip().lower():
                sf_col_idx = idx
                break

        if sf_col_idx is None:
            continue

        # Parent is immediately left of Section Fiber (or inherited from active_col2_pop)
        parent_site = _clean_str(row[sf_col_idx - 1] if sf_col_idx > 0 else None) or active_col2_pop
        pop_site = active_col2_pop or parent_site
        if not parent_site or not pop_site:
            continue

        # Walk pairs: (edge_label at col, child_site at col + 1)
        cur_parent = parent_site
        col = sf_col_idx
        hop_num = 1
        while col + 1 < len(row):
            edge_label = _clean_str(row[col])
            child_site = _clean_str(row[col + 1])
            if not edge_label or not child_site:
                break

            is_fiber_hop = "section fiber" in edge_label.lower()
            category_ne = (
                "Section Fiber"
                if is_fiber_hop
                else f"Section Fiber | {edge_label}"
            )
            key = (pop_site.upper(), child_site.upper(), cur_parent.upper())
            if key not in existing_keys and key not in seen_local:
                seen_local.add(key)
                rec = {
                    "sitea_id": child_site,
                    "siteb_id": cur_parent,
                    "link_id": f"{child_site}-{cur_parent}",
                    "category_ne": category_ne,
                    "depth": hop_num + 1,
                    "dependency": "1",
                    "pop_site": pop_site,
                    "child_site_connectivity": f"{_ordinal(hop_num)} Site",
                    "child_site_name": child_site,
                    "is_active": True,
                    "created_at": now,
                    "updated_at": now,
                }
                records.append(rec)
                if len(samples) < 12:
                    samples.append(
                        {
                            "pop_site": pop_site,
                            "parent": cur_parent,
                            "child": child_site,
                            "type": edge_label,
                        }
                    )

            cur_parent = child_site
            col += 2
            hop_num += 1

    return records, samples


def _parse_dependent_site_sheet(ws) -> list[dict[str, Any]]:
    rows_iter = ws.iter_rows(values_only=True)
    header_row = next(rows_iter, None)
    if not header_row:
        return []

    headers = [str(h).strip().lower() if h is not None else "" for h in header_row]
    idx_site = next((i for i, h in enumerate(headers) if h in {"site id", "site_id"}), 1)
    idx_fe = next((i for i, h in enumerate(headers) if h == "fe"), 2)
    idx_prot = next(
        (i for i, h in enumerate(headers) if "protection" in h),
        3,
    )
    idx_child = next(
        (i for i, h in enumerate(headers) if h in {"child site id", "child_site_id"}),
        4,
    )
    idx_pop = next(
        (i for i, h in enumerate(headers) if h in {"pop site", "pop_site"}),
        5,
    )

    now = datetime.utcnow()
    records: list[dict[str, Any]] = []

    for row in rows_iter:
        if not row:
            continue
        site_id = _clean_str(row[idx_site] if idx_site < len(row) else None)
        if not site_id:
            continue

        child_raw = _clean_str(row[idx_child] if idx_child < len(row) else None)
        if child_raw and len(child_raw) > 1000:
            child_raw = child_raw[:1000]

        records.append(
            {
                "site_id": site_id,
                "fe": _clean_str(row[idx_fe] if idx_fe < len(row) else None),
                "existed_in_mw_protection_path": _to_bool(
                    row[idx_prot] if idx_prot < len(row) else None
                ),
                "child_site_id": child_raw,
                "pop_site": _clean_str(row[idx_pop] if idx_pop < len(row) else None),
                "created_at": now,
                "updated_at": now,
            }
        )

    return records


def parse_mw_level_workbook(content: bytes) -> dict[str, Any]:
    wb = load_workbook(io.BytesIO(content), read_only=True, data_only=True)
    sheetnames = list(wb.sheetnames)
    warnings: list[str] = []

    link_summary_rows: list[dict[str, Any]] = []
    link_summary_statuses: dict[str, int] = {}
    ls_sheet = _find_sheet_name(sheetnames, ("Link summary", "Link Summary"))
    if ls_sheet:
        link_summary_rows, link_summary_statuses = _parse_link_summary_sheet(wb[ls_sheet])
    else:
        warnings.append("Sheet 'Link summary' not found in MW Level workbook.")

    sc_rows: list[dict[str, Any]] = []
    sc_sheet = _find_sheet_name(sheetnames, ("Site connectivity", "Site Connectivity"))
    if sc_sheet:
        sc_rows = _parse_site_connectivity_sheet(wb[sc_sheet])
    else:
        warnings.append("Sheet 'Site connectivity' not found in MW Level workbook.")

    existing_sc_keys = {
        (
            (r["pop_site"] or "").upper(),
            (r["sitea_id"] or "").upper(),
            (r["siteb_id"] or "").upper(),
        )
        for r in sc_rows
    }

    sf_rows: list[dict[str, Any]] = []
    sf_samples: list[dict[str, str]] = []
    ll_sheet = _find_sheet_name(sheetnames, ("Link Level", "Link level"))
    if ll_sheet:
        sf_rows, sf_samples = _parse_section_fiber_from_link_level(
            wb[ll_sheet], existing_sc_keys
        )
    else:
        warnings.append("Sheet 'Link Level' not found; skipped Section Fiber extraction.")

    dep_rows: list[dict[str, Any]] = []
    dep_sheet = _find_sheet_name(sheetnames, ("Dependent site", "Dependent Site"))
    if dep_sheet:
        dep_rows = _parse_dependent_site_sheet(wb[dep_sheet])
    else:
        warnings.append("Sheet 'Dependent site' not found in MW Level workbook.")

    wb.close()

    return {
        "detected_sheets": {
            "link_summary": ls_sheet,
            "site_connectivity": sc_sheet,
            "link_level": ll_sheet,
            "dependent_site": dep_sheet,
        },
        "link_summary_rows": link_summary_rows,
        "link_summary_statuses": link_summary_statuses,
        "site_connectivity_rows": sc_rows + sf_rows,
        "mw_connectivity_count": len(sc_rows),
        "section_fiber_count": len(sf_rows),
        "section_fiber_samples": sf_samples,
        "site_dependency_rows": dep_rows,
        "warnings": warnings,
    }


def parse_mw_total_link_workbook(content: bytes) -> dict[str, Any]:
    wb = load_workbook(io.BytesIO(content), read_only=True, data_only=True)
    sheetnames = list(wb.sheetnames)
    target_sheet = _find_sheet_name(sheetnames, ("Total Link", "MW Total Link")) or sheetnames[0]
    ws = wb[target_sheet]

    rows_iter = ws.iter_rows(values_only=True)
    header_row = next(rows_iter, None)
    if not header_row:
        wb.close()
        return {
            "detected_sheet": target_sheet,
            "rows": [],
            "https_count": 0,
            "http_count": 0,
            "warnings": ["MW Total Link workbook is empty."],
        }

    normalized_map = {k.strip().lower(): v for k, v in MW_TOTAL_LINK_COLUMN_MAP.items()}
    col_indices: list[tuple[int, str]] = []
    for idx, raw_header in enumerate(header_row):
        if raw_header is None:
            continue
        field_name = normalized_map.get(str(raw_header).strip().lower())
        if field_name:
            col_indices.append((idx, field_name))

    now = datetime.utcnow()
    records: list[dict[str, Any]] = []
    https_count = 0
    http_count = 0

    for row in rows_iter:
        if not row:
            continue
        row_data: dict[str, Any] = {}
        has_any = False
        for idx, field_name in col_indices:
            val = _clean_str(row[idx] if idx < len(row) else None)
            row_data[field_name] = val
            if val is not None:
                has_any = True
        if not has_any:
            continue

        protocol = derive_protocol_from_sitea(row_data.get("sitea_name"))
        row_data["protocol"] = protocol
        if protocol == "https":
            https_count += 1
        else:
            http_count += 1

        row_data["created_at"] = now
        row_data["updated_at"] = now
        records.append(row_data)

    wb.close()

    return {
        "detected_sheet": target_sheet,
        "rows": records,
        "https_count": https_count,
        "http_count": http_count,
        "warnings": [],
    }


def _compute_key_diff(existing_keys: set[str], incoming_keys: set[str]) -> dict[str, int]:
    return {
        "added_keys": len(incoming_keys - existing_keys),
        "removed_keys": len(existing_keys - incoming_keys),
        "unchanged_keys": len(existing_keys & incoming_keys),
    }


def get_master_upload_status(db: Session) -> dict[str, Any]:
    def _table_stats(model_cls):
        count = db.query(func.count(model_cls.id)).scalar() or 0
        last_updated = db.query(func.max(model_cls.updated_at)).scalar()
        return {
            "count": int(count),
            "last_updated": last_updated.isoformat() if last_updated else None,
        }

    section_fiber_count = (
        db.query(func.count(SiteConnectivity.id))
        .filter(SiteConnectivity.category_ne.ilike("Section Fiber%"))
        .scalar()
        or 0
    )
    https_count = (
        db.query(func.count(MwTotalLink.id))
        .filter(func.lower(MwTotalLink.protocol) == "https")
        .scalar()
        or 0
    )

    sc_stats = _table_stats(SiteConnectivity)
    sc_stats["section_fiber_count"] = int(section_fiber_count)

    tl_stats = _table_stats(MwTotalLink)
    tl_stats["https_count"] = int(https_count)

    return {
        "mw_link_summaries": _table_stats(MwLinkSummary),
        "mw_total_links": tl_stats,
        "site_connectivity": sc_stats,
        "site_dependencies": _table_stats(SiteDependency),
    }


def preview_master_upload(
    db: Session,
    mw_level_bytes: bytes | None = None,
    mw_total_link_bytes: bytes | None = None,
) -> dict[str, Any]:
    started = time.perf_counter()
    result: dict[str, Any] = {
        "tables": {},
        "warnings": [],
    }

    if mw_level_bytes:
        parsed = parse_mw_level_workbook(mw_level_bytes)
        result["warnings"].extend(parsed["warnings"])
        result["detected_sheets"] = parsed["detected_sheets"]
        result["section_fiber_samples"] = parsed["section_fiber_samples"]

        # 1. Link Summary diff
        cur_ls = {
            (r[0] or "").strip().upper()
            for r in db.query(MwLinkSummary.link_id).all()
            if r[0]
        }
        inc_ls = {
            (r["link_id"] or "").strip().upper()
            for r in parsed["link_summary_rows"]
            if r.get("link_id")
        }
        result["tables"]["mw_link_summaries"] = {
            "label": "Link Summary (60 cols)",
            "current_count": db.query(func.count(MwLinkSummary.id)).scalar() or 0,
            "incoming_count": len(parsed["link_summary_rows"]),
            "status_counts": parsed["link_summary_statuses"],
            **_compute_key_diff(cur_ls, inc_ls),
        }

        # 2. Site Connectivity + Section Fiber diff
        cur_sc = {
            (r[0] or "").strip().upper()
            for r in db.query(SiteConnectivity.link_id).all()
            if r[0]
        }
        inc_sc = {
            (r["link_id"] or "").strip().upper()
            for r in parsed["site_connectivity_rows"]
            if r.get("link_id")
        }
        result["tables"]["site_connectivity"] = {
            "label": "Site Connectivity + Section Fiber",
            "current_count": db.query(func.count(SiteConnectivity.id)).scalar() or 0,
            "incoming_count": len(parsed["site_connectivity_rows"]),
            "mw_connectivity_count": parsed["mw_connectivity_count"],
            "section_fiber_count": parsed["section_fiber_count"],
            **_compute_key_diff(cur_sc, inc_sc),
        }

        # 3. Site Dependency diff
        cur_dep = {
            (r[0] or "").strip().upper()
            for r in db.query(SiteDependency.site_id).all()
            if r[0]
        }
        inc_dep = {
            (r["site_id"] or "").strip().upper()
            for r in parsed["site_dependency_rows"]
            if r.get("site_id")
        }
        result["tables"]["site_dependencies"] = {
            "label": "Site Dependency",
            "current_count": db.query(func.count(SiteDependency.id)).scalar() or 0,
            "incoming_count": len(parsed["site_dependency_rows"]),
            **_compute_key_diff(cur_dep, inc_dep),
        }

    if mw_total_link_bytes:
        parsed_tl = parse_mw_total_link_workbook(mw_total_link_bytes)
        result["warnings"].extend(parsed_tl["warnings"])
        cur_tl = {
            (r[0] or "").strip().upper()
            for r in db.query(MwTotalLink.link_id).all()
            if r[0]
        }
        inc_tl = {
            (r["link_id"] or "").strip().upper()
            for r in parsed_tl["rows"]
            if r.get("link_id")
        }
        result["tables"]["mw_total_links"] = {
            "label": "MW Total Link (+ Protocol)",
            "detected_sheet": parsed_tl["detected_sheet"],
            "current_count": db.query(func.count(MwTotalLink.id)).scalar() or 0,
            "incoming_count": len(parsed_tl["rows"]),
            "https_count": parsed_tl["https_count"],
            "http_count": parsed_tl["http_count"],
            **_compute_key_diff(cur_tl, inc_tl),
        }

    result["elapsed_seconds"] = round(time.perf_counter() - started, 2)
    return result


def apply_master_upload(
    db: Session,
    current_user: User,
    mw_level_bytes: bytes | None = None,
    mw_level_filename: str | None = None,
    mw_total_link_bytes: bytes | None = None,
    mw_total_link_filename: str | None = None,
) -> dict[str, Any]:
    started = time.perf_counter()
    summary: dict[str, Any] = {
        "updated_tables": {},
        "warnings": [],
    }

    try:
        if mw_level_bytes:
            parsed = parse_mw_level_workbook(mw_level_bytes)
            summary["warnings"].extend(parsed["warnings"])

            if parsed["link_summary_rows"]:
                db.query(MwLinkSummary).delete(synchronize_session=False)
                db.bulk_insert_mappings(MwLinkSummary, parsed["link_summary_rows"])
                summary["updated_tables"]["mw_link_summaries"] = {
                    "inserted": len(parsed["link_summary_rows"]),
                    "status_counts": parsed["link_summary_statuses"],
                }

            if parsed["site_connectivity_rows"]:
                db.query(SiteConnectivity).delete(synchronize_session=False)
                db.bulk_insert_mappings(SiteConnectivity, parsed["site_connectivity_rows"])
                summary["updated_tables"]["site_connectivity"] = {
                    "inserted": len(parsed["site_connectivity_rows"]),
                    "mw_connectivity_count": parsed["mw_connectivity_count"],
                    "section_fiber_count": parsed["section_fiber_count"],
                }

            if parsed["site_dependency_rows"]:
                db.query(SiteDependency).delete(synchronize_session=False)
                db.bulk_insert_mappings(SiteDependency, parsed["site_dependency_rows"])
                summary["updated_tables"]["site_dependencies"] = {
                    "inserted": len(parsed["site_dependency_rows"]),
                }

        if mw_total_link_bytes:
            parsed_tl = parse_mw_total_link_workbook(mw_total_link_bytes)
            summary["warnings"].extend(parsed_tl["warnings"])

            if parsed_tl["rows"]:
                db.query(MwTotalLink).delete(synchronize_session=False)
                db.bulk_insert_mappings(MwTotalLink, parsed_tl["rows"])
                summary["updated_tables"]["mw_total_links"] = {
                    "inserted": len(parsed_tl["rows"]),
                    "https_count": parsed_tl["https_count"],
                    "http_count": parsed_tl["http_count"],
                }

        create_audit_log(
            db,
            table_name="master_upload",
            record_id=0,
            action="one_click_import",
            current_user=current_user,
            new_values={
                "mw_level_filename": mw_level_filename,
                "mw_total_link_filename": mw_total_link_filename,
                "updated_tables": summary["updated_tables"],
            },
        )
        db.commit()
    except Exception:
        db.rollback()
        raise

    summary["elapsed_seconds"] = round(time.perf_counter() - started, 2)
    summary["status"] = get_master_upload_status(db)
    return summary
