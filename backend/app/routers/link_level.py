from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.hybrid_page_access import HybridPageAccess
from app.models.user import User
from app.routers.auth import normalize_role, require_client_or_admin

router = APIRouter(prefix="/link-level", tags=["Link Level"])


def require_link_level_access(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_client_or_admin),
):
    if normalize_role(current_user.role) == "admin":
        return current_user

    enabled = (
        db.query(HybridPageAccess)
        .filter(
            HybridPageAccess.page_key == "link-level",
            HybridPageAccess.is_enabled.is_(True),
        )
        .first()
    )

    if not enabled:
        raise HTTPException(status_code=403, detail="Link level client access is disabled")

    return current_user


FLOW_SQL = text(
    """
    WITH tl_by_link AS (
        SELECT
            UPPER(BTRIM(link_id)) AS link_key,
            MIN(NULLIF(BTRIM(sitea_ip), '')) AS ip,
            STRING_AGG(DISTINCT NULLIF(BTRIM(sitea_link_availability_port), ''), ', ') AS avail_port,
            CASE
                WHEN BOOL_OR(LOWER(COALESCE(protocol, '')) = 'https') THEN 'https'
                ELSE 'http'
            END AS protocol,
            MIN(NULLIF(BTRIM(vendor), '')) AS vendor
        FROM mw_total_links
        WHERE link_id IS NOT NULL AND BTRIM(link_id) <> ''
        GROUP BY UPPER(BTRIM(link_id))
    ),
    tl_by_site AS (
        SELECT
            UPPER(SPLIT_PART(BTRIM(sitea_name), '-', 1)) AS site_key,
            MIN(NULLIF(BTRIM(sitea_ip), '')) AS ip,
            STRING_AGG(DISTINCT NULLIF(BTRIM(sitea_link_availability_port), ''), ', ') AS avail_port,
            CASE
                WHEN BOOL_OR(LOWER(COALESCE(protocol, '')) = 'https') THEN 'https'
                ELSE 'http'
            END AS protocol,
            MIN(NULLIF(BTRIM(vendor), '')) AS vendor
        FROM mw_total_links
        WHERE sitea_name IS NOT NULL AND BTRIM(sitea_name) <> ''
          AND sitea_ip IS NOT NULL AND BTRIM(sitea_ip) <> ''
        GROUP BY UPPER(SPLIT_PART(BTRIM(sitea_name), '-', 1))
    ),
    ls_direct AS (
        SELECT DISTINCT ON (UPPER(BTRIM(link_id)))
            UPPER(BTRIM(link_id)) AS link_key,
            link_id,
            vendor,
            bandwidth,
            planning_capacity,
            capacity,
            status,
            media_type,
            site_name_s1,
            site_name_s2,
            revise,
            receive_signal_dbm_s1,
            tx_power_dbm_s1,
            atpc_1_s1
        FROM mw_link_summaries
        WHERE link_id IS NOT NULL AND BTRIM(link_id) <> ''
        ORDER BY UPPER(BTRIM(link_id)), id ASC
    ),
    ls_rev AS (
        SELECT DISTINCT ON (UPPER(BTRIM(revise)))
            UPPER(BTRIM(revise)) AS rev_key,
            vendor,
            bandwidth,
            planning_capacity,
            capacity,
            status,
            media_type,
            site_name_s1,
            site_name_s2,
            link_id,
            revise,
            receive_signal_dbm_s1,
            tx_power_dbm_s1,
            atpc_1_s1
        FROM mw_link_summaries
        WHERE revise IS NOT NULL AND BTRIM(revise) <> ''
        ORDER BY UPPER(BTRIM(revise)), id ASC
    )
    SELECT
        sc.id,
        sc.sitea_id,
        sc.siteb_id,
        sc.link_id,
        sc.category_ne,
        sc.depth,
        sc.dependency,
        sc.pop_site,
        sc.child_site_connectivity,
        sc.child_site_name,
        sc.is_active,

        CASE
            WHEN sc.category_ne = 'Section Fiber' THEN 'Section Fiber'
            WHEN sc.category_ne LIKE 'Section Fiber | %' THEN COALESCE(ls.vendor, lsr.vendor, tl_s1.vendor, tl_s2.vendor, tls_s1.vendor, tls_s2.vendor, mlb.vendor, SUBSTRING(sc.category_ne FROM 17))
            ELSE COALESCE(ls.vendor, lsr.vendor, tl_s1.vendor, tl_s2.vendor, tls_s1.vendor, tls_s2.vendor, mlb.vendor)
        END AS vendor,
        COALESCE(tl_s1.protocol, tl_s2.protocol, tls_s1.protocol, tls_s2.protocol, mlb.protocol, 'http') AS protocol,
        COALESCE(ls.bandwidth, lsr.bandwidth, mlb.bandwidth) AS bandwidth,
        COALESCE(ls.planning_capacity, lsr.planning_capacity, mlb.planning_capacity) AS planning_capacity,
        COALESCE(ls.capacity, lsr.capacity, mlb.type) AS link_capacity,
        COALESCE(ls.status, lsr.status, mlb.status) AS status,
        CASE
            WHEN sc.category_ne = 'Section Fiber' THEN 'Section Fiber'
            ELSE COALESCE(ls.media_type, lsr.media_type, mlb.media_type)
        END AS media_type,
        COALESCE(ls.site_name_s1, lsr.site_name_s1, mlb.site_name_s1, sc.sitea_id) AS site_name_s1,
        COALESCE(ls.site_name_s2, lsr.site_name_s2, mlb.site_name_s2, sc.siteb_id) AS site_name_s2,
        COALESCE(tl_s1.ip, tls_s1.ip, mlb.site_name_s1_ip) AS site_name_s1_ip,
        COALESCE(tl_s2.ip, tls_s2.ip, mlb.site_name_s2_ip) AS site_name_s2_ip,
        COALESCE(tl_s1.avail_port, tls_s1.avail_port, mlb.site_name_s1_port) AS site_name_s1_port,
        COALESCE(tl_s2.avail_port, tls_s2.avail_port, mlb.site_name_s2_port) AS site_name_s2_port,
        COALESCE(ls.receive_signal_dbm_s1, lsr.receive_signal_dbm_s1, mlb.receive_signal_dbm_s1) AS receive_signal_dbm_s1,
        COALESCE(ls.tx_power_dbm_s1, lsr.tx_power_dbm_s1, mlb.tx_power_dbm_s1) AS tx_power_dbm_s1,
        COALESCE(ls.atpc_1_s1, lsr.atpc_1_s1, mlb.atpc_1_s1) AS atpc_1_s1

    FROM site_connectivity sc
    LEFT JOIN ls_direct ls
        ON UPPER(BTRIM(sc.link_id)) = ls.link_key
    LEFT JOIN ls_rev lsr
        ON ls.link_key IS NULL AND UPPER(BTRIM(sc.link_id)) = lsr.rev_key
    LEFT JOIN microwave_link_budgets mlb
        ON sc.link_id = mlb.link_id
    LEFT JOIN tl_by_link tl_s1
        ON UPPER(BTRIM(COALESCE(ls.link_id, lsr.link_id, sc.link_id, ''))) = tl_s1.link_key
    LEFT JOIN tl_by_link tl_s2
        ON UPPER(BTRIM(COALESCE(
            ls.revise,
            lsr.revise,
            CASE
                WHEN sc.siteb_id IS NOT NULL AND sc.sitea_id IS NOT NULL
                THEN sc.siteb_id || '-' || sc.sitea_id
                ELSE ''
            END
        ))) = tl_s2.link_key
    LEFT JOIN tl_by_site tls_s1
        ON tl_s1.ip IS NULL AND UPPER(BTRIM(COALESCE(sc.sitea_id, ''))) = tls_s1.site_key
    LEFT JOIN tl_by_site tls_s2
        ON tl_s2.ip IS NULL AND UPPER(BTRIM(COALESCE(sc.siteb_id, ''))) = tls_s2.site_key
    WHERE sc.is_active = true
      AND (
        :search = ''
        OR LOWER(COALESCE(sc.child_site_name, '')) LIKE LOWER(:like_search)
        OR LOWER(COALESCE(sc.pop_site, '')) LIKE LOWER(:like_search)
        OR LOWER(COALESCE(sc.link_id, '')) LIKE LOWER(:like_search)
        OR LOWER(COALESCE(sc.sitea_id, '')) LIKE LOWER(:like_search)
        OR LOWER(COALESCE(sc.siteb_id, '')) LIKE LOWER(:like_search)
        OR LOWER(COALESCE(sc.category_ne, '')) LIKE LOWER(:like_search)
        OR LOWER(COALESCE(tl_s1.ip, tls_s1.ip, mlb.site_name_s1_ip, '')) LIKE LOWER(:like_search)
        OR LOWER(COALESCE(tl_s2.ip, tls_s2.ip, mlb.site_name_s2_ip, '')) LIKE LOWER(:like_search)
      )
    ORDER BY
        sc.pop_site ASC,
        sc.depth ASC,
        sc.child_site_connectivity ASC,
        sc.child_site_name ASC
    """
)


SINGLE_POP_SQL = text(
    """
    SELECT
        MIN(tl.id) AS id,
        UPPER(SPLIT_PART(BTRIM(tl.sitea_name), '-', 1)) AS base_site,
        MIN(NULLIF(BTRIM(tl.sitea_name), '')) AS sitea_name,
        MIN(NULLIF(BTRIM(tl.sitea_ip), '')) AS sitea_ip,
        STRING_AGG(DISTINCT NULLIF(BTRIM(tl.sitea_link_availability_port), ''), ', ') AS avail_port,
        MIN(NULLIF(BTRIM(tl.vendor), '')) AS vendor,
        MIN(NULLIF(BTRIM(tl.link_type), '')) AS link_type,
        CASE
            WHEN BOOL_OR(LOWER(COALESCE(tl.protocol, '')) = 'https') THEN 'https'
            ELSE 'http'
        END AS protocol
    FROM mw_total_links tl
    WHERE tl.sitea_name IS NOT NULL
      AND BTRIM(tl.sitea_name) <> ''
      AND tl.sitea_ip IS NOT NULL
      AND BTRIM(tl.sitea_ip) <> ''
      AND (
        (
          :search <> ''
          AND (
            LOWER(COALESCE(tl.sitea_name, '')) LIKE LOWER(:like_search)
            OR LOWER(COALESCE(tl.sitea_ip, '')) LIKE LOWER(:like_search)
          )
        )
        OR (
          :search = ''
          AND EXISTS (
            SELECT 1 FROM site_dependencies sd
            WHERE UPPER(BTRIM(sd.site_id)) = UPPER(SPLIT_PART(BTRIM(tl.sitea_name), '-', 1))
              AND UPPER(BTRIM(COALESCE(sd.pop_site, ''))) = UPPER(BTRIM(sd.site_id))
          )
        )
      )
    GROUP BY UPPER(SPLIT_PART(BTRIM(tl.sitea_name), '-', 1))
    ORDER BY base_site ASC
    LIMIT 300
    """
)


VIEW_SQL = text(
    """
    WITH tl_by_link AS (
        SELECT
            UPPER(BTRIM(link_id)) AS link_key,
            MIN(NULLIF(BTRIM(sitea_ip), '')) AS ip,
            STRING_AGG(DISTINCT NULLIF(BTRIM(sitea_link_availability_port), ''), ', ') AS avail_port,
            CASE
                WHEN BOOL_OR(LOWER(COALESCE(protocol, '')) = 'https') THEN 'https'
                ELSE 'http'
            END AS protocol,
            MIN(NULLIF(BTRIM(vendor), '')) AS vendor
        FROM mw_total_links
        WHERE link_id IS NOT NULL AND BTRIM(link_id) <> ''
        GROUP BY UPPER(BTRIM(link_id))
    )
    SELECT
        sc.id,
        sc.sitea_id,
        sc.siteb_id,
        sc.link_id,
        sc.category_ne,
        sc.depth,
        sc.dependency,
        sc.pop_site,
        sc.child_site_connectivity,
        sc.child_site_name,

        COALESCE(ls.link_id, mlb.link_id) AS budget_link_id,
        COALESCE(ls.radio_file_name_s1, mlb.radio_file_name_s1) AS radio_file_name_s1,
        COALESCE(ls.atpc_1_s1, mlb.atpc_1_s1) AS atpc_1_s1,
        COALESCE(ls.tx_power_dbm_s1, mlb.tx_power_dbm_s1) AS tx_power_dbm_s1,
        CASE
            WHEN sc.category_ne = 'Section Fiber' THEN 'Section Fiber'
            WHEN sc.category_ne LIKE 'Section Fiber | %' THEN COALESCE(ls.vendor, tl_s1.vendor, tl_s2.vendor, mlb.vendor, SUBSTRING(sc.category_ne FROM 17))
            ELSE COALESCE(ls.vendor, tl_s1.vendor, tl_s2.vendor, mlb.vendor)
        END AS vendor,
        COALESCE(ls.site_name_s1, mlb.site_name_s1, sc.sitea_id) AS site_name_s1,
        COALESCE(ls.site_name_s2, mlb.site_name_s2, sc.siteb_id) AS site_name_s2,
        COALESCE(ls.revise, mlb.revise) AS revise,
        COALESCE(ls.state_province, mlb.region) AS region,
        COALESCE(ls.latitude_s1, mlb.latitude_s1) AS latitude_s1,
        COALESCE(ls.longitude_s1, mlb.longitude_s1) AS longitude_s1,
        COALESCE(ls.latitude_s2, mlb.latitude_s2) AS latitude_s2,
        COALESCE(ls.longitude_s2, mlb.longitude_s2) AS longitude_s2,
        COALESCE(ls.capacity, mlb.type) AS type,
        COALESCE(ls.frequency_mhz, CAST(mlb.frequency_mhz AS VARCHAR)) AS frequency_mhz,
        COALESCE(ls.path_length_km, mlb.path_length_km) AS path_length_km,
        COALESCE(ls.polarization, mlb.polarization) AS polarization,
        COALESCE(ls.bandwidth, mlb.bandwidth) AS bandwidth,
        COALESCE(ls.planning_capacity, mlb.planning_capacity) AS planning_capacity,
        COALESCE(tl_s1.protocol, tl_s2.protocol, mlb.protocol, 'http') AS protocol,
        COALESCE(tl_s1.ip, mlb.site_name_s1_ip) AS site_name_s1_ip,
        COALESCE(tl_s2.ip, mlb.site_name_s2_ip) AS site_name_s2_ip,
        COALESCE(tl_s1.avail_port, mlb.site_name_s1_port) AS site_name_s1_port,
        COALESCE(tl_s2.avail_port, mlb.site_name_s2_port) AS site_name_s2_port,
        COALESCE(ls.receive_signal_dbm_s1, mlb.receive_signal_dbm_s1) AS receive_signal_dbm_s1,
        COALESCE(ls.design_frequency_1_s1, mlb.design_frequency_1_s1) AS design_frequency_1_s1,
        COALESCE(ls.design_frequency_1_s2, mlb.design_frequency_1_s2) AS design_frequency_1_s2,
        COALESCE(ls.status, mlb.status) AS status,
        CASE
            WHEN sc.category_ne = 'Section Fiber' THEN 'Section Fiber'
            ELSE COALESCE(ls.media_type, mlb.media_type)
        END AS media_type,
        COALESCE(ls.tr_antenna_diameter_s1, mlb.tr_antenna_diameter_s1) AS tr_antenna_diameter_s1,
        COALESCE(ls.tr_antenna_diameter_s2, mlb.tr_antenna_diameter_s2) AS tr_antenna_diameter_s2,
        COALESCE(ls.tr_antenna_height_s1, mlb.tr_antenna_height_s1) AS tr_antenna_height_s1,
        COALESCE(ls.tr_antenna_height_s2, mlb.tr_antenna_height_s2) AS tr_antenna_height_s2,
        COALESCE(ls.tower_height_s1, mlb.tower_height_s1) AS tower_height_s1,
        COALESCE(ls.tower_height_s2, mlb.tower_height_s2) AS tower_height_s2,
        COALESCE(ls.true_azimuth_s1, mlb.true_azimuth_s1) AS true_azimuth_s1,
        COALESCE(ls.true_azimuth_s2, mlb.true_azimuth_s2) AS true_azimuth_s2,
        COALESCE(ls.township, mlb.township) AS township,
        COALESCE(ls.zone, mlb.zone) AS zone
    FROM site_connectivity sc
    LEFT JOIN mw_link_summaries ls
        ON UPPER(BTRIM(sc.link_id)) = UPPER(BTRIM(ls.link_id))
        OR UPPER(BTRIM(sc.link_id)) = UPPER(BTRIM(ls.revise))
    LEFT JOIN microwave_link_budgets mlb
        ON sc.link_id = mlb.link_id
    LEFT JOIN tl_by_link tl_s1
        ON UPPER(BTRIM(COALESCE(ls.link_id, sc.link_id, ''))) = tl_s1.link_key
    LEFT JOIN tl_by_link tl_s2
        ON UPPER(BTRIM(COALESCE(
            ls.revise,
            CASE
                WHEN sc.siteb_id IS NOT NULL AND sc.sitea_id IS NOT NULL
                THEN sc.siteb_id || '-' || sc.sitea_id
                ELSE ''
            END
        ))) = tl_s2.link_key
    WHERE sc.link_id = :link_id
    LIMIT 1
    """
)


def build_login_url(ip: str | None, protocol: str | None) -> str | None:
    if not ip:
        return None

    protocol_value = (protocol or "").strip().lower()

    if "https" in protocol_value:
        scheme = "https"
    elif "http" in protocol_value:
        scheme = "http"
    else:
        scheme = "http"

    return f"{scheme}://{ip}"


@router.get("")
def get_link_level(
    search: str = Query(default=""),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_link_level_access),
):
    del current_user

    clean_search = search.strip()
    rows = db.execute(
        FLOW_SQL,
        {
            "search": clean_search,
            "like_search": f"%{clean_search}%",
        },
    ).mappings().all()

    items = []
    seen_sites: set[str] = set()

    for row in rows:
        preferred_ip = row["site_name_s1_ip"] or row["site_name_s2_ip"]
        login_url = build_login_url(preferred_ip, row["protocol"])

        for s in (row["child_site_name"], row["pop_site"], row["sitea_id"], row["siteb_id"]):
            if s:
                seen_sites.add(str(s).strip().upper())

        items.append(
            {
                "id": row["id"],
                "site_id": row["child_site_name"],
                "label": row["child_site_name"],
                "link_id": row["link_id"],
                "pop_site": row["pop_site"],
                "parent_site": row["siteb_id"],
                "connectivity_label": row["child_site_connectivity"],
                "depth": row["depth"],
                "dependency": row["dependency"],
                "category_ne": row["category_ne"],
                "sitea_id": row["sitea_id"],
                "siteb_id": row["siteb_id"],
                "vendor": row["vendor"],
                "media_type": row["media_type"],
                "status": row["status"],
                "capacity": row["planning_capacity"] or row["bandwidth"],
                "bandwidth": row["bandwidth"],
                "planning_capacity": row["planning_capacity"],
                "protocol": row["protocol"],
                "site_name_s1": row["site_name_s1"],
                "site_name_s2": row["site_name_s2"],
                "site_name_s1_ip": row["site_name_s1_ip"],
                "site_name_s2_ip": row["site_name_s2_ip"],
                "site_name_s1_port": row["site_name_s1_port"],
                "site_name_s2_port": row["site_name_s2_port"],
                "management_ip": preferred_ip,
                "ping_ip": preferred_ip,
                "login_url": login_url,
                "receive_signal_dbm_s1": row["receive_signal_dbm_s1"],
                "tx_power_dbm_s1": row["tx_power_dbm_s1"],
                "atpc_1_s1": row["atpc_1_s1"],
                "is_single_pop": False,
            }
        )

    # Also include Single POP / standalone IDU devices from mw_total_links
    single_rows = db.execute(
        SINGLE_POP_SQL,
        {
            "search": clean_search,
            "like_search": f"%{clean_search}%",
        },
    ).mappings().all()

    for srow in single_rows:
        base_site = (srow["base_site"] or "").strip().upper()
        if not base_site or base_site in seen_sites:
            continue
        seen_sites.add(base_site)
        ip = srow["sitea_ip"]
        proto = srow["protocol"] or "http"
        items.append(
            {
                "id": -int(srow["id"]),
                "site_id": base_site,
                "label": base_site,
                "link_id": f"{base_site}-SINGLE-POP",
                "pop_site": base_site,
                "parent_site": base_site,
                "connectivity_label": "Single POP",
                "depth": 0,
                "dependency": "0",
                "category_ne": "Single POP (No MW Link)",
                "sitea_id": base_site,
                "siteb_id": None,
                "vendor": srow["vendor"],
                "media_type": "Single POP",
                "status": "Single POP (IDU Only)",
                "capacity": srow["link_type"] or "Single POP",
                "bandwidth": None,
                "planning_capacity": None,
                "protocol": proto,
                "site_name_s1": srow["sitea_name"] or base_site,
                "site_name_s2": None,
                "site_name_s1_ip": ip,
                "site_name_s2_ip": None,
                "site_name_s1_port": srow["avail_port"],
                "site_name_s2_port": None,
                "management_ip": ip,
                "ping_ip": ip,
                "login_url": build_login_url(ip, proto),
                "receive_signal_dbm_s1": None,
                "tx_power_dbm_s1": None,
                "atpc_1_s1": None,
                "is_single_pop": True,
            }
        )

    return {
        "total": len(items),
        "items": items,
    }


@router.get("/view")
def get_link_level_view(
    link_id: str = Query(..., min_length=1),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_link_level_access),
):
    del current_user

    row = db.execute(
        VIEW_SQL,
        {"link_id": link_id.strip()},
    ).mappings().first()

    if not row:
        raise HTTPException(status_code=404, detail="Link detail not found")

    preferred_ip = row["site_name_s1_ip"] or row["site_name_s2_ip"]
    login_url = build_login_url(preferred_ip, row["protocol"])

    return {
        "id": row["id"],
        "link_id": row["link_id"],
        "budget_link_id": row["budget_link_id"],
        "pop_site": row["pop_site"],
        "sitea_id": row["sitea_id"],
        "siteb_id": row["siteb_id"],
        "child_site_name": row["child_site_name"],
        "child_site_connectivity": row["child_site_connectivity"],
        "category_ne": row["category_ne"],
        "depth": row["depth"],
        "dependency": row["dependency"],
        "vendor": row["vendor"],
        "media_type": row["media_type"],
        "status": row["status"],
        "site_name_s1": row["site_name_s1"],
        "site_name_s2": row["site_name_s2"],
        "revise": row["revise"],
        "region": row["region"],
        "township": row["township"],
        "zone": row["zone"],
        "latitude_s1": row["latitude_s1"],
        "longitude_s1": row["longitude_s1"],
        "latitude_s2": row["latitude_s2"],
        "longitude_s2": row["longitude_s2"],
        "type": row["type"],
        "frequency_mhz": row["frequency_mhz"],
        "path_length_km": row["path_length_km"],
        "polarization": row["polarization"],
        "bandwidth": row["bandwidth"],
        "planning_capacity": row["planning_capacity"],
        "protocol": row["protocol"],
        "site_name_s1_ip": row["site_name_s1_ip"],
        "site_name_s2_ip": row["site_name_s2_ip"],
        "site_name_s1_port": row["site_name_s1_port"],
        "site_name_s2_port": row["site_name_s2_port"],
        "management_ip": preferred_ip,
        "ping_ip": preferred_ip,
        "login_url": login_url,
        "radio_file_name_s1": row["radio_file_name_s1"],
        "atpc_1_s1": row["atpc_1_s1"],
        "tx_power_dbm_s1": row["tx_power_dbm_s1"],
        "receive_signal_dbm_s1": row["receive_signal_dbm_s1"],
        "design_frequency_1_s1": row["design_frequency_1_s1"],
        "design_frequency_1_s2": row["design_frequency_1_s2"],
        "tr_antenna_diameter_s1": row["tr_antenna_diameter_s1"],
        "tr_antenna_diameter_s2": row["tr_antenna_diameter_s2"],
        "tr_antenna_height_s1": row["tr_antenna_height_s1"],
        "tr_antenna_height_s2": row["tr_antenna_height_s2"],
        "tower_height_s1": row["tower_height_s1"],
        "tower_height_s2": row["tower_height_s2"],
        "true_azimuth_s1": row["true_azimuth_s1"],
        "true_azimuth_s2": row["true_azimuth_s2"],
    }
