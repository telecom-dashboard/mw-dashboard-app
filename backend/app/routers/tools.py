from concurrent.futures import ThreadPoolExecutor
import ipaddress
import platform
import re
import subprocess
import threading
import time

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.models.user import User
from app.routers.auth import require_client_or_admin

router = APIRouter(prefix="/tools", tags=["tools"])

_HOSTNAME_RE = re.compile(r"^[A-Za-z0-9](?:[A-Za-z0-9.-]{0,251}[A-Za-z0-9])?$")
_PING_CACHE_TTL_SECONDS = 30.0
_PING_CACHE_LOCK = threading.Lock()
_PING_CACHE: dict[str, tuple[float, dict]] = {}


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


@router.get("/ping")
def ping_direct(
    host: str | None = None,
    ip: str | None = None,
    current_user: User = Depends(require_client_or_admin),
):
    del current_user
    target = _validate_target(host or ip or "")
    ping_result = run_ping(target)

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
    current_user: User = Depends(require_client_or_admin),
):
    """
    On-Demand 1-Click Trace Path (Find Break Point):
    Runs lightweight parallel fast pings (2 packets, 1s timeout, 30s TTL cache)
    along a single POP -> Target chain and identifies the exact break point.
    """
    del current_user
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

    return {
        "summary_status": summary_status,
        "total_hops": len(hop_results),
        "pingable_hops": pingable_count,
        "elapsed_ms": elapsed_ms,
        "cached": any_cached,
        "last_reachable": last_reachable_before_break,
        "first_unreachable": first_unreachable,
        "results": hop_results,
    }
