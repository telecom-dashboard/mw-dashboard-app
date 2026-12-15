from __future__ import annotations

import io
import re
from datetime import datetime, timedelta
from typing import Any

from openpyxl import load_workbook

SITE_TOKEN_PATTERN = re.compile(r"[A-Z]{2,5}\d{3,6}")

EXCEL_EPOCH = datetime(1899, 12, 30)

SHEET_TARGETS = {
    "issue_tracker": "Issue Tracker",
    "rsl_tracker": "Details",
    "high_utilization": "High Utilized Link",
    "protection_tracker": "MW Protection Link Status",
    "utilization": "MW Radio Link Utilization",
}


def clean_str(value: Any) -> str | None:
    if value is None:
        return None
    if isinstance(value, datetime):
        return value.strftime("%Y-%m-%d")
    text = str(value).strip()
    if not text or text.lower() in {"nan", "none", "nat", "#n/a", "#ref!", "#value!", "-"}:
        return None
    return text


def clean_num_str(value: Any) -> str | None:
    if value is None:
        return None
    if isinstance(value, (int, float)):
        if value != value:
            return None
        rounded = round(float(value), 2)
        if rounded.is_integer():
            return str(int(rounded))
        return f"{rounded:.2f}".rstrip("0").rstrip(".")
    return clean_str(value)


def clean_date_str(value: Any) -> str | None:
    if value is None:
        return None
    if isinstance(value, datetime):
        return value.strftime("%Y-%m-%d")
    if isinstance(value, (int, float)):
        if 30000 <= value <= 70000:
            try:
                return (EXCEL_EPOCH + timedelta(days=float(value))).strftime("%Y-%m-%d")
            except Exception:
                pass
    text = clean_str(value)
    if text and text.isdigit():
        num = int(text)
        if 30000 <= num <= 70000:
            try:
                return (EXCEL_EPOCH + timedelta(days=float(num))).strftime("%Y-%m-%d")
            except Exception:
                pass
    return text


def clean_float(value: Any) -> float | None:
    if value is None:
        return None
    if isinstance(value, (int, float)):
        if value != value:  # NaN check
            return None
        return round(float(value), 2)
    text = str(value).strip().replace("%", "").replace(",", "")
    if not text or text.lower() in {"nan", "none", "#n/a", "#div/0!", "-"}:
        return None
    try:
        return round(float(text), 2)
    except ValueError:
        return None


def normalize_pct(value: Any) -> float | None:
    num = clean_float(value)
    if num is None:
        return None
    if 0 < num <= 1.5:
        return round(num * 100.0, 2)
    return round(num, 2)


def normalize_header(value: Any) -> str:
    if value is None:
        return ""
    return re.sub(r"[^a-z0-9]+", "", str(value).strip().lower())


def extract_site_tokens(*values: Any) -> str:
    tokens: set[str] = set()
    for raw in values:
        if raw is None:
            continue
        text = str(raw).upper().replace("\n", " ").replace("\r", " ").strip()
        if not text:
            continue
        for match in SITE_TOKEN_PATTERN.findall(text):
            tokens.add(match)
        for part in re.split(r"[\s,;/|]+", text):
            part = part.strip("-_")
            if len(part) >= 4:
                tokens.add(part)
    if not tokens:
        return ""
    return " " + " ".join(sorted(tokens)) + " "


def is_issue_tracker_active(status: str | None) -> bool:
    if not status:
        return True
    s = status.strip().lower()
    if s in {"closed", "close", "resolved", "cancel", "cancelled", "canceled"}:
        return False
    if s.startswith("closed"):
        return False
    return True


def is_rsl_tracker_active(status: str | None) -> bool:
    if not status:
        return True
    s = status.strip().lower()
    if "closed" in s or s in {"close", "resolved"}:
        return False
    return True


def is_protection_link_active_issue(mw_link_status: str | None, isis_status: str | None) -> bool:
    if mw_link_status:
        st = mw_link_status.strip().lower()
        if st and st != "working":
            return True
    if isis_status:
        isis = isis_status.strip().lower()
        if isis == "down":
            return True
    return False


def is_high_util(max_week_pct: float | None, max4_avg_pct: float | None, category: str | None) -> bool:
    if max_week_pct is not None and max_week_pct >= 70.0:
        return True
    if max4_avg_pct is not None and max4_avg_pct >= 70.0:
        return True
    if category:
        cat = category.strip().lower()
        if any(marker in cat for marker in (">90", "80-90", "70-80", ">70", "over 70")):
            return True
    return False


def has_util_issue(issue_type: str | None, actual_status: str | None = None) -> bool:
    for val in (issue_type, actual_status):
        if val:
            low = val.strip().lower()
            if low and low not in {"ok", "normal", "no issue", "closed", "resolved", "-", "0"}:
                return True
    return False


def _find_sheet(workbook, target_name: str):
    target_norm = target_name.strip().lower()
    for name in workbook.sheetnames:
        if name.strip().lower() == target_norm:
            return workbook[name], name
    raise ValueError(
        f"Sheet '{target_name}' not found. Available sheets: {', '.join(workbook.sheetnames)}"
    )


def parse_issue_tracker_excel(content: bytes) -> tuple[str, list[dict[str, Any]]]:
    wb = load_workbook(io.BytesIO(content), read_only=True, data_only=True)
    try:
        ws, matched_name = _find_sheet(wb, SHEET_TARGETS["issue_tracker"])
        rows_iter = ws.iter_rows(values_only=True)
        header_row = None
        for idx, row in enumerate(rows_iter, start=1):
            norm_cells = [normalize_header(c) for c in row]
            if "issuesiteid" in norm_cells or ("sitea" in norm_cells and "currentstatus" in norm_cells):
                header_row = norm_cells
                break
            if idx >= 15:
                break

        if not header_row:
            raise ValueError("Could not locate header row in 'Issue Tracker' sheet.")

        col_idx = {name: i for i, name in enumerate(header_row) if name}

        def get_cell(row: tuple, *aliases: str):
            for alias in aliases:
                i = col_idx.get(alias)
                if i is not None and i < len(row):
                    return row[i]
            return None

        records: list[dict[str, Any]] = []
        for row in rows_iter:
            issue_site_id = clean_str(get_cell(row, "issuesiteid"))
            site_a = clean_str(get_cell(row, "sitea"))
            site_b = clean_str(get_cell(row, "siteb"))
            link_id = clean_str(get_cell(row, "linkidab", "linkid"))
            if not any((issue_site_id, site_a, site_b, link_id)):
                continue

            current_status = clean_str(get_cell(row, "currentstatus", "status"))
            util_val = get_cell(row, "utilization")
            util_str = None
            if util_val is not None:
                pct = normalize_pct(util_val)
                util_str = f"{pct}%" if pct is not None else clean_str(util_val)

            records.append(
                {
                    "row_no": clean_str(get_cell(row, "no")),
                    "week": clean_str(get_cell(row, "week", "wk")),
                    "priority": clean_str(get_cell(row, "priority")),
                    "vendor": clean_str(get_cell(row, "vendor")),
                    "region": clean_str(get_cell(row, "region")),
                    "issue_site_id": issue_site_id,
                    "site_a": site_a,
                    "site_b": site_b,
                    "link_id": link_id,
                    "configuration": clean_str(get_cell(row, "configuration")),
                    "issue_type": clean_str(get_cell(row, "issuetype")),
                    "alarm_description": clean_str(get_cell(row, "alarmdescription")),
                    "mw_bo_suggestion": clean_str(get_cell(row, "mwbosuggestion")),
                    "utilization_pct": util_str,
                    "escalated_date": clean_date_str(get_cell(row, "escalateddate")),
                    "resolved_date": clean_date_str(get_cell(row, "resolveddate")),
                    "current_status": current_status,
                    "owner": clean_str(get_cell(row, "owner")),
                    "wo_no_remarks": clean_str(get_cell(row, "wonoremarks", "wonumber")),
                    "plan_remarks": clean_str(get_cell(row, "planremarks")),
                    "aging_days": clean_str(get_cell(row, "agingdays", "aging")),
                    "is_active_issue": is_issue_tracker_active(current_status),
                    "searchable_sites": extract_site_tokens(issue_site_id, site_a, site_b, link_id),
                }
            )
        return matched_name, records
    finally:
        wb.close()


def parse_rsl_tracker_excel(content: bytes) -> tuple[str, list[dict[str, Any]]]:
    wb = load_workbook(io.BytesIO(content), read_only=True, data_only=True)
    try:
        ws, matched_name = _find_sheet(wb, SHEET_TARGETS["rsl_tracker"])
        rows_iter = ws.iter_rows(values_only=True)
        header_row = None
        for idx, row in enumerate(rows_iter, start=1):
            norm_cells = [normalize_header(c) for c in row]
            if "linkid" in norm_cells and ("plannedrsl" in norm_cells or "rsldifference" in norm_cells):
                header_row = norm_cells
                break
            if idx >= 15:
                break

        if not header_row:
            raise ValueError("Could not locate header row in 'Details' sheet.")

        col_idx = {name: i for i, name in enumerate(header_row) if name}

        def get_cell(row: tuple, *aliases: str):
            for alias in aliases:
                i = col_idx.get(alias)
                if i is not None and i < len(row):
                    return row[i]
            return None

        records: list[dict[str, Any]] = []
        for row in rows_iter:
            link_id = clean_str(get_cell(row, "linkid"))
            if not link_id:
                continue

            status_val = clean_str(get_cell(row, "status"))
            records.append(
                {
                    "row_no": clean_str(get_cell(row, "no")),
                    "week": clean_str(get_cell(row, "wk", "week")),
                    "region": clean_str(get_cell(row, "region")),
                    "link_id": link_id,
                    "capacity": clean_str(get_cell(row, "capacity")),
                    "vendor": clean_str(get_cell(row, "vendor")),
                    "planned_tx_power": clean_num_str(get_cell(row, "plannedtxpower")),
                    "planned_rsl": clean_num_str(get_cell(row, "plannedrsl")),
                    "max_actual_rsl": clean_num_str(get_cell(row, "3daysmaxactualrsl", "maxactualrsl")),
                    "rsl_difference": clean_num_str(get_cell(row, "rsldifference")),
                    "impact_site": clean_str(get_cell(row, "impactsite")),
                    "priority": clean_str(get_cell(row, "priority")),
                    "status": status_val,
                    "closed_date": clean_date_str(get_cell(row, "closeddate")),
                    "wo_number": clean_str(get_cell(row, "wonumber")),
                    "bo_remarks": clean_str(get_cell(row, "boremarks")),
                    "field_remarks": clean_str(get_cell(row, "fieldremarks")),
                    "field_action_remarks": clean_str(get_cell(row, "fieldactiontakenremarks")),
                    "escalated_date": clean_date_str(get_cell(row, "escalateddate")),
                    "aging_day": clean_num_str(get_cell(row, "agingday", "agingdays")),
                    "is_active_issue": is_rsl_tracker_active(status_val),
                    "searchable_sites": extract_site_tokens(link_id),
                }
            )
        return matched_name, records
    finally:
        wb.close()


def parse_high_utilization_excel(content: bytes) -> tuple[str, list[dict[str, Any]]]:
    wb = load_workbook(io.BytesIO(content), read_only=True, data_only=True)
    try:
        ws, matched_name = _find_sheet(wb, SHEET_TARGETS["high_utilization"])
        rows_iter = ws.iter_rows(values_only=True)

        raw_header_row = None
        norm_header_row = None
        for idx, row in enumerate(rows_iter, start=1):
            norm_cells = [normalize_header(c) for c in row]
            if "linkid" in norm_cells and ("txzone" in norm_cells or "utilizationstatus" in norm_cells):
                raw_header_row = row
                norm_header_row = norm_cells
                break
            if idx >= 15:
                break

        if not norm_header_row or not raw_header_row:
            raise ValueError("Could not locate header row in 'High Utilized Link' sheet.")

        col_idx: dict[str, int] = {}
        wo_no_exact_idx: int | None = None
        wo_no_last_idx: int | None = None

        for i, (raw_val, norm_val) in enumerate(zip(raw_header_row, norm_header_row)):
            if not norm_val:
                continue
            if norm_val not in col_idx:
                col_idx[norm_val] = i
            if norm_val == "wono":
                wo_no_last_idx = i
                if str(raw_val or "").strip().lower() == "wo no.":
                    wo_no_exact_idx = i

        wo_no_idx = wo_no_exact_idx if wo_no_exact_idx is not None else wo_no_last_idx

        def get_cell(row: tuple, *aliases: str):
            for alias in aliases:
                i = col_idx.get(alias)
                if i is not None and i < len(row):
                    return row[i]
            return None

        def get_at(row: tuple, i: int | None):
            if i is None or i >= len(row):
                return None
            return row[i]

        records: list[dict[str, Any]] = []
        for row in rows_iter:
            link_id = clean_str(get_cell(row, "linkid"))
            link_ba = clean_str(get_cell(row, "linkba"))
            if not any((link_id, link_ba)):
                continue

            util_status = clean_str(get_cell(row, "utilizationstatus"))
            case_close_week = clean_str(get_cell(row, "casecloseweekno"))
            mw_reroute = clean_str(get_cell(row, "mwreroutelinkid"))
            issue_type = clean_str(get_cell(row, "issuetype"))

            plan_util_raw = get_cell(row, "planningutilization")
            plan_util_pct = normalize_pct(plan_util_raw)
            plan_util_str = (
                f"{plan_util_pct}%" if plan_util_pct is not None else clean_str(plan_util_raw)
            )

            is_closed = bool(case_close_week) or (
                bool(util_status) and "closed" in util_status.lower()
            )
            is_active_high_util = not is_closed
            reported_issue = has_util_issue(issue_type)

            records.append(
                {
                    "link_id": link_id,
                    "link_ba": link_ba,
                    "tx_zone": clean_str(get_cell(row, "txzone")),
                    "vendor": clean_str(get_cell(row, "vendor")),
                    "capacity": clean_str(get_cell(row, "capacity")),
                    "bandwidth": clean_str(get_cell(row, "bandzidth", "bandwidth")),
                    "identified_week": clean_str(get_cell(row, "identifiedweek")),
                    "capacity_of_link": clean_num_str(get_cell(row, "capacityofthelink")),
                    "throughput_mbps": clean_num_str(get_cell(row, "throughputmbps")),
                    "planning_capacity": clean_num_str(get_cell(row, "planningcapacity")),
                    "utilization_status": util_status,
                    "planning_utilization": plan_util_str,
                    "case_close_week_no": case_close_week,
                    "mw_project_planning": clean_str(get_cell(row, "mwprojectplanning")),
                    "mw_solution_final": clean_str(get_cell(row, "mwsolutionfinal")),
                    "mw_reroute_link_id": mw_reroute,
                    "mw_solution_temporary": clean_str(get_cell(row, "mwsolutiontemporary")),
                    "issue_type": issue_type,
                    "issue_closed_date": clean_date_str(get_cell(row, "issuecloseddate")),
                    "wo_no": clean_str(get_at(row, wo_no_idx)),
                    "is_high_utilization": is_active_high_util,
                    "has_reported_issue": reported_issue,
                    "searchable_sites": extract_site_tokens(link_id, link_ba, mw_reroute),
                }
            )
        return matched_name, records
    finally:
        wb.close()


def parse_protection_tracker_excel(content: bytes) -> tuple[str, list[dict[str, Any]]]:
    """
    Parse MW Protection Paths Status Tracker -> 'MW Protection Link Status' sheet.
    Extracts all 16 required columns:
      SVLAN, POP to POP Paths, Point to Point Peering, MW Link(A-B), Unique Link ID,
      MW Vendor, Config, Plan Capacity, Report Capacity, Min Capacity On MW Paths,
      MW Link Status, Owner, RCA, ISIS Protocol Status (IP Team Update),
      MW Remark, IP / MW Remark
    Forward-fills merged SVLAN values within the same POP to POP Paths group.
    """
    wb = load_workbook(io.BytesIO(content), read_only=True, data_only=True)
    try:
        ws, matched_name = _find_sheet(wb, SHEET_TARGETS["protection_tracker"])
        rows_iter = ws.iter_rows(values_only=True)

        header_row = None
        for idx, row in enumerate(rows_iter, start=1):
            norm_cells = [normalize_header(c) for c in row]
            if "poptopoppaths" in norm_cells and ("mwlinkab" in norm_cells or "uniquelinkid" in norm_cells):
                header_row = norm_cells
                break
            if idx >= 15:
                break

        if not header_row:
            raise ValueError("Could not locate header row in 'MW Protection Link Status' sheet.")

        col_idx: dict[str, int] = {}
        for i, name in enumerate(header_row):
            if name and name not in col_idx:
                col_idx[name] = i

        def get_cell(row: tuple, *aliases: str):
            for alias in aliases:
                i = col_idx.get(alias)
                if i is not None and i < len(row):
                    return row[i]
            return None

        records: list[dict[str, Any]] = []
        last_svlan: str | None = None
        last_pop_path: str | None = None

        for row in rows_iter:
            pop_path = clean_str(get_cell(row, "poptopoppaths"))
            peering = clean_str(get_cell(row, "pointtopointpeering"))
            mw_link_ab = clean_str(get_cell(row, "mwlinkab"))
            unique_link_id = clean_str(get_cell(row, "uniquelinkid"))

            if not any((pop_path, peering, mw_link_ab, unique_link_id)):
                continue

            raw_svlan = clean_num_str(get_cell(row, "svlan"))
            if raw_svlan:
                svlan = raw_svlan
                last_svlan = raw_svlan
                last_pop_path = pop_path
            elif pop_path and pop_path == last_pop_path and last_svlan:
                svlan = last_svlan
            else:
                svlan = None
                last_pop_path = pop_path

            mw_link_status = clean_str(get_cell(row, "mwlinkstatus"))
            isis_status = clean_str(get_cell(row, "isisprotocolstatusipteamupdate", "isisprotocolstatus"))

            records.append(
                {
                    "svlan": svlan,
                    "pop_to_pop_paths": pop_path,
                    "point_to_point_peering": peering,
                    "mw_link_ab": mw_link_ab,
                    "unique_link_id": unique_link_id,
                    "mw_vendor": clean_str(get_cell(row, "mwvendor", "vendor")),
                    "config": clean_str(get_cell(row, "config")),
                    "plan_capacity": clean_num_str(get_cell(row, "plancapacity")),
                    "report_capacity": clean_num_str(get_cell(row, "reportcapacity")),
                    "min_capacity_on_mw_paths": clean_num_str(get_cell(row, "mincapacityonmwpaths")),
                    "mw_link_status": mw_link_status,
                    "owner": clean_str(get_cell(row, "owner")),
                    "rca": clean_str(get_cell(row, "rca")),
                    "isis_protocol_status": isis_status,
                    "mw_remark": clean_str(get_cell(row, "mwremark")),
                    "ip_mw_remark": clean_str(get_cell(row, "ipmwremark")),
                    "is_active_issue": is_protection_link_active_issue(mw_link_status, isis_status),
                    "searchable_sites": extract_site_tokens(
                        pop_path, peering, mw_link_ab, unique_link_id
                    ),
                }
            )
        return matched_name, records
    finally:
        wb.close()
