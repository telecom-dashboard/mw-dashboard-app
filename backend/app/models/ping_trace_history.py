from datetime import datetime

from sqlalchemy import Boolean, DateTime, Float, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class PingTraceHistory(Base):
    __tablename__ = "ping_trace_history"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    kind: Mapped[str] = mapped_column(String(24), index=True, nullable=False)  # "path_trace" | "single_ping"
    target_label: Mapped[str] = mapped_column(String(160), index=True, nullable=False)
    target_ip: Mapped[str | None] = mapped_column(String(100), nullable=True)
    summary_status: Mapped[str] = mapped_column(String(40), index=True, nullable=False)
    status_label: Mapped[str | None] = mapped_column(String(120), nullable=True)
    break_from_site: Mapped[str | None] = mapped_column(String(120), nullable=True)
    break_to_site: Mapped[str | None] = mapped_column(String(120), nullable=True)
    break_ip: Mapped[str | None] = mapped_column(String(100), nullable=True)
    total_hops: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    pingable_hops: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    elapsed_ms: Mapped[int | None] = mapped_column(Integer, nullable=True)
    avg_ms: Mapped[float | None] = mapped_column(Float, nullable=True)
    protection_impacted: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    protection_svlans: Mapped[str | None] = mapped_column(Text, nullable=True)
    triggered_by: Mapped[str | None] = mapped_column(String(120), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=datetime.utcnow,
        index=True,
        nullable=False,
    )
