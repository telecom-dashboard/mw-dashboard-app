from __future__ import annotations

import threading
import time
from typing import Any

from sqlalchemy.orm import Session

from app.models.site_issue_tracker import MwProtectionTrackerRecord

_STATUS_CACHE_TTL_SECONDS = 30.0
_PROTECTION_INDEX_TTL_SECONDS = 60.0

_CACHE_LOCK = threading.Lock()
_STATUS_CACHE: tuple[float, dict[str, Any]] | None = None
_PROTECTION_INDEX_CACHE: tuple[float, list[dict[str, Any]]] | None = None


def get_cached_tracker_status() -> dict[str, Any] | None:
    now = time.monotonic()
    with _CACHE_LOCK:
        if _STATUS_CACHE and (now - _STATUS_CACHE[0]) < _STATUS_CACHE_TTL_SECONDS:
            return _STATUS_CACHE[1]
    return None


def set_cached_tracker_status(payload: dict[str, Any]) -> None:
    with _CACHE_LOCK:
        global _STATUS_CACHE
        _STATUS_CACHE = (time.monotonic(), payload)


def invalidate_tracker_caches() -> None:
    with _CACHE_LOCK:
        global _STATUS_CACHE, _PROTECTION_INDEX_CACHE
        _STATUS_CACHE = None
        _PROTECTION_INDEX_CACHE = None


def _load_protection_index(db: Session) -> list[dict[str, Any]]:
    global _PROTECTION_INDEX_CACHE
    now = time.monotonic()
    with _CACHE_LOCK:
        if (
            _PROTECTION_INDEX_CACHE
            and (now - _PROTECTION_INDEX_CACHE[0]) < _PROTECTION_INDEX_TTL_SECONDS
        ):
            return _PROTECTION_INDEX_CACHE[1]

    rows = (
        db.query(
            MwProtectionTrackerRecord.svlan,
            MwProtectionTrackerRecord.pop_to_pop_paths,
            MwProtectionTrackerRecord.mw_link_ab,
            MwProtectionTrackerRecord.unique_link_id,
            MwProtectionTrackerRecord.mw_link_status,
            MwProtectionTrackerRecord.is_active_issue,
            MwProtectionTrackerRecord.searchable_sites,
        )
        .all()
    )

    entries: list[dict[str, Any]] = []
    for row in rows:
        entries.append(
            {
                "svlan": (row.svlan or "").strip(),
                "pop_to_pop_paths": (row.pop_to_pop_paths or "").strip(),
                "mw_link_ab": (row.mw_link_ab or "").strip(),
                "unique_link_id": (row.unique_link_id or "").strip(),
                "mw_link_status": (row.mw_link_status or "").strip(),
                "is_active_issue": bool(row.is_active_issue),
                "searchable_upper": f" {(row.searchable_sites or '').strip()} ".upper(),
                "link_upper": f"{row.mw_link_ab or ''} {row.unique_link_id or ''} {row.pop_to_pop_paths or ''}".upper(),
            }
        )

    with _CACHE_LOCK:
        _PROTECTION_INDEX_CACHE = (time.monotonic(), entries)

    return entries


def get_protection_impact_for_sites(
    db: Session,
    site_ids: list[str],
) -> dict[str, Any]:
    """
    Check if any of the given site IDs (e.g. a break-point hop or searched site)
    participates in one or more MW Protection Tracker SVLAN routes.
    """
    cleaned_sites: list[str] = []
    seen_sites: set[str] = set()
    for raw in site_ids:
        token = (raw or "").strip().upper()
        # Handle labels like "POP -> SITE" by extracting first token too
        if "→" in token:
            token = token.split("→", 1)[0].strip()
        if len(token) < 2 or token in seen_sites:
            continue
        seen_sites.add(token)
        cleaned_sites.append(token)

    if not cleaned_sites:
        return {
            "is_on_protection": False,
            "matched_sites": [],
            "total_routes": 0,
            "svlans": [],
            "routes": [],
            "has_protection_issue": False,
        }

    entries = _load_protection_index(db)
    matched_routes_by_key: dict[str, dict[str, Any]] = {}
    matched_sites: set[str] = set()
    has_protection_issue = False

    for entry in entries:
        searchable = entry["searchable_upper"]
        link_upper = entry["link_upper"]
        hit_sites = [
            s
            for s in cleaned_sites
            if (f" {s} " in searchable) or (s in link_upper)
        ]
        if not hit_sites:
            continue

        matched_sites.update(hit_sites)
        svlan = entry["svlan"]
        pop_path = entry["pop_to_pop_paths"]
        route_key = f"{svlan}::{pop_path}"
        status_lower = entry["mw_link_status"].lower()
        is_mw_issue = bool(status_lower and status_lower != "working") or entry["is_active_issue"]
        if is_mw_issue:
            has_protection_issue = True

        existing = matched_routes_by_key.get(route_key)
        if not existing:
            matched_routes_by_key[route_key] = {
                "svlan": svlan or "-",
                "pop_to_pop_paths": pop_path or "-",
                "has_issue": is_mw_issue,
                "matched_links": [entry["mw_link_ab"] or entry["unique_link_id"]]
                if (entry["mw_link_ab"] or entry["unique_link_id"])
                else [],
            }
        else:
            if is_mw_issue:
                existing["has_issue"] = True
            link_label = entry["mw_link_ab"] or entry["unique_link_id"]
            if link_label and link_label not in existing["matched_links"]:
                existing["matched_links"].append(link_label)

    routes = sorted(
        matched_routes_by_key.values(),
        key=lambda r: (0 if r["has_issue"] else 1, r["svlan"], r["pop_to_pop_paths"]),
    )
    svlans = list(dict.fromkeys(r["svlan"] for r in routes if r["svlan"] and r["svlan"] != "-"))

    return {
        "is_on_protection": len(routes) > 0,
        "matched_sites": sorted(matched_sites),
        "total_routes": len(routes),
        "svlans": svlans,
        "routes": routes[:12],
        "has_protection_issue": has_protection_issue,
    }
