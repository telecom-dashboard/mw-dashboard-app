import io
from typing import List, Optional

import openpyxl
import pandas as pd
from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from fastapi.responses import StreamingResponse
from sqlalchemy import asc, desc, func, or_
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.models.mw_total_link import MwTotalLink
from app.models.user import User
from app.routers.auth import require_admin
from app.schemas.mw_total_link import (
    MwTotalLinkCreate,
    MwTotalLinkRead,
    MwTotalLinkUpdate,
)
from app.utils.audit import create_audit_log, model_to_audit_dict
from app.utils.mw_total_link_column_map import (
    MW_TOTAL_LINK_COLUMN_MAP,
    derive_protocol_from_sitea,
)

router = APIRouter(
    prefix="/mw-total-links",
    tags=["MW Total Links"],
)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


SORTABLE_FIELDS = {
    "id": MwTotalLink.id,
    "sitea_name": MwTotalLink.sitea_name,
    "siteb_name": MwTotalLink.siteb_name,
    "link_id": MwTotalLink.link_id,
    "sitea_utilization_port": MwTotalLink.sitea_utilization_port,
    "sitea_link_availability_port": MwTotalLink.sitea_link_availability_port,
    "sitea_ip": MwTotalLink.sitea_ip,
    "ip_utilization_port": MwTotalLink.ip_utilization_port,
    "ip_link_availability_port": MwTotalLink.ip_link_availability_port,
    "vendor": MwTotalLink.vendor,
    "link_id_alt": MwTotalLink.link_id_alt,
    "link_type": MwTotalLink.link_type,
    "nec_capacity": MwTotalLink.nec_capacity,
    "sitea_link_availability_port_tt_alarm": MwTotalLink.sitea_link_availability_port_tt_alarm,
    "for_auto_tt": MwTotalLink.for_auto_tt,
    "duplicate_check": MwTotalLink.duplicate_check,
    "protocol": MwTotalLink.protocol,
    "created_at": MwTotalLink.created_at,
    "updated_at": MwTotalLink.updated_at,
}


def clean_str(value) -> Optional[str]:
    if value is None:
        return None
    if isinstance(value, float):
        if pd.isna(value):
            return None
        if value.is_integer():
            return str(int(value))
        return str(value)
    text = str(value).strip()
    if text == "" or text.lower() in {"nan", "none", "null"}:
        return None
    return text


def build_export_dataframe(items: list[MwTotalLink]) -> pd.DataFrame:
    export_rows = []
    for item in items:
        row = {}
        for excel_col, db_col in MW_TOTAL_LINK_COLUMN_MAP.items():
            row[excel_col] = getattr(item, db_col, None)
        export_rows.append(row)

    return pd.DataFrame(export_rows, columns=list(MW_TOTAL_LINK_COLUMN_MAP.keys()))


def build_filtered_query(
    db: Session,
    search: Optional[str] = None,
    vendor: Optional[str] = None,
    link_type: Optional[str] = None,
):
    query = db.query(MwTotalLink)

    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                MwTotalLink.sitea_name.ilike(term),
                MwTotalLink.siteb_name.ilike(term),
                MwTotalLink.link_id.ilike(term),
                MwTotalLink.link_id_alt.ilike(term),
                MwTotalLink.sitea_ip.ilike(term),
                MwTotalLink.vendor.ilike(term),
                MwTotalLink.link_type.ilike(term),
                MwTotalLink.sitea_utilization_port.ilike(term),
                MwTotalLink.sitea_link_availability_port.ilike(term),
                MwTotalLink.ip_utilization_port.ilike(term),
                MwTotalLink.ip_link_availability_port.ilike(term),
                MwTotalLink.for_auto_tt.ilike(term),
                MwTotalLink.protocol.ilike(term),
            )
        )

    if vendor and vendor != "All":
        query = query.filter(MwTotalLink.vendor == vendor)

    if link_type and link_type != "All":
        query = query.filter(MwTotalLink.link_type == link_type)

    return query


@router.get("", include_in_schema=False)
@router.get("/")
def get_mw_total_links(
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=200),
    search: Optional[str] = Query(None),
    vendor: Optional[str] = Query(None),
    link_type: Optional[str] = Query(None),
    sort_by: str = Query("id"),
    sort_dir: str = Query("asc"),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    del current_user

    query = build_filtered_query(
        db=db,
        search=search,
        vendor=vendor,
        link_type=link_type,
    )

    total = query.count()
    sort_column = SORTABLE_FIELDS.get(sort_by, MwTotalLink.id)
    order_clause = (
        desc(sort_column) if sort_dir.lower() == "desc" else asc(sort_column)
    )

    items = (
        query.order_by(order_clause, MwTotalLink.id.asc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )

    return {
        "items": [MwTotalLinkRead.model_validate(item) for item in items],
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": (total + page_size - 1) // page_size if total > 0 else 0,
    }


@router.get("/summary")
def get_mw_total_link_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    del current_user

    total_rows = db.query(func.count(MwTotalLink.id)).scalar() or 0
    unique_link_ids = (
        db.query(func.count(func.distinct(MwTotalLink.link_id)))
        .filter(MwTotalLink.link_id.isnot(None), MwTotalLink.link_id != "")
        .scalar()
        or 0
    )
    unique_sites = (
        db.query(func.count(func.distinct(MwTotalLink.sitea_name)))
        .filter(MwTotalLink.sitea_name.isnot(None), MwTotalLink.sitea_name != "")
        .scalar()
        or 0
    )
    unique_ips = (
        db.query(func.count(func.distinct(MwTotalLink.sitea_ip)))
        .filter(MwTotalLink.sitea_ip.isnot(None), MwTotalLink.sitea_ip != "")
        .scalar()
        or 0
    )

    vendor_rows = (
        db.query(MwTotalLink.vendor, func.count(MwTotalLink.id))
        .group_by(MwTotalLink.vendor)
        .all()
    )
    vendor_counts = {
        (vendor or "Unknown"): count for vendor, count in vendor_rows
    }

    type_rows = (
        db.query(MwTotalLink.link_type, func.count(MwTotalLink.id))
        .group_by(MwTotalLink.link_type)
        .all()
    )
    type_counts = {
        (ltype or "Unknown"): count for ltype, count in type_rows
    }

    return {
        "total_rows": total_rows,
        "unique_link_ids": unique_link_ids,
        "unique_sites": unique_sites,
        "unique_ips": unique_ips,
        "vendor_counts": vendor_counts,
        "type_counts": type_counts,
    }


@router.post("", response_model=MwTotalLinkRead, include_in_schema=False)
@router.post("/", response_model=MwTotalLinkRead)
def create_mw_total_link(
    payload: MwTotalLinkCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    data = {k: clean_str(v) for k, v in payload.model_dump().items()}
    if not data.get("link_id") and data.get("link_id_alt"):
        data["link_id"] = data["link_id_alt"]
    if not data.get("link_id_alt") and data.get("link_id"):
        data["link_id_alt"] = data["link_id"]
    data["protocol"] = derive_protocol_from_sitea(data.get("sitea_name"))

    item = MwTotalLink(**data)
    db.add(item)
    db.commit()
    db.refresh(item)

    create_audit_log(
        db,
        table_name="mw_total_links",
        record_id=item.id,
        action="create",
        current_user=current_user,
        new_values=model_to_audit_dict(item),
    )
    db.commit()

    return item


@router.put("/{item_id}", response_model=MwTotalLinkRead)
def update_mw_total_link(
    item_id: int,
    payload: MwTotalLinkUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    item = db.query(MwTotalLink).filter(MwTotalLink.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="MW total link record not found")

    old_values = model_to_audit_dict(item)
    for key, value in payload.model_dump().items():
        setattr(item, key, clean_str(value))
    item.protocol = derive_protocol_from_sitea(item.sitea_name)

    db.commit()
    db.refresh(item)

    create_audit_log(
        db,
        table_name="mw_total_links",
        record_id=item.id,
        action="update",
        current_user=current_user,
        old_values=old_values,
        new_values=model_to_audit_dict(item),
    )
    db.commit()

    return item


@router.delete("/delete-all")
def delete_all_mw_total_links(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    total = db.query(MwTotalLink).count()
    if total == 0:
        return {"message": "No MW total link records to delete", "deleted": 0}

    db.query(MwTotalLink).delete(synchronize_session=False)
    db.commit()

    create_audit_log(
        db,
        table_name="mw_total_links",
        record_id=0,
        action="delete_all",
        current_user=current_user,
        old_values={"deleted_count": total},
    )
    db.commit()

    return {
        "message": f"Deleted {total} MW total link record(s)",
        "deleted": total,
    }


@router.delete("", include_in_schema=False)
@router.delete("/")
def bulk_delete_mw_total_links(
    ids: List[int] = Query(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    if not ids:
        raise HTTPException(status_code=400, detail="No IDs provided")

    items = db.query(MwTotalLink).filter(MwTotalLink.id.in_(ids)).all()
    if not items:
        raise HTTPException(status_code=404, detail="No matching records found")

    deleted_ids = [item.id for item in items]

    for item in items:
        db.delete(item)
    db.commit()

    create_audit_log(
        db,
        table_name="mw_total_links",
        record_id=0,
        action="bulk_delete",
        current_user=current_user,
        old_values={"deleted_ids": deleted_ids, "count": len(deleted_ids)},
    )
    db.commit()

    return {
        "message": f"Deleted {len(deleted_ids)} record(s)",
        "deleted_ids": deleted_ids,
    }


@router.delete("/{item_id}")
def delete_mw_total_link(
    item_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    item = db.query(MwTotalLink).filter(MwTotalLink.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="MW total link record not found")

    old_values = model_to_audit_dict(item)
    db.delete(item)
    db.commit()

    create_audit_log(
        db,
        table_name="mw_total_links",
        record_id=item_id,
        action="delete",
        current_user=current_user,
        old_values=old_values,
    )
    db.commit()

    return {"message": "MW total link record deleted successfully"}


@router.get("/export/excel")
def export_mw_total_links_excel(
    search: Optional[str] = Query(None),
    vendor: Optional[str] = Query(None),
    link_type: Optional[str] = Query(None),
    sort_by: str = Query("id"),
    sort_dir: str = Query("asc"),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    del current_user

    query = build_filtered_query(
        db=db,
        search=search,
        vendor=vendor,
        link_type=link_type,
    )

    sort_column = SORTABLE_FIELDS.get(sort_by, MwTotalLink.id)
    order_clause = (
        desc(sort_column) if sort_dir.lower() == "desc" else asc(sort_column)
    )

    items = query.order_by(order_clause, MwTotalLink.id.asc()).all()
    df = build_export_dataframe(items)

    output = io.BytesIO()
    with pd.ExcelWriter(output, engine="openpyxl") as writer:
        df.to_excel(writer, index=False, sheet_name="Total Link")
    output.seek(0)

    return StreamingResponse(
        output,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={
            "Content-Disposition": "attachment; filename=mw_total_links.xlsx"
        },
    )


@router.get("/export/excel-selected")
def export_selected_mw_total_links_excel(
    ids: List[int] = Query(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    del current_user

    if not ids:
        raise HTTPException(status_code=400, detail="No IDs provided")

    items = (
        db.query(MwTotalLink)
        .filter(MwTotalLink.id.in_(ids))
        .order_by(MwTotalLink.id.asc())
        .all()
    )
    if not items:
        raise HTTPException(status_code=404, detail="No matching records found")

    df = build_export_dataframe(items)

    output = io.BytesIO()
    with pd.ExcelWriter(output, engine="openpyxl") as writer:
        df.to_excel(writer, index=False, sheet_name="Total Link")
    output.seek(0)

    return StreamingResponse(
        output,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={
            "Content-Disposition": "attachment; filename=mw_total_links_selected.xlsx"
        },
    )


@router.get("/template/excel")
def download_mw_total_link_template(
    current_user: User = Depends(require_admin),
):
    del current_user

    df = pd.DataFrame(columns=list(MW_TOTAL_LINK_COLUMN_MAP.keys()))

    output = io.BytesIO()
    with pd.ExcelWriter(output, engine="openpyxl") as writer:
        df.to_excel(writer, index=False, sheet_name="Total Link")
    output.seek(0)

    return StreamingResponse(
        output,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={
            "Content-Disposition": "attachment; filename=mw_total_links_template.xlsx"
        },
    )


def _find_total_link_sheet(wb: openpyxl.Workbook):
    for name in wb.sheetnames:
        if name.strip().lower() == "total link":
            return name, wb[name]
    first_name = wb.sheetnames[0]
    return first_name, wb[first_name]


@router.post("/import/excel")
async def import_mw_total_links_excel(
    file: UploadFile = File(...),
    mode: str = Query("replace", pattern="^(replace|append)$"),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    filename = (file.filename or "").lower()
    if not filename.endswith((".xlsx", ".xls")):
        raise HTTPException(status_code=400, detail="Only Excel files are allowed")

    content = await file.read()

    try:
        wb = openpyxl.load_workbook(io.BytesIO(content), read_only=True, data_only=True)
        sheet_name, ws = _find_total_link_sheet(wb)
        row_iter = ws.iter_rows(values_only=True)
        header_row = next(row_iter, None)
    except Exception as exc:
        raise HTTPException(
            status_code=400, detail=f"Failed to read Excel file: {str(exc)}"
        ) from exc

    if not header_row:
        wb.close()
        raise HTTPException(status_code=400, detail=f"Sheet '{sheet_name}' is empty")

    headers = [str(cell).strip() if cell is not None else "" for cell in header_row]
    header_index: dict[str, int] = {}
    for idx, header in enumerate(headers):
        if header and header not in header_index:
            header_index[header] = idx

    required_cols = ["SiteA Name", "LinkID"]
    missing_required = [col for col in required_cols if col not in header_index]
    if missing_required:
        wb.close()
        raise HTTPException(
            status_code=400,
            detail=f"Missing required columns in sheet '{sheet_name}': {missing_required}",
        )

    col_bindings = [
        (header_index[excel_col], db_col)
        for excel_col, db_col in MW_TOTAL_LINK_COLUMN_MAP.items()
        if excel_col in header_index
    ]

    records: list[dict] = []
    errors: list[str] = []

    for row_num, row in enumerate(row_iter, start=2):
        if not row or all(cell is None or str(cell).strip() == "" for cell in row):
            continue

        row_data = {}
        row_len = len(row)
        for idx, db_col in col_bindings:
            raw_val = row[idx] if idx < row_len else None
            row_data[db_col] = clean_str(raw_val)

        if not row_data.get("sitea_name") and not row_data.get("link_id"):
            errors.append(f"Row {row_num}: SiteA Name or LinkID is required")
            continue

        row_data["protocol"] = derive_protocol_from_sitea(row_data.get("sitea_name"))
        records.append(row_data)

    wb.close()

    if not records:
        raise HTTPException(
            status_code=400,
            detail=f"No valid data rows found in sheet '{sheet_name}'.",
        )

    replaced_count = 0
    try:
        if mode == "replace":
            replaced_count = db.query(MwTotalLink).delete(synchronize_session=False)

        chunk_size = 2000
        for start in range(0, len(records), chunk_size):
            db.bulk_insert_mappings(MwTotalLink, records[start : start + chunk_size])

        db.commit()
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=400,
            detail=f"Failed to import MW Total Link records: {str(exc)}",
        ) from exc

    create_audit_log(
        db,
        table_name="mw_total_links",
        record_id=0,
        action="import",
        current_user=current_user,
        new_values={
            "filename": file.filename,
            "sheet_name": sheet_name,
            "mode": mode,
            "replaced": replaced_count,
            "created": len(records),
            "errors": len(errors),
        },
    )
    db.commit()

    return {
        "message": "Import finished",
        "sheet_name": sheet_name,
        "mode": mode,
        "replaced": replaced_count,
        "created": len(records),
        "updated": 0,
        "errors": errors,
    }
