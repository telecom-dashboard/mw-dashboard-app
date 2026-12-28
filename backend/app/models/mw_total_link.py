from sqlalchemy import Column, DateTime, Integer, String, func

from app.core.database import Base


class MwTotalLink(Base):
    __tablename__ = "mw_total_links"

    id = Column(Integer, primary_key=True, index=True)

    sitea_name = Column(String, nullable=True, index=True)
    siteb_name = Column(String, nullable=True, index=True)
    link_id = Column(String, nullable=True, index=True)
    sitea_utilization_port = Column(String, nullable=True)
    sitea_link_availability_port = Column(String, nullable=True)
    sitea_ip = Column(String, nullable=True, index=True)
    ip_utilization_port = Column(String, nullable=True)
    ip_link_availability_port = Column(String, nullable=True)
    vendor = Column(String, nullable=True, index=True)
    link_id_alt = Column(String, nullable=True, index=True)
    link_type = Column(String, nullable=True, index=True)
    nec_capacity = Column(String, nullable=True)
    sitea_link_availability_port_tt_alarm = Column(String, nullable=True)
    for_auto_tt = Column(String, nullable=True)
    duplicate_check = Column(String, nullable=True)
    protocol = Column(String, nullable=True, index=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )
