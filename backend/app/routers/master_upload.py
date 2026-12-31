from __future__ import annotations

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.user import User
from app.routers.auth import require_admin
from app.services.master_upload_service import (
    apply_master_upload,
    get_master_upload_status,
    preview_master_upload,
)

router = APIRouter(prefix="/master-upload", tags=["Master Network Upload"])


def _validate_excel(file: UploadFile | None, label: str) -> None:
    if file is None:
        return
    name = (file.filename or "").lower()
    if not (name.endswith(".xlsx") or name.endswith(".xls")):
        raise HTTPException(
            status_code=400,
            detail=f"{label} must be an Excel file (.xlsx or .xls).",
        )


@router.get("/status")
def master_upload_status(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    del current_user
    return get_master_upload_status(db)


@router.post("/preview")
async def master_upload_preview(
    mw_level_file: UploadFile | None = File(default=None),
    mw_total_link_file: UploadFile | None = File(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    del current_user
    if mw_level_file is None and mw_total_link_file is None:
        raise HTTPException(
            status_code=400,
            detail="Please select at least one Excel file (MW Level report or MW Total Link).",
        )

    _validate_excel(mw_level_file, "MW Level report")
    _validate_excel(mw_total_link_file, "MW Total Link")

    mw_level_bytes = await mw_level_file.read() if mw_level_file else None
    mw_total_bytes = await mw_total_link_file.read() if mw_total_link_file else None

    try:
        return preview_master_upload(
            db=db,
            mw_level_bytes=mw_level_bytes,
            mw_total_link_bytes=mw_total_bytes,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=400,
            detail=f"Failed to parse uploaded Excel file(s): {exc}",
        ) from exc


@router.post("/apply")
async def master_upload_apply(
    mw_level_file: UploadFile | None = File(default=None),
    mw_total_link_file: UploadFile | None = File(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    if mw_level_file is None and mw_total_link_file is None:
        raise HTTPException(
            status_code=400,
            detail="Please select at least one Excel file (MW Level report or MW Total Link).",
        )

    _validate_excel(mw_level_file, "MW Level report")
    _validate_excel(mw_total_link_file, "MW Total Link")

    mw_level_bytes = await mw_level_file.read() if mw_level_file else None
    mw_total_bytes = await mw_total_link_file.read() if mw_total_link_file else None

    try:
        return apply_master_upload(
            db=db,
            current_user=current_user,
            mw_level_bytes=mw_level_bytes,
            mw_level_filename=mw_level_file.filename if mw_level_file else None,
            mw_total_link_bytes=mw_total_bytes,
            mw_total_link_filename=mw_total_link_file.filename if mw_total_link_file else None,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to sync master network data: {exc}",
        ) from exc
