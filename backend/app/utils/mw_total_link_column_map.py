MW_TOTAL_LINK_COLUMN_MAP = {
    "SiteA Name": "sitea_name",
    "SiteB Name": "siteb_name",
    "LinkID": "link_id",
    "SiteA Utilization PORT": "sitea_utilization_port",
    "SiteA Link Availability PORT": "sitea_link_availability_port",
    "SiteA IP": "sitea_ip",
    "IP-Utilization Port": "ip_utilization_port",
    "IP-Link Availability Port": "ip_link_availability_port",
    "Vendor": "vendor",
    "Link ID": "link_id_alt",
    "Type": "link_type",
    "NEC Capacity": "nec_capacity",
    "SiteA Link Availability PORT for TT alarm": "sitea_link_availability_port_tt_alarm",
    "For Auto TT": "for_auto_tt",
    "Duplicate check": "duplicate_check",
    "Protocol": "protocol",
}

HTTPS_SITEA_KEYWORDS = (
    "NR9120",
    "VR4",
    "NR8250",
    "VR2",
    "VR10",
    "VR",
    "NR9150",
    "NR8120",
)


def derive_protocol_from_sitea(sitea_name: str | None) -> str:
    if not sitea_name:
        return "http"
    upper_name = str(sitea_name).upper()
    if any(keyword in upper_name for keyword in HTTPS_SITEA_KEYWORDS):
        return "https"
    return "http"
