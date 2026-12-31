from sqlalchemy import text
from sqlalchemy.engine import Engine

INDEX_STATEMENTS = [
    # Site connectivity indexes for Link Level topology query
    "CREATE INDEX IF NOT EXISTS ix_site_connectivity_pop_site ON site_connectivity (pop_site)",
    "CREATE INDEX IF NOT EXISTS ix_site_connectivity_active_pop_depth ON site_connectivity (is_active, pop_site, depth)",
    # Weekly utilization indexes for Utilization Check vendor breakdown and pct sorting
    "CREATE INDEX IF NOT EXISTS ix_mw_util_tx_vendor ON mw_utilization_records (tx_vendor)",
    "CREATE INDEX IF NOT EXISTS ix_mw_util_high_pct ON mw_utilization_records (is_high_utilization, max_week_pct)",
    "CREATE INDEX IF NOT EXISTS ix_mw_util_max4_pct ON mw_utilization_records (max4_avg_pct)",
    # High utilization & protection tracker lookup helpers
    "CREATE INDEX IF NOT EXISTS ix_mw_hu_vendor ON mw_high_utilization_records (vendor)",
    "CREATE INDEX IF NOT EXISTS ix_mw_prot_svlan_status ON mw_protection_tracker_records (svlan, mw_link_status)",
    # Ping/trace history ordering index
    "CREATE INDEX IF NOT EXISTS ix_ping_trace_history_kind_created ON ping_trace_history (kind, created_at DESC)",
    # MW Total Link lookup indexes & idempotent column migration
    "CREATE INDEX IF NOT EXISTS ix_mw_total_links_vendor_type ON mw_total_links (vendor, link_type)",
    "CREATE INDEX IF NOT EXISTS ix_mw_total_links_link_id ON mw_total_links (link_id)",
    "ALTER TABLE mw_total_links ADD COLUMN IF NOT EXISTS protocol VARCHAR",
    "CREATE INDEX IF NOT EXISTS ix_mw_total_links_protocol ON mw_total_links (protocol)",
    (
        "UPDATE mw_total_links "
        "SET protocol = CASE "
        "WHEN UPPER(COALESCE(sitea_name, '')) ~ '(NR9120|VR4|NR8250|VR2|VR10|VR|NR9150|NR8120)' THEN 'https' "
        "ELSE 'http' "
        "END "
        "WHERE protocol IS NULL OR BTRIM(protocol) = ''"
    ),
    # MW Link Summary lookup indexes
    "CREATE INDEX IF NOT EXISTS ix_mw_link_summaries_link_id ON mw_link_summaries (link_id)",
    "CREATE INDEX IF NOT EXISTS ix_mw_link_summaries_revise ON mw_link_summaries (revise)",
    "CREATE INDEX IF NOT EXISTS ix_mw_link_summaries_status_vendor ON mw_link_summaries (status, vendor)",
]


def ensure_performance_indexes(engine: Engine) -> None:
    """Idempotently create performance indexes on existing PostgreSQL tables."""
    with engine.begin() as conn:
        for stmt in INDEX_STATEMENTS:
            try:
                conn.execute(text(stmt))
            except Exception:
                # Ignore on dialects or tables that are not yet initialized
                pass
