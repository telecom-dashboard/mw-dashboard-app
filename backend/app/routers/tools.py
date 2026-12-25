from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta
import ipaddress
import platform
import re
import subprocess
import threading
import time

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.ping_trace_history import PingTraceHistory
from app.models.user import User
from app.routers.auth import require_admin, require_client_or_admin
from app.services.site_issue_cache import get_protection_impact_for_sites

router = APIRouter(prefix="/tools", tags=["tools"])

_HOSTNAME_RE = re.compile(r"^[A-Za-z0-9](?:[A-Za-z0-9.-]{0,251}[A-Za-z0-9])?$")
_PING_CACHE_TTL_SECONDS = 30.0
_PING_CACHE_LOCK = threading.Lock()
_PING_CACHE: dict[str, tuple[float, dict]] = {}
_HISTORY_MAX_ROWS = 250


class PathPingNode(BaseModel):
    node_id: str
    site_id: str
    ip: str | None = None
    is_pop: bool = False


class PathPingRequest(BaseModel):
    nodes: list[PathPingNode] = Field(..., min_length=1, max_length=25)
    force_refresh: bool = False


def _validate_target(target: str) -> str:
    cleaned = target.strip()
    if not cleaned:
        raise HTTPException(status_code=400, detail="host or ip is required")
    if cleaned.startswith("-"):
        raise HTTPException(status_code=400, detail="Invalid host or IP address")

    try:
        ipaddress.ip_address(cleaned)
        return cleaned
    except ValueError:
        pass

    if _HOSTNAME_RE.match(cleaned):
        return cleaned

    raise HTTPException(status_code=400, detail="Invalid host or IP address")


def _classify_ping_output(
    output: str,
    reachable: bool,
    packet_loss: float | None,
) -> tuple[str, str, str | None]:
    lower = output.lower()

    if reachable:
        if packet_loss is not None and packet_loss > 0:
            return (
                "partial_loss",
                "Reachable (Packet Loss)",
                f"Partial packet loss detected ({packet_loss:g}% loss)",
            )
        return ("reachable", "Reachable", None)

    if (
        "ttl expired" in lower
        or "time to live exceeded" in lower
        or "time exceeded" in lower
    ):
        return ("ttl_expired", "TTL Expired", "TTL expired in transit")

    if (
        "destination host unreachable" in lower
        or "host unreachable" in lower
        or "no route to host" in lower
    ):
        return (
            "dest_host_unreachable",
            "Destination Host Unreachable",
            "Destination host unreachable",
        )

    if (
        "destination net unreachable" in lower
        or "destination network unreachable" in lower
        or "network is unreachable" in lower
    ):
        return (
            "dest_net_unreachable",
            "Destination Net Unreachable",
            "Destination network unreachable",
        )

    if (
        "destination port unreachable" in lower
        or "destination protocol unreachable" in lower
        or "communication administratively prohibited" in lower
        or "packet filtered" in lower
        or "destination unreachable" in lower
    ):
        return (
            "dest_unreachable",
            "Destination Unreachable",
            "Destination unreachable (filtered or prohibited)",
        )

    if (
        "unknown host" in lower
        or "name or service not known" in lower
        or "temporary failure in name resolution" in lower
        or "could not find host" in lower
        or "cannot resolve" in lower
    ):
        return (
            "unknown_host",
            "Unknown Host",
            "Unknown host / DNS resolution failed",
        )

    if "operation not permitted" in lower or "permission denied" in lower:
        return (
            "permission_denied",
            "Permission Denied",
            "Ping permission denied on server",
        )

    if (
        "request timed out" in lower
        or "request timeout" in lower
        or "100% packet loss" in lower
        or "100.0% packet loss" in lower
        or "100% loss" in lower
    ):
        return ("request_timed_out", "Request Timed Out", "Request timed out")

    return (
        "unreachable",
        "Unreachable",
        "Host unreachable or request timed out",
    )


def run_ping(
    ip: str,
    count: int = 4,
    timeout_sec: int = 2,
    proc_timeout: int = 15,
):
    system_name = platform.system().lower()
    timeout_ms = max(500, timeout_sec * 1000)

    if system_name == "windows":
        cmd = ["ping", "-n", str(count), "-w", str(timeout_ms), ip]
    elif system_name == "darwin":
        cmd = ["ping", "-c", str(count), "-W", str(timeout_ms), ip]
    else:
        cmd = ["ping", "-c", str(count), "-W", str(timeout_sec), ip]

    try:
        result = subprocess.run(
            cmd, capture_output=True, text=True, timeout=proc_timeout
        )
        output = ((result.stdout or "") + "\n" + (result.stderr or "")).strip()
    except FileNotFoundError:
        return {
            "reachable": False,
            "status_code": "ping_unavailable",
            "status_label": "Ping Unavailable",
            "sent": None,
            "received": None,
            "packet_loss": None,
            "min_ms": None,
            "avg_ms": None,
            "max_ms": None,
            "error_message": "Ping utility is not installed on the server.",
            "raw_output": "ping command not found in server container.",
        }
    except subprocess.TimeoutExpired as exc:
        partial_out = exc.stdout if isinstance(exc.stdout, str) else ""
        partial_err = exc.stderr if isinstance(exc.stderr, str) else ""
        partial_output = (partial_out + "\n" + partial_err).strip()
        return {
            "reachable": False,
            "status_code": "request_timed_out",
            "status_label": "Request Timed Out",
            "sent": count,
            "received": 0,
            "packet_loss": 100.0,
            "min_ms": None,
            "avg_ms": None,
            "max_ms": None,
            "error_message": f"Request timed out (no response within {proc_timeout}s)",
            "raw_output": partial_output or f"Ping command timed out after {proc_timeout} seconds.",
        }
    except OSError as exc:
        return {
            "reachable": False,
            "status_code": "ping_error",
            "status_label": "Ping Error",
            "sent": None,
            "received": None,
            "packet_loss": None,
            "min_ms": None,
            "avg_ms": None,
            "max_ms": None,
            "error_message": f"Ping execution error: {exc}",
            "raw_output": str(exc),
        }

    sent = None
    received = None
    packet_loss = None
    min_ms = None
    avg_ms = None
    max_ms = None

    if system_name == "windows":
        sent_match = re.search(r"Sent = (\d+)", output)
        received_match = re.search(r"Received = (\d+)", output)
        loss_match = re.search(r"Lost = \d+ \((\d+)% loss\)", output)
        time_match = re.search(
            r"Minimum = (\d+)ms, Maximum = (\d+)ms, Average = (\d+)ms",
            output,
        )

        if sent_match:
            sent = int(sent_match.group(1))
        if received_match:
            received = int(received_match.group(1))
        if loss_match:
            packet_loss = float(loss_match.group(1))
        if time_match:
            min_ms = float(time_match.group(1))
            max_ms = float(time_match.group(2))
            avg_ms = float(time_match.group(3))
    else:
        packet_match = re.search(
            r"(\d+) packets transmitted, (\d+) (?:packets )?received, .*?(\d+(?:\.\d+)?)% packet loss",
            output,
        )
        time_match = re.search(
            r"min/avg/max(?:/(?:mdev|stddev))? = (\d+(?:\.\d+)?)/(\d+(?:\.\d+)?)/(\d+(?:\.\d+)?)",
            output,
        )

        if packet_match:
            sent = int(packet_match.group(1))
            received = int(packet_match.group(2))
            packet_loss = float(packet_match.group(3))

        if time_match:
            min_ms = float(time_match.group(1))
            avg_ms = float(time_match.group(2))
            max_ms = float(time_match.group(3))

    reachable = bool(received and received > 0)
    status_code, status_label, error_message = _classify_ping_output(
        output=output,
        reachable=reachable,
        packet_loss=packet_loss,
    )

    return {
        "reachable": reachable,
        "status_code": status_code,
        "status_label": status_label,
        "sent": sent,
        "received": received,
        "packet_loss": packet_loss,
        "min_ms": min_ms,
        "avg_ms": avg_ms,
        "max_ms": max_ms,
        "error_message": error_message,
        "raw_output": output,
    }


def _record_ping_trace_history(
    db: Session,
    *,
    kind: str,
    target_label: str,
    target_ip: str | None,
    summary_status: str,
    status_label: str | None,
    break_from_site: str | None = None,
    break_to_site: str | None = None,
    break_ip: str | None = None,
    total_hops: int = 1,
    pingable_hops: int = 1,
    elapsed_ms: int | None = None,
    avg_ms: float | None = None,
    protection_impacted: bool = False,
    protection_svlans: list[str] | None = None,
    triggered_by: str | None = None,
) -> None:
    try:
        svlans_str = ", ".join(protection_svlans) if protection_svlans else None
        db.add(
            PingTraceHistory(
                kind=kind,
                target_label=(target_label or "-")[:160],
                target_ip=(target_ip or None),
                summary_status=summary_status[:40],
                status_label=(status_label[:120] if status_label else None),
                break_from_site=(break_from_site[:120] if break_from_site else None),
                break_to_site=(break_to_site[:120] if break_to_site else None),
                break_ip=(break_ip[:100] if break_ip else None),
                total_hops=total_hops,
                pingable_hops=pingable_hops,
                elapsed_ms=elapsed_ms,
                avg_ms=avg_ms,
                protection_impacted=protection_impacted,
                protection_svlans=svlans_str,
                triggered_by=(triggered_by[:120] if triggered_by else None),
                created_at=datetime.utcnow(),
            )
        )
        db.commit()

        # Periodically prune beyond _HISTORY_MAX_ROWS
        overflow_ids = (
            db.query(PingTraceHistory.id)
            .order_by(desc(PingTraceHistory.id))
            .offset(_HISTORY_MAX_ROWS)
            .limit(50)
            .all()
        )
        if overflow_ids:
            ids_to_delete = [row[0] for row in overflow_ids]
            db.query(PingTraceHistory).filter(
                PingTraceHistory.id.in_(ids_to_delete)
            ).delete(synchronize_session=False)
            db.commit()
    except Exception:
        db.rollback()


@router.get("/ping")
def ping_direct(
    host: str | None = None,
    ip: str | None = None,
    site_id: str | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_client_or_admin),
):
    target = _validate_target(host or ip or "")
    started_at = time.monotonic()
    ping_result = run_ping(target)
    elapsed_ms = round((time.monotonic() - started_at) * 1000)

    label = (site_id or "").strip() or target
    _record_ping_trace_history(
        db,
        kind="single_ping",
        target_label=label,
        target_ip=target,
        summary_status=ping_result["status_code"],
        status_label=ping_result["status_label"],
        total_hops=1,
        pingable_hops=1,
        elapsed_ms=elapsed_ms,
        avg_ms=ping_result["avg_ms"],
        triggered_by=current_user.username,
    )

    return {
        "ip_address": target,
        "reachable": ping_result["reachable"],
        "status_code": ping_result["status_code"],
        "status_label": ping_result["status_label"],
        "sent": ping_result["sent"],
        "received": ping_result["received"],
        "packet_loss": ping_result["packet_loss"],
        "min_ms": ping_result["min_ms"],
        "avg_ms": ping_result["avg_ms"],
        "max_ms": ping_result["max_ms"],
        "error_message": ping_result["error_message"],
        "raw_output": ping_result["raw_output"],
    }


def _fast_ping_cached(ip: str, force_refresh: bool = False) -> tuple[dict, bool]:
    now = time.monotonic()
    if not force_refresh:
        with _PING_CACHE_LOCK:
            cached = _PING_CACHE.get(ip)
            if cached and (now - cached[0]) < _PING_CACHE_TTL_SECONDS:
                return cached[1], True

    result = run_ping(ip, count=2, timeout_sec=1, proc_timeout=6)
    with _PING_CACHE_LOCK:
        if len(_PING_CACHE) > 500:
            cutoff = now - _PING_CACHE_TTL_SECONDS
            stale = [k for k, (ts, _) in _PING_CACHE.items() if ts < cutoff]
            for k in stale:
                _PING_CACHE.pop(k, None)
        _PING_CACHE[ip] = (time.monotonic(), result)
    return result, False


@router.post("/ping-path")
def ping_path_nodes(
    payload: PathPingRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_client_or_admin),
):
    """
    On-Demand 1-Click Trace Path (Find Break Point):
    Runs lightweight parallel fast pings (2 packets, 1s timeout, 30s TTL cache)
    along a single POP -> Target chain, identifies the exact break point,
    checks cross-tracker protection path impact, and logs to team history.
    """
    started_at = time.monotonic()

    valid_targets: dict[str, str] = {}
    for node in payload.nodes:
        raw_ip = (node.ip or "").strip()
        if not raw_ip:
            continue
        try:
            cleaned = _validate_target(raw_ip)
            valid_targets[node.node_id] = cleaned
        except HTTPException:
            continue

    unique_ips = list(dict.fromkeys(valid_targets.values()))
    ping_results_by_ip: dict[str, tuple[dict, bool]] = {}

    if unique_ips:
        max_workers = min(10, len(unique_ips))
        with ThreadPoolExecutor(max_workers=max_workers) as executor:
            futures = {
                ip: executor.submit(_fast_ping_cached, ip, payload.force_refresh)
                for ip in unique_ips
            }
            for ip, fut in futures.items():
                ping_results_by_ip[ip] = fut.result()

    hop_results: list[dict] = []
    any_cached = False
    last_reachable_before_break: dict | None = None
    first_unreachable: dict | None = None
    pingable_count = 0

    for idx, node in enumerate(payload.nodes):
        ip = valid_targets.get(node.node_id)
        if not ip:
            hop_results.append(
                {
                    "hop_index": idx,
                    "node_id": node.node_id,
                    "site_id": node.site_id,
                    "ip": (node.ip or "").strip() or None,
                    "is_pop": node.is_pop,
                    "reachable": None,
                    "status_code": "no_ip",
                    "status_label": "No IP",
                    "avg_ms": None,
                    "packet_loss": None,
                    "error_message": None,
                    "cached": False,
                    "is_break_point": False,
                }
            )
            continue

        pingable_count += 1
        res, is_cached = ping_results_by_ip[ip]
        if is_cached:
            any_cached = True

        entry = {
            "hop_index": idx,
            "node_id": node.node_id,
            "site_id": node.site_id,
            "ip": ip,
            "is_pop": node.is_pop,
            "reachable": bool(res["reachable"]),
            "status_code": res["status_code"],
            "status_label": res["status_label"],
            "avg_ms": res["avg_ms"],
            "packet_loss": res["packet_loss"],
            "error_message": res["error_message"],
            "cached": is_cached,
            "is_break_point": False,
        }

        if entry["reachable"]:
            if first_unreachable is None:
                last_reachable_before_break = entry
        else:
            if first_unreachable is None:
                entry["is_break_point"] = True
                first_unreachable = entry

        hop_results.append(entry)

    if pingable_count == 0:
        summary_status = "no_pingable_ips"
    elif first_unreachable is None:
        summary_status = "all_reachable"
    elif last_reachable_before_break is None:
        summary_status = "all_unreachable"
    else:
        summary_status = "break_detected"

    elapsed_ms = round((time.monotonic() - started_at) * 1000)

    # Cross-tracker Protection Impact Check
    sites_to_check: list[str] = []
    if first_unreachable and first_unreachable.get("site_id"):
        sites_to_check.append(first_unreachable["site_id"])
    if last_reachable_before_break and last_reachable_before_break.get("site_id"):
        sites_to_check.append(last_reachable_before_break["site_id"])
    target_node = payload.nodes[-1]
    if target_node.site_id:
        sites_to_check.append(target_node.site_id)

    protection_impact = get_protection_impact_for_sites(db, sites_to_check)

    reachable_avgs = [
        h["avg_ms"] for h in hop_results if h.get("reachable") and h.get("avg_ms") is not None
    ]
    target_avg_ms = reachable_avgs[-1] if reachable_avgs else None

    _record_ping_trace_history(
        db,
        kind="path_trace",
        target_label=target_node.site_id,
        target_ip=valid_targets.get(target_node.node_id),
        summary_status=summary_status,
        status_label=(
            f"BREAK: {last_reachable_before_break['site_id']} -> {first_unreachable['site_id']}"
            if summary_status == "break_detected" and last_reachable_before_break and first_unreachable
            else f"All {pingable_count} UP"
            if summary_status == "all_reachable"
            else f"First hop DOWN ({first_unreachable['site_id']})"
            if summary_status == "all_unreachable" and first_unreachable
            else "No Pingable IP"
        ),
        break_from_site=last_reachable_before_break["site_id"] if last_reachable_before_break else None,
        break_to_site=first_unreachable["site_id"] if first_unreachable else None,
        break_ip=first_unreachable["ip"] if first_unreachable else None,
        total_hops=len(hop_results),
        pingable_hops=pingable_count,
        elapsed_ms=elapsed_ms,
        avg_ms=target_avg_ms,
        protection_impacted=bool(protection_impact.get("is_on_protection")),
        protection_svlans=protection_impact.get("svlans") or [],
        triggered_by=current_user.username,
    )

    return {
        "summary_status": summary_status,
        "total_hops": len(hop_results),
        "pingable_hops": pingable_count,
        "elapsed_ms": elapsed_ms,
        "cached": any_cached,
        "last_reachable": last_reachable_before_break,
        "first_unreachable": first_unreachable,
        "protection_impact": protection_impact,
        "results": hop_results,
    }


@router.get("/history")
def get_ping_trace_history(
    kind: str = Query(default="all", pattern="^(all|path_trace|single_ping)$"),
    limit: int = Query(default=40, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_client_or_admin),
):
    """
    Returns team-wide recent Path Trace and Single Ping checks, along with
    flapping detection (targets that flipped between UP and DOWN in the last 30m).
    """
    del current_user

    query = db.query(PingTraceHistory)
    if kind != "all":
        query = query.filter(PingTraceHistory.kind == kind)

    rows = (
        query.order_by(desc(PingTraceHistory.created_at), desc(PingTraceHistory.id))
        .limit(limit)
        .all()
    )

    # Compute flapping indicator across the recent 30-minute window
    window_start = datetime.utcnow() - timedelta(minutes=30)
    recent_rows = (
        db.query(
            PingTraceHistory.target_label,
            PingTraceHistory.summary_status,
        )
        .filter(PingTraceHistory.created_at >= window_start)
        .all()
    )
    status_by_target: dict[str, set[str]] = {}
    for target_label, st in recent_rows:
        key = (target_label or "").strip().upper()
        if not key:
            continue
        is_up = st in {"all_reachable", "reachable", "partial_loss"}
        is_down = st in {
            "break_detected",
            "all_unreachable",
            "request_timed_out",
            "dest_host_unreachable",
            "dest_net_unreachable",
            "dest_unreachable",
            "ttl_expired",
            "unreachable",
        }
        if is_up:
            status_by_target.setdefault(key, set()).add("up")
        elif is_down:
            status_by_target.setdefault(key, set()).add("down")

    flapping_targets = {
        k for k, states in status_by_target.items() if "up" in states and "down" in states
    }

    items = [
        {
            "id": r.id,
            "kind": r.kind,
            "target_label": r.target_label,
            "target_ip": r.target_ip,
            "summary_status": r.summary_status,
            "status_label": r.status_label,
            "break_from_site": r.break_from_site,
            "break_to_site": r.break_to_site,
            "break_ip": r.break_ip,
            "total_hops": r.total_hops,
            "pingable_hops": r.pingable_hops,
            "elapsed_ms": r.elapsed_ms,
            "avg_ms": r.avg_ms,
            "protection_impacted": bool(r.protection_impacted),
            "protection_svlans": r.protection_svlans,
            "triggered_by": r.triggered_by,
            "is_flapping": (r.target_label or "").strip().upper() in flapping_targets,
            "created_at": r.created_at.isoformat() if r.created_at else None,
        }
        for r in rows
    ]

    return {
        "total": len(items),
        "flapping_targets": sorted(flapping_targets),
        "items": items,
    }


@router.delete("/history")
def clear_ping_trace_history(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    del current_user
    deleted = db.query(PingTraceHistory).delete(synchronize_session=False)
    db.commit()
    return {"deleted": deleted}
