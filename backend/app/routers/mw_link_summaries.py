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
from app.models.mw_link_summary import MwLinkSummary
from app.models.user import User
from app.routers.auth import require_admin
from app.schemas.mw_link_summary import (
    MwLinkSummaryCreate,
    MwLinkSummaryRead,
    MwLinkSummaryUpdate,
)
from app.utils.audit import create_audit_log, model_to_audit_dict
from app.utils.mw_link_summary_column_map import (
    FLOAT_COLUMNS,
    MW_LINK_SUMMARY_COLUMN_MAP,
)

router = APIRouter(
    prefix="/mw-link-summaries",
    tags=["MW Link Summaries"],
)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


SORTABLE_FIELDS = {
    "id": MwLinkSummary.id,
    **{
        db_col: getattr(MwLinkSummary, db_col)
        for db_col in MW_LINK_SUMMARY_COLUMN_MAP.values()
    },
    "created_at": MwLinkSummary.created_at,
    "updated_at": MwLinkSummary.updated_at,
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
    if text == "" or text.lower() in {"nan", "none", "null", "#n/a", "#ref!", "#value!"}:
        return None
    return text


def clean_float(value) -> Optional[float]:
    if value is None:
        return None
    if isinstance(value, (int, float)):
        if pd.isna(value):
            return None
        return float(value)
    text = str(value).strip()
    if text == "" or text.lower() in {"nan", "none", "null", "#n/a", "#ref!", "#value!", "-"}:
        return None
    try:
        return float(text.replace(",", ""))
    except ValueError:
        return None


def normalize_cell(db_col: str, raw_value):
    if db_col in FLOAT_COLUMNS:
        return clean_float(raw_value)
    return clean_str(raw_value)


def build_export_dataframe(items: list[MwLinkSummary]) -> pd.DataFrame:
    export_rows = []
    for item in items:
        row = {}
        for excel_col, db_col in MW_LINK_SUMMARY_COLUMN_MAP.items():
            row[excel_col] = getattr(item, db_col, None)
        export_rows.append(row)

    return pd.DataFrame(export_rows, columns=list(MW_LINK_SUMMARY_COLUMN_MAP.keys()))


def build_filtered_query(
    db: Session,
    search: Optional[str] = None,
    status: Optional[str] = None,
    vendor: Optional[str] = None,
    media_type: Optional[str] = None,
):
    query = db.query(MwLinkSummary)

    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                MwLinkSummary.link_id.ilike(term),
                MwLinkSummary.revise.ilike(term),
                MwLinkSummary.site_name_s1.ilike(term),
                MwLinkSummary.site_name_s2.ilike(term),
                MwLinkSummary.vendor.ilike(term),
                MwLinkSummary.status.ilike(term),
                MwLinkSummary.state_province.ilike(term),
                MwLinkSummary.township.ilike(term),
                MwLinkSummary.zone.ilike(term),
                MwLinkSummary.ring_id_span_name.ilike(term),
                MwLinkSummary.media_type.ilike(term),
                MwLinkSummary.comment.ilike(term),
                MwLinkSummary.frequency_mhz.ilike(term),
            )
        )

    if status and status != "All":
        query = query.filter(MwLinkSummary.status == status)

    if vendor and vendor != "All":
        query = query.filter(MwLinkSummary.vendor == vendor)

    if media_type and media_type != "All":
        query = query.filter(MwLinkSummary.media_type == media_type)

    return query


@router.get("", include_in_schema=False)
@router.get("/")
def get_mw_link_summaries(
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=200),
    search: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    vendor: Optional[str] = Query(None),
    media_type: Optional[str] = Query(None),
    sort_by: str = Query("link_id"),
    sort_dir: str = Query("asc"),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    del current_user

    query = build_filtered_query(
        db=db,
        search=search,
        status=status,
        vendor=vendor,
        media_type=media_type,
    )

    total = query.count()
    sort_column = SORTABLE_FIELDS.get(sort_by, MwLinkSummary.link_id)
    order_clause = (
        desc(sort_column) if sort_dir.lower() == "desc" else asc(sort_column)
    )

    items = (
        query.order_by(order_clause, MwLinkSummary.id.asc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )

    return {
        "items": [MwLinkSummaryRead.model_validate(item) for item in items],
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": (total + page_size - 1) // page_size if total > 0 else 0,
    }


@router.get("/summary")
def get_mw_link_summary_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    del current_user

    total_links = db.query(func.count(MwLinkSummary.id)).scalar() or 0

    status_rows = (
        db.query(MwLinkSummary.status, func.count(MwLinkSummary.id))
        .group_by(MwLinkSummary.status)
        .all()
    )
    status_counts = {
        (status or "Unknown"): count for status, count in status_rows
    }

    vendor_rows = (
        db.query(MwLinkSummary.vendor, func.count(MwLinkSummary.id))
        .group_by(MwLinkSummary.vendor)
        .all()
    )
    vendor_counts = {
        (vendor or "Unknown"): count for vendor, count in vendor_rows
    }

    media_rows = (
        db.query(MwLinkSummary.media_type, func.count(MwLinkSummary.id))
        .group_by(MwLinkSummary.media_type)
        .all()
    )
    media_counts = {
        (mtype or "Unknown"): count for mtype, count in media_rows
    }

    active_traffic_links = sum(
        count
        for st, count in status_counts.items()
        if "with traffic" in st.lower() and "dismantle" not in st.lower()
    )
    protection_links = sum(
        count
        for st, count in status_counts.items()
        if "protection" in st.lower()
    )
    dismantled_links = sum(
        count
        for st, count in status_counts.items()
        if "dismantle" in st.lower()
    )

    return {
        "total_links": total_links,
        "active_traffic_links": active_traffic_links,
        "protection_links": protection_links,
        "dismantled_links": dismantled_links,
        "status_counts": status_counts,
        "vendor_counts": vendor_counts,
        "media_counts": media_counts,
    }


@router.post("", response_model=MwLinkSummaryRead, include_in_schema=False)
@router.post("/", response_model=MwLinkSummaryRead)
def create_mw_link_summary(
    payload: MwLinkSummaryCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    data = {
        k: normalize_cell(k, v)
        for k, v in payload.model_dump().items()
    }
    item = MwLinkSummary(**data)
    db.add(item)
    db.commit()
    db.refresh(item)

    create_audit_log(
        db,
        table_name="mw_link_summaries",
        record_id=item.id,
        action="create",
        current_user=current_user,
        new_values=model_to_audit_dict(item),
    )
    db.commit()

    return item


@router.put("/{item_id}", response_model=MwLinkSummaryRead)
def update_mw_link_summary(
    item_id: int,
    payload: MwLinkSummaryUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    item = db.query(MwLinkSummary).filter(MwLinkSummary.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Link summary record not found")

    old_values = model_to_audit_dict(item)
    for key, value in payload.model_dump().items():
        setattr(item, key, normalize_cell(key, value))

    db.commit()
    db.refresh(item)

    create_audit_log(
        db,
        table_name="mw_link_summaries",
        record_id=item.id,
        action="update",
        current_user=current_user,
        old_values=old_values,
        new_values=model_to_audit_dict(item),
    )
    db.commit()

    return item


@router.delete("/delete-all")
def delete_all_mw_link_summaries(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    total = db.query(MwLinkSummary).count()
    if total == 0:
        return {"message": "No link summary records to delete", "deleted": 0}

    db.query(MwLinkSummary).delete(synchronize_session=False)
    db.commit()

    create_audit_log(
        db,
        table_name="mw_link_summaries",
        record_id=0,
        action="delete_all",
        current_user=current_user,
        old_values={"deleted_count": total},
    )
    db.commit()

    return {
        "message": f"Deleted {total} link summary record(s)",
        "deleted": total,
    }


@router.delete("", include_in_schema=False)
@router.delete("/")
def bulk_delete_mw_link_summaries(
    ids: List[int] = Query(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    if not ids:
        raise HTTPException(status_code=400, detail="No IDs provided")

    items = db.query(MwLinkSummary).filter(MwLinkSummary.id.in_(ids)).all()
    if not items:
        raise HTTPException(status_code=404, detail="No matching records found")

    deleted_ids = [item.id for item in items]
    for item in items:
        db.delete(item)
    db.commit()

    create_audit_log(
        db,
        table_name="mw_link_summaries",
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
def delete_mw_link_summary(
    item_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    item = db.query(MwLinkSummary).filter(MwLinkSummary.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Link summary record not found")

    old_values = model_to_audit_dict(item)
    db.delete(item)
    db.commit()

    create_audit_log(
        db,
        table_name="mw_link_summaries",
        record_id=item_id,
        action="delete",
        current_user=current_user,
        old_values=old_values,
    )
    db.commit()

    return {"message": "Link summary record deleted successfully"}


@router.get("/export/excel")
def export_mw_link_summaries_excel(
    search: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    vendor: Optional[str] = Query(None),
    media_type: Optional[str] = Query(None),
    sort_by: str = Query("link_id"),
    sort_dir: str = Query("asc"),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    del current_user

    query = build_filtered_query(
        db=db,
        search=search,
        status=status,
        vendor=vendor,
        media_type=media_type,
    )

    sort_column = SORTABLE_FIELDS.get(sort_by, MwLinkSummary.link_id)
    order_clause = (
        desc(sort_column) if sort_dir.lower() == "desc" else asc(sort_column)
    )

    items = query.order_by(order_clause, MwLinkSummary.id.asc()).all()
    df = build_export_dataframe(items)

    output = io.BytesIO()
    with pd.ExcelWriter(output, engine="openpyxl") as writer:
        df.to_excel(writer, index=False, sheet_name="Link summary")
    output.seek(0)

    return StreamingResponse(
        output,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={
            "Content-Disposition": "attachment; filename=mw_link_summary.xlsx"
        },
    )


@router.get("/export/excel-selected")
def export_selected_mw_link_summaries_excel(
    ids: List[int] = Query(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    del current_user

    if not ids:
        raise HTTPException(status_code=400, detail="No IDs provided")

    items = (
        db.query(MwLinkSummary)
        .filter(MwLinkSummary.id.in_(ids))
        .order_by(MwLinkSummary.id.asc())
        .all()
    )
    if not items:
        raise HTTPException(status_code=404, detail="No matching records found")

    df = build_export_dataframe(items)

    output = io.BytesIO()
    with pd.ExcelWriter(output, engine="openpyxl") as writer:
        df.to_excel(writer, index=False, sheet_name="Link summary")
    output.seek(0)

    return StreamingResponse(
        output,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={
            "Content-Disposition": "attachment; filename=mw_link_summary_selected.xlsx"
        },
    )


@router.get("/template/excel")
def download_mw_link_summary_template(
    current_user: User = Depends(require_admin),
):
    del current_user

    df = pd.DataFrame(columns=list(MW_LINK_SUMMARY_COLUMN_MAP.keys()))

    output = io.BytesIO()
    with pd.ExcelWriter(output, engine="openpyxl") as writer:
        df.to_excel(writer, index=False, sheet_name="Link summary")
    output.seek(0)

    return StreamingResponse(
        output,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={
            "Content-Disposition": "attachment; filename=mw_link_summary_template.xlsx"
        },
    )


def _find_link_summary_sheet(wb: openpyxl.Workbook):
    for name in wb.sheetnames:
        if name.strip().lower() == "link summary":
            return name, wb[name]
    first_name = wb.sheetnames[0]
    return first_name, wb[first_name]


@router.post("/import/excel")
async def import_mw_link_summaries_excel(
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
        sheet_name, ws = _find_link_summary_sheet(wb)
        row_iter = ws.iter_rows(values_only=True)
        header_row = next(row_iter, None)
    except Exception as exc:
        raise HTTPException(
            status_code=400, detail=f"Failed to read Excel file: {str(exc)}"
        ) from exc

    if not header_row:
        wb.close()
        raise HTTPException(status_code=400, detail=f"Sheet '{sheet_name}' is empty")

    # Keep only the first occurrence of each header (ignores duplicate trailing cols 61/62)
    headers = [str(cell).strip() if cell is not None else "" for cell in header_row[:60]]
    header_index: dict[str, int] = {}
    for idx, header in enumerate(headers):
        if header and header not in header_index:
            header_index[header] = idx

    required_cols = ["Site name S1", "LinkID"]
    missing_required = [col for col in required_cols if col not in header_index]
    if missing_required:
        wb.close()
        raise HTTPException(
            status_code=400,
            detail=f"Missing required columns in sheet '{sheet_name}': {missing_required}",
        )

    col_bindings = [
        (header_index[excel_col], db_col)
        for excel_col, db_col in MW_LINK_SUMMARY_COLUMN_MAP.items()
        if excel_col in header_index
    ]

    records: list[dict] = []
    errors: list[str] = []

    for row_num, row in enumerate(row_iter, start=2):
        if not row or all(cell is None or str(cell).strip() == "" for cell in row[:60]):
            continue

        row_data = {}
        row_len = len(row)
        for idx, db_col in col_bindings:
            raw_val = row[idx] if idx < row_len else None
            row_data[db_col] = normalize_cell(db_col, raw_val)

        if not row_data.get("link_id") and not row_data.get("site_name_s1"):
            continue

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
            replaced_count = db.query(MwLinkSummary).delete(synchronize_session=False)

        chunk_size = 1500
        for start in range(0, len(records), chunk_size):
            db.bulk_insert_mappings(MwLinkSummary, records[start : start + chunk_size])

        db.commit()
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=400,
            detail=f"Failed to import Link Summary records: {str(exc)}",
        ) from exc

    create_audit_log(
        db,
        table_name="mw_link_summaries",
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
