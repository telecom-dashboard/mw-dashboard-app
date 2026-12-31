from __future__ import annotations

import io
from datetime import datetime
from typing import Any

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from fastapi.responses import StreamingResponse
from openpyxl import Workbook, load_workbook
from sqlalchemy import asc, desc, func, or_
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.site_connectivity import SiteConnectivity
from app.models.user import User
from app.routers.auth import require_admin
from app.utils.audit import create_audit_log, model_to_audit_dict

router = APIRouter(prefix="/site-connectivity", tags=["Site Connectivity"])


ALLOWED_SORT_FIELDS = {
    "id": SiteConnectivity.id,
    "sitea_id": SiteConnectivity.sitea_id,
    "siteb_id": SiteConnectivity.siteb_id,
    "link_id": SiteConnectivity.link_id,
    "category_ne": SiteConnectivity.category_ne,
    "depth": SiteConnectivity.depth,
    "dependency": SiteConnectivity.dependency,
    "pop_site": SiteConnectivity.pop_site,
    "child_site_connectivity": SiteConnectivity.child_site_connectivity,
    "child_site_name": SiteConnectivity.child_site_name,
    "is_active": SiteConnectivity.is_active,
    "created_at": SiteConnectivity.created_at,
    "updated_at": SiteConnectivity.updated_at,
}

TEMPLATE_HEADERS = [
    "SiteA ID",
    "SiteB ID",
    "Link ID",
    "Category [NE]",
    "Depth",
    "Dependency",
    "POP Site",
    "Child Site connectivity",
    "Child Site Name",
]


def clean_str(value: Any) -> str | None:
    if value is None:
        return None
    text = str(value).strip()
    return text if text else None


def clean_int(value: Any) -> int | None:
    if value is None:
        return None
    text = str(value).strip()
    if not text:
        return None
    try:
        return int(float(text))
    except Exception:
        return None


def serialize_row(site_item: SiteConnectivity) -> dict[str, Any]:
    return {
        "id": site_item.id,
        "sitea_id": site_item.sitea_id,
        "siteb_id": site_item.siteb_id,
        "link_id": site_item.link_id,
        "category_ne": site_item.category_ne,
        "depth": site_item.depth,
        "dependency": site_item.dependency,
        "pop_site": site_item.pop_site,
        "child_site_connectivity": site_item.child_site_connectivity,
        "child_site_name": site_item.child_site_name,
        "is_active": site_item.is_active,
        "created_at": site_item.created_at.isoformat() if site_item.created_at else None,
        "updated_at": site_item.updated_at.isoformat() if site_item.updated_at else None,
    }


def build_base_query(
    db: Session,
    search: str = "",
    category: str = "",
):
    query = db.query(SiteConnectivity)

    if search:
        like = f"%{search.strip()}%"
        query = query.filter(
            or_(
                SiteConnectivity.sitea_id.ilike(like),
                SiteConnectivity.siteb_id.ilike(like),
                SiteConnectivity.link_id.ilike(like),
                SiteConnectivity.category_ne.ilike(like),
                SiteConnectivity.dependency.ilike(like),
                SiteConnectivity.pop_site.ilike(like),
                SiteConnectivity.child_site_connectivity.ilike(like),
                SiteConnectivity.child_site_name.ilike(like),
            )
        )

    if category and category.strip().lower() != "all":
        query = query.filter(SiteConnectivity.category_ne == category.strip())

    return query


@router.get("/category-options")
def get_site_connectivity_category_options(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    del current_user

    rows = (
        db.query(SiteConnectivity.category_ne)
        .filter(
            SiteConnectivity.category_ne.isnot(None),
            SiteConnectivity.category_ne != "",
        )
        .distinct()
        .order_by(asc(SiteConnectivity.category_ne))
        .all()
    )

    return {"items": [row[0] for row in rows if row[0]]}


@router.get("/summary")
def site_connectivity_summary(
    category: str = Query(default=""),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    del current_user

    base_query = db.query(SiteConnectivity)

    if category and category.strip().lower() != "all":
        base_query = base_query.filter(SiteConnectivity.category_ne == category.strip())

    total = base_query.with_entities(func.count(SiteConnectivity.id)).scalar() or 0
    active = (
        base_query.filter(SiteConnectivity.is_active.is_(True))
        .with_entities(func.count(SiteConnectivity.id))
        .scalar()
        or 0
    )
    inactive = (
        base_query.filter(SiteConnectivity.is_active.is_(False))
        .with_entities(func.count(SiteConnectivity.id))
        .scalar()
        or 0
    )
    with_link = (
        base_query.filter(
            SiteConnectivity.link_id.isnot(None),
            SiteConnectivity.link_id != "",
        )
        .with_entities(func.count(SiteConnectivity.id))
        .scalar()
        or 0
    )

    return {
        "total_records": total,
        "active_records": active,
        "inactive_records": inactive,
        "with_link_id": with_link,
    }


@router.get("", include_in_schema=False)
@router.get("/")
def list_site_connectivity(
    search: str = Query(default=""),
    category: str = Query(default=""),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=500),
    sort_by: str = Query(default="id"),
    sort_order: str = Query(default="desc"),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    del current_user

    query = build_base_query(db, search, category)
    total = query.with_entities(func.count(SiteConnectivity.id)).scalar() or 0

    sort_column = ALLOWED_SORT_FIELDS.get(sort_by, SiteConnectivity.id)
    ordering = desc(sort_column) if sort_order.lower() == "desc" else asc(sort_column)

    rows = (
        query.order_by(ordering)
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )

    items = [serialize_row(site_item) for site_item in rows]

    return {
        "items": items,
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": (total + page_size - 1) // page_size if page_size else 1,
    }


@router.post("", include_in_schema=False)
@router.post("/")
def create_site_connectivity(
    payload: dict[str, Any],
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    item = SiteConnectivity(
        sitea_id=clean_str(payload.get("sitea_id")),
        siteb_id=clean_str(payload.get("siteb_id")),
        link_id=clean_str(payload.get("link_id")),
        category_ne=clean_str(payload.get("category_ne")),
        depth=clean_int(payload.get("depth")),
        dependency=clean_str(payload.get("dependency")),
        pop_site=clean_str(payload.get("pop_site")),
        child_site_connectivity=clean_str(payload.get("child_site_connectivity")),
        child_site_name=clean_str(payload.get("child_site_name")),
        is_active=bool(payload.get("is_active", True)),
        created_at=datetime.utcnow(),
        updated_at=datetime.utcnow(),
    )
    db.add(item)
    db.flush()
    create_audit_log(
        db,
        table_name="site_connectivity",
        record_id=item.id,
        action="create",
        current_user=current_user,
        new_values=model_to_audit_dict(item),
    )
    db.commit()
    db.refresh(item)
    return {"message": "Site connectivity record created successfully", "id": item.id}


@router.put("/{item_id}")
def update_site_connectivity(
    item_id: int,
    payload: dict[str, Any],
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    item = db.query(SiteConnectivity).filter(SiteConnectivity.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Site connectivity record not found")

    old_values = model_to_audit_dict(item)
    item.sitea_id = clean_str(payload.get("sitea_id"))
    item.siteb_id = clean_str(payload.get("siteb_id"))
    item.link_id = clean_str(payload.get("link_id"))
    item.category_ne = clean_str(payload.get("category_ne"))
    item.depth = clean_int(payload.get("depth"))
    item.dependency = clean_str(payload.get("dependency"))
    item.pop_site = clean_str(payload.get("pop_site"))
    item.child_site_connectivity = clean_str(payload.get("child_site_connectivity"))
    item.child_site_name = clean_str(payload.get("child_site_name"))
    item.is_active = bool(payload.get("is_active", True))
    item.updated_at = datetime.utcnow()

    create_audit_log(
        db,
        table_name="site_connectivity",
        record_id=item.id,
        action="update",
        current_user=current_user,
        old_values=old_values,
        new_values=model_to_audit_dict(item),
    )
    db.commit()
    db.refresh(item)
    return {"message": "Site connectivity record updated successfully"}


@router.delete("/{item_id}")
def delete_site_connectivity(
    item_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    item = db.query(SiteConnectivity).filter(SiteConnectivity.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Site connectivity record not found")

    old_values = model_to_audit_dict(item)
    db.delete(item)
    create_audit_log(
        db,
        table_name="site_connectivity",
        record_id=item_id,
        action="delete",
        current_user=current_user,
        old_values=old_values,
    )
    db.commit()
    return {"message": "Site connectivity record deleted successfully"}


@router.post("/bulk-delete")
def bulk_delete_site_connectivity(
    payload: dict[str, Any],
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    ids = payload.get("ids") or []
    if not ids:
        raise HTTPException(status_code=400, detail="No IDs provided")

    items = (
        db.query(SiteConnectivity)
        .filter(SiteConnectivity.id.in_(ids))
        .all()
    )
    old_values = [model_to_audit_dict(item) for item in items]
    db.query(SiteConnectivity).filter(SiteConnectivity.id.in_(ids)).delete(synchronize_session=False)
    create_audit_log(
        db,
        table_name="site_connectivity",
        record_id=0,
        action="bulk_delete",
        current_user=current_user,
        old_values={"items": old_values},
        new_values={"deleted_ids": ids, "deleted_count": len(items)},
    )
    db.commit()
    return {"message": "Selected site connectivity records deleted successfully"}


@router.delete("", include_in_schema=False)
@router.delete("/")
def delete_all_site_connectivity(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    deleted_count = db.query(func.count(SiteConnectivity.id)).scalar() or 0
    db.query(SiteConnectivity).delete(synchronize_session=False)
    create_audit_log(
        db,
        table_name="site_connectivity",
        record_id=0,
        action="delete_all",
        current_user=current_user,
        new_values={"deleted_count": deleted_count},
    )
    db.commit()
    return {"message": "All site connectivity records deleted successfully"}


@router.post("/import")
async def import_site_connectivity_excel(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    from app.services.master_upload_service import (
        _find_sheet_name,
        _parse_section_fiber_from_link_level,
        _parse_site_connectivity_sheet,
    )

    filename = (file.filename or "").lower()
    if not (filename.endswith(".xlsx") or filename.endswith(".xls")):
        raise HTTPException(status_code=400, detail="Only Excel files (.xlsx, .xls) are allowed")

    content = await file.read()
    workbook = load_workbook(io.BytesIO(content), read_only=True, data_only=True)
    sheetnames = list(workbook.sheetnames)
    sc_sheet_name = (
        _find_sheet_name(sheetnames, ("Site connectivity", "Site Connectivity"))
        or sheetnames[0]
    )
    sheet = workbook[sc_sheet_name]

    first_row = next(sheet.iter_rows(values_only=True), None)
    if not first_row:
        workbook.close()
        raise HTTPException(status_code=400, detail="Excel file is empty")

    headers = [str(cell).strip() if cell is not None else "" for cell in first_row]
    header_lower = {h.lower() for h in headers if h}

    base_required = {"sitea id", "siteb id", "link id", "depth", "dependency"}
    has_unpivoted = {"child site connectivity", "child site name"}.issubset(header_lower)
    has_raw_wide = base_required.issubset(header_lower) and len(headers) >= 8

    if not has_unpivoted and not has_raw_wide:
        workbook.close()
        missing = [col for col in TEMPLATE_HEADERS if col.lower() not in header_lower]
        raise HTTPException(
            status_code=400,
            detail=f"Missing required Excel columns: {', '.join(missing)}",
        )

    sc_records = _parse_site_connectivity_sheet(sheet)

    section_fiber_count = 0
    ll_sheet_name = _find_sheet_name(sheetnames, ("Link Level", "Link level"))
    if ll_sheet_name and not has_unpivoted:
        existing_keys = {
            (
                (r["pop_site"] or "").upper(),
                (r["sitea_id"] or "").upper(),
                (r["siteb_id"] or "").upper(),
            )
            for r in sc_records
        }
        sf_records, _ = _parse_section_fiber_from_link_level(
            workbook[ll_sheet_name], existing_keys
        )
        section_fiber_count = len(sf_records)
        sc_records.extend(sf_records)

    workbook.close()

    if not sc_records:
        raise HTTPException(status_code=400, detail="No valid site connectivity rows found in Excel")

    db.query(SiteConnectivity).delete(synchronize_session=False)
    db.bulk_insert_mappings(SiteConnectivity, sc_records)
    db.commit()

    created = len(sc_records)
    create_audit_log(
        db,
        table_name="site_connectivity",
        record_id=0,
        action="import",
        current_user=current_user,
        new_values={
            "filename": file.filename,
            "sheet": sc_sheet_name,
            "auto_unpivoted": not has_unpivoted,
            "section_fiber_count": section_fiber_count,
            "created": created,
            "updated": 0,
        },
    )
    db.commit()

    return {
        "message": (
            f"Auto-unpivoted & imported {created:,} records"
            + (f" (including {section_fiber_count} Section Fiber hops)" if section_fiber_count else "")
            if not has_unpivoted
            else f"Excel import completed successfully ({created:,} records)"
        ),
        "created": created,
        "section_fiber_count": section_fiber_count,
        "updated": 0,
        "errors": [],
    }


@router.get("/export/template")
def export_site_connectivity_template(
    current_user: User = Depends(require_admin),
):
    del current_user

    workbook = Workbook()
    sheet = workbook.active
    sheet.title = "Site Connectivity Template"

    sheet.append(TEMPLATE_HEADERS)
    sheet.append(
        [
            "SITE001",
            "SITE002",
            "AWD0001-AWD0002",
            "Access",
            1,
            "Primary",
            "POP-YGN",
            "Connected",
            "Child Site A",
        ]
    )

    output = io.BytesIO()
    workbook.save(output)
    output.seek(0)

    return StreamingResponse(
        output,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=site_connectivity_template.xlsx"},
    )


@router.get("/export/excel")
def export_site_connectivity_excel(
    search: str = Query(default=""),
    category: str = Query(default=""),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    del current_user

    query = build_base_query(db, search, category)
    rows = query.order_by(desc(SiteConnectivity.id)).all()

    workbook = Workbook()
    sheet = workbook.active
    sheet.title = "Site Connectivity"

    headers = [
        "ID",
        "SiteA ID",
        "SiteB ID",
        "Link ID",
        "Category [NE]",
        "Depth",
        "Dependency",
        "POP Site",
        "Child Site connectivity",
        "Child Site Name",
        "Active",
    ]
    sheet.append(headers)

    for site_item in rows:
        row = serialize_row(site_item)
        sheet.append(
            [
                row["id"],
                row["sitea_id"],
                row["siteb_id"],
                row["link_id"],
                row["category_ne"],
                row["depth"],
                row["dependency"],
                row["pop_site"],
                row["child_site_connectivity"],
                row["child_site_name"],
                "Active" if row["is_active"] else "Inactive",
            ]
        )

    output = io.BytesIO()
    workbook.save(output)
    output.seek(0)

    return StreamingResponse(
        output,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=site_connectivity.xlsx"},
    )


@router.post("/export/selected-excel")
def export_selected_site_connectivity_excel(
    payload: dict[str, Any],
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    del current_user

    ids = payload.get("ids") or []
    if not ids:
        raise HTTPException(status_code=400, detail="No selected IDs provided")

    rows = (
        db.query(SiteConnectivity)
        .filter(SiteConnectivity.id.in_(ids))
        .order_by(desc(SiteConnectivity.id))
        .all()
    )

    workbook = Workbook()
    sheet = workbook.active
    sheet.title = "Selected Site Connectivity"

    headers = [
        "ID",
        "SiteA ID",
        "SiteB ID",
        "Link ID",
        "Category [NE]",
        "Depth",
        "Dependency",
        "POP Site",
        "Child Site connectivity",
        "Child Site Name",
        "Active",
    ]
    sheet.append(headers)

    for site_item in rows:
        row = serialize_row(site_item)
        sheet.append(
            [
                row["id"],
                row["sitea_id"],
                row["siteb_id"],
                row["link_id"],
                row["category_ne"],
                row["depth"],
                row["dependency"],
                row["pop_site"],
                row["child_site_connectivity"],
                row["child_site_name"],
                "Active" if row["is_active"] else "Inactive",
            ]
        )

    output = io.BytesIO()
    workbook.save(output)
    output.seek(0)

    return StreamingResponse(
        output,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={
            "Content-Disposition": "attachment; filename=selected_site_connectivity.xlsx"
        },
    )
