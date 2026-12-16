import ipaddress
import platform
import re
import subprocess

from fastapi import APIRouter, Depends, HTTPException

from app.models.user import User
from app.routers.auth import require_client_or_admin

router = APIRouter(prefix="/tools", tags=["tools"])

_HOSTNAME_RE = re.compile(r"^[A-Za-z0-9](?:[A-Za-z0-9.-]{0,251}[A-Za-z0-9])?$")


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


def run_ping(ip: str):
    system_name = platform.system().lower()

    if system_name == "windows":
        cmd = ["ping", "-n", "4", "-w", "2000", ip]
    elif system_name == "darwin":
        cmd = ["ping", "-c", "4", "-W", "2000", ip]
    else:
        cmd = ["ping", "-c", "4", "-W", "2", ip]

    try:
        result = subprocess.run(cmd, capture_output=True, text=True, timeout=15)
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
            "sent": 4,
            "received": 0,
            "packet_loss": 100.0,
            "min_ms": None,
            "avg_ms": None,
            "max_ms": None,
            "error_message": "Request timed out (no response within 15s)",
            "raw_output": partial_output or "Ping command timed out after 15 seconds.",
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
