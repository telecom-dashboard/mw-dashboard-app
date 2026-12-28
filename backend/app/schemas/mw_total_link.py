from typing import Optional

from pydantic import BaseModel, ConfigDict


class MwTotalLinkBase(BaseModel):
    sitea_name: Optional[str] = None
    siteb_name: Optional[str] = None
    link_id: Optional[str] = None
    sitea_utilization_port: Optional[str] = None
    sitea_link_availability_port: Optional[str] = None
    sitea_ip: Optional[str] = None
    ip_utilization_port: Optional[str] = None
    ip_link_availability_port: Optional[str] = None
    vendor: Optional[str] = None
    link_id_alt: Optional[str] = None
    link_type: Optional[str] = None
    nec_capacity: Optional[str] = None
    sitea_link_availability_port_tt_alarm: Optional[str] = None
    for_auto_tt: Optional[str] = None
    duplicate_check: Optional[str] = None
    protocol: Optional[str] = None


class MwTotalLinkCreate(MwTotalLinkBase):
    pass


class MwTotalLinkUpdate(MwTotalLinkBase):
    pass


class MwTotalLinkRead(MwTotalLinkBase):
    id: int

    model_config = ConfigDict(from_attributes=True)
