from datetime import datetime

from sqlalchemy import Boolean, DateTime, Float, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class TrackerImportBatch(Base):
    __tablename__ = "tracker_import_batches"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    tracker_type: Mapped[str] = mapped_column(String(50), unique=True, index=True, nullable=False)
    filename: Mapped[str] = mapped_column(String(255), nullable=False)
    sheet_name: Mapped[str] = mapped_column(String(120), nullable=False)
    total_rows: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    active_rows: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    imported_by: Mapped[str | None] = mapped_column(String(120), nullable=True)
    imported_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=datetime.utcnow,
        onupdate=datetime.utcnow,
        nullable=False,
    )


class MwIssueTrackerRecord(Base):
    __tablename__ = "mw_issue_tracker_records"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    row_no: Mapped[str | None] = mapped_column(String(50), nullable=True)
    week: Mapped[str | None] = mapped_column(String(50), nullable=True)
    priority: Mapped[str | None] = mapped_column(String(50), nullable=True)
    vendor: Mapped[str | None] = mapped_column(String(100), nullable=True)
    region: Mapped[str | None] = mapped_column(String(100), nullable=True)

    issue_site_id: Mapped[str | None] = mapped_column(String(255), index=True, nullable=True)
    site_a: Mapped[str | None] = mapped_column(String(150), index=True, nullable=True)
    site_b: Mapped[str | None] = mapped_column(String(150), index=True, nullable=True)
    link_id: Mapped[str | None] = mapped_column(String(255), index=True, nullable=True)

    configuration: Mapped[str | None] = mapped_column(String(150), nullable=True)
    issue_type: Mapped[str | None] = mapped_column(String(200), nullable=True)
    alarm_description: Mapped[str | None] = mapped_column(Text, nullable=True)
    mw_bo_suggestion: Mapped[str | None] = mapped_column(Text, nullable=True)
    utilization_pct: Mapped[str | None] = mapped_column(String(50), nullable=True)

    escalated_date: Mapped[str | None] = mapped_column(String(50), nullable=True)
    resolved_date: Mapped[str | None] = mapped_column(String(50), nullable=True)
    current_status: Mapped[str | None] = mapped_column(String(200), index=True, nullable=True)
    owner: Mapped[str | None] = mapped_column(String(150), nullable=True)
    wo_no_remarks: Mapped[str | None] = mapped_column(Text, nullable=True)
    plan_remarks: Mapped[str | None] = mapped_column(Text, nullable=True)
    aging_days: Mapped[str | None] = mapped_column(String(50), nullable=True)

    is_active_issue: Mapped[bool] = mapped_column(Boolean, default=True, index=True, nullable=False)
    searchable_sites: Mapped[str] = mapped_column(Text, index=True, default="", nullable=False)
    imported_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=datetime.utcnow,
        nullable=False,
    )


class MwRslTrackerRecord(Base):
    __tablename__ = "mw_rsl_tracker_records"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    row_no: Mapped[str | None] = mapped_column(String(50), nullable=True)
    week: Mapped[str | None] = mapped_column(String(50), nullable=True)
    region: Mapped[str | None] = mapped_column(String(120), nullable=True)
    link_id: Mapped[str | None] = mapped_column(String(255), index=True, nullable=True)
    capacity: Mapped[str | None] = mapped_column(String(100), nullable=True)
    vendor: Mapped[str | None] = mapped_column(String(100), nullable=True)

    planned_tx_power: Mapped[str | None] = mapped_column(String(50), nullable=True)
    planned_rsl: Mapped[str | None] = mapped_column(String(50), nullable=True)
    max_actual_rsl: Mapped[str | None] = mapped_column(String(50), nullable=True)
    rsl_difference: Mapped[str | None] = mapped_column(String(50), nullable=True)
    impact_site: Mapped[str | None] = mapped_column(String(100), nullable=True)
    priority: Mapped[str | None] = mapped_column(String(50), nullable=True)

    status: Mapped[str | None] = mapped_column(String(200), index=True, nullable=True)
    closed_date: Mapped[str | None] = mapped_column(String(50), nullable=True)
    wo_number: Mapped[str | None] = mapped_column(String(200), nullable=True)
    bo_remarks: Mapped[str | None] = mapped_column(Text, nullable=True)
    field_remarks: Mapped[str | None] = mapped_column(Text, nullable=True)
    field_action_remarks: Mapped[str | None] = mapped_column(Text, nullable=True)
    escalated_date: Mapped[str | None] = mapped_column(String(50), nullable=True)
    aging_day: Mapped[str | None] = mapped_column(String(50), nullable=True)

    is_active_issue: Mapped[bool] = mapped_column(Boolean, default=True, index=True, nullable=False)
    searchable_sites: Mapped[str] = mapped_column(Text, index=True, default="", nullable=False)
    imported_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=datetime.utcnow,
        nullable=False,
    )


class MwUtilizationRecord(Base):
    __tablename__ = "mw_utilization_records"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    row_no: Mapped[str | None] = mapped_column(String(50), nullable=True)
    site_a: Mapped[str | None] = mapped_column(String(150), index=True, nullable=True)
    site_b: Mapped[str | None] = mapped_column(String(150), index=True, nullable=True)
    state_province: Mapped[str | None] = mapped_column(String(150), nullable=True)
    township: Mapped[str | None] = mapped_column(String(150), nullable=True)
    zone: Mapped[str | None] = mapped_column(String(100), nullable=True)
    ring_id: Mapped[str | None] = mapped_column(String(255), nullable=True)
    tx_vendor: Mapped[str | None] = mapped_column(String(100), nullable=True)
    dependent_sites: Mapped[str | None] = mapped_column(String(100), nullable=True)

    link_name_ab: Mapped[str | None] = mapped_column(String(255), index=True, nullable=True)
    link_name_ba: Mapped[str | None] = mapped_column(String(255), nullable=True)
    status: Mapped[str | None] = mapped_column(String(200), nullable=True)
    remarks: Mapped[str | None] = mapped_column(Text, nullable=True)
    link_type: Mapped[str | None] = mapped_column(String(100), nullable=True)
    max_actual_capacity_mbps: Mapped[str | None] = mapped_column(String(80), nullable=True)
    media_type: Mapped[str | None] = mapped_column(String(100), nullable=True)
    modulation: Mapped[str | None] = mapped_column(String(150), nullable=True)
    channel_width: Mapped[str | None] = mapped_column(String(100), nullable=True)
    max_planned_capacity_mbps: Mapped[str | None] = mapped_column(String(80), nullable=True)
    pba_site_id: Mapped[str | None] = mapped_column(String(150), index=True, nullable=True)
    idu_type_model: Mapped[str | None] = mapped_column(String(200), nullable=True)
    mgmt_ip_a: Mapped[str | None] = mapped_column(String(100), nullable=True)
    mgmt_ip_b: Mapped[str | None] = mapped_column(String(100), nullable=True)

    max4_avg_mbps: Mapped[float | None] = mapped_column(Float, nullable=True)
    max4_avg_pct: Mapped[float | None] = mapped_column(Float, nullable=True)
    max4_avg_category: Mapped[str | None] = mapped_column(String(50), nullable=True)

    max_week_mbps: Mapped[float | None] = mapped_column(Float, nullable=True)
    max_week_pct: Mapped[float | None] = mapped_column(Float, nullable=True)
    max_week_category: Mapped[str | None] = mapped_column(String(50), index=True, nullable=True)

    report_remark: Mapped[str | None] = mapped_column(Text, nullable=True)
    issue_type: Mapped[str | None] = mapped_column(String(255), nullable=True)
    actual_status: Mapped[str | None] = mapped_column(String(255), index=True, nullable=True)

    is_high_utilization: Mapped[bool] = mapped_column(Boolean, default=False, index=True, nullable=False)
    has_reported_issue: Mapped[bool] = mapped_column(Boolean, default=False, index=True, nullable=False)
    searchable_sites: Mapped[str] = mapped_column(Text, index=True, default="", nullable=False)
    imported_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=datetime.utcnow,
        nullable=False,
    )


class MwHighUtilizationRecord(Base):
    __tablename__ = "mw_high_utilization_records"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    link_id: Mapped[str | None] = mapped_column(String(255), index=True, nullable=True)
    link_ba: Mapped[str | None] = mapped_column(String(255), index=True, nullable=True)
    tx_zone: Mapped[str | None] = mapped_column(String(100), nullable=True)
    vendor: Mapped[str | None] = mapped_column(String(100), nullable=True)
    capacity: Mapped[str | None] = mapped_column(String(100), nullable=True)
    bandwidth: Mapped[str | None] = mapped_column(String(100), nullable=True)
    identified_week: Mapped[str | None] = mapped_column(String(100), nullable=True)
    capacity_of_link: Mapped[str | None] = mapped_column(String(100), nullable=True)
    throughput_mbps: Mapped[str | None] = mapped_column(String(100), nullable=True)
    planning_capacity: Mapped[str | None] = mapped_column(String(100), nullable=True)
    utilization_status: Mapped[str | None] = mapped_column(String(150), index=True, nullable=True)
    planning_utilization: Mapped[str | None] = mapped_column(String(100), nullable=True)
    case_close_week_no: Mapped[str | None] = mapped_column(String(100), nullable=True)
    mw_project_planning: Mapped[str | None] = mapped_column(String(200), nullable=True)
    mw_solution_final: Mapped[str | None] = mapped_column(String(255), nullable=True)
    mw_reroute_link_id: Mapped[str | None] = mapped_column(String(255), index=True, nullable=True)
    mw_solution_temporary: Mapped[str | None] = mapped_column(String(255), nullable=True)
    issue_type: Mapped[str | None] = mapped_column(String(255), index=True, nullable=True)
    issue_closed_date: Mapped[str | None] = mapped_column(String(200), nullable=True)
    wo_no: Mapped[str | None] = mapped_column(String(255), nullable=True)

    is_high_utilization: Mapped[bool] = mapped_column(Boolean, default=True, index=True, nullable=False)
    has_reported_issue: Mapped[bool] = mapped_column(Boolean, default=False, index=True, nullable=False)
    searchable_sites: Mapped[str] = mapped_column(Text, index=True, default="", nullable=False)
    imported_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=datetime.utcnow,
        nullable=False,
    )


class MwProtectionTrackerRecord(Base):
    __tablename__ = "mw_protection_tracker_records"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    svlan: Mapped[str | None] = mapped_column(String(100), index=True, nullable=True)
    pop_to_pop_paths: Mapped[str | None] = mapped_column(String(255), index=True, nullable=True)
    point_to_point_peering: Mapped[str | None] = mapped_column(String(255), index=True, nullable=True)
    mw_link_ab: Mapped[str | None] = mapped_column(String(255), index=True, nullable=True)
    unique_link_id: Mapped[str | None] = mapped_column(String(255), index=True, nullable=True)
    mw_vendor: Mapped[str | None] = mapped_column(String(100), nullable=True)
    config: Mapped[str | None] = mapped_column(String(100), nullable=True)
    plan_capacity: Mapped[str | None] = mapped_column(String(100), nullable=True)
    report_capacity: Mapped[str | None] = mapped_column(String(100), nullable=True)
    min_capacity_on_mw_paths: Mapped[str | None] = mapped_column(String(100), nullable=True)
    mw_link_status: Mapped[str | None] = mapped_column(String(150), index=True, nullable=True)
    owner: Mapped[str | None] = mapped_column(String(150), nullable=True)
    rca: Mapped[str | None] = mapped_column(Text, nullable=True)
    isis_protocol_status: Mapped[str | None] = mapped_column(String(100), index=True, nullable=True)
    mw_remark: Mapped[str | None] = mapped_column(Text, nullable=True)
    ip_mw_remark: Mapped[str | None] = mapped_column(Text, nullable=True)

    is_active_issue: Mapped[bool] = mapped_column(Boolean, default=False, index=True, nullable=False)
    searchable_sites: Mapped[str] = mapped_column(Text, index=True, default="", nullable=False)
    imported_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=datetime.utcnow,
        nullable=False,
    )
