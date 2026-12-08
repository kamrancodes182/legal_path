# app/routers/admin.py
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi import Response
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app import models
from app.deps import get_db
from app.routers.auth import get_current_user
from app.services import license_check

router = APIRouter(prefix="/admin", tags=["admin"])


def require_admin(user: models.User = Depends(get_current_user)) -> models.User:
    if user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Administrators only")
    return user


class Decision(BaseModel):
    note: Optional[str] = None


def _row(p: models.LawyerProfile) -> dict:
    return {
        "lawyer_id": p.lawyer_id,
        "name": p.user.name,
        "email": p.user.email,
        "phone_num": p.user.phone_num,
        "city": p.city,
        "specialization": p.specialization,
        "years_of_experience": p.years_of_experience,
        "law_school": p.law_school,
        "degree_type": p.degree_type,
        "lhc_license_number": p.lhc_license_number,
        "pbc_license_number": p.pbc_license_number,
        "has_lhc_file": bool(p.lhc_license_file),
        "has_pbc_file": bool(p.pbc_license_file),
        "checks": license_check.load(p.license_check),
        "status": p.verification_status,
        "note": p.verification_note,
        "registered_at": p.user.created_at.isoformat() if p.user.created_at else None,
        "verified_at": p.verified_at.isoformat() if p.verified_at else None,
    }


@router.get("/lawyers")
def list_lawyers(
    status_filter: Optional[str] = None,
    db: Session = Depends(get_db),
    _: models.User = Depends(require_admin),
) -> List[dict]:
    q = db.query(models.LawyerProfile)
    if status_filter in ("pending", "approved", "rejected"):
        q = q.filter(models.LawyerProfile.verification_status == status_filter)
    rows = q.all()
    rows.sort(key=lambda p: (p.verification_status != "pending", -(p.lawyer_id or 0)))
    return [_row(p) for p in rows]


def _profile(db: Session, lawyer_id: int) -> models.LawyerProfile:
    p = db.get(models.LawyerProfile, lawyer_id)
    if p is None:
        raise HTTPException(status_code=404, detail="Lawyer not found")
    return p


@router.get("/lawyers/{lawyer_id}/documents/{which}")
def get_document(
    lawyer_id: int,
    which: str,
    db: Session = Depends(get_db),
    _: models.User = Depends(require_admin),
):
    if which not in ("lhc", "pbc"):
        raise HTTPException(status_code=404, detail="Unknown document")
    p = _profile(db, lawyer_id)
    data = p.lhc_license_data if which == "lhc" else p.pbc_license_data
    if not data:
        raise HTTPException(status_code=404, detail="Document not found")
    ext = license_check.detect_kind(data) or ".jpg"
    return Response(content=data, media_type=license_check.media_type(f"x{ext}"))


def _decide(db: Session, admin: models.User, lawyer_id: int, new_status: str, note: Optional[str]) -> dict:
    p = _profile(db, lawyer_id)
    p.verification_status = new_status
    p.verification_note = (note or "").strip() or None
    p.verified_at = datetime.now(timezone.utc)
    p.verified_by = admin.user_id
    db.commit()
    db.refresh(p)
    return _row(p)


@router.post("/lawyers/{lawyer_id}/approve")
def approve(
    lawyer_id: int,
    body: Decision,
    db: Session = Depends(get_db),
    admin: models.User = Depends(require_admin),
):
    p = _profile(db, lawyer_id)
    if not (p.lhc_license_number and p.pbc_license_number and p.lhc_license_data and p.pbc_license_data):
        raise HTTPException(
            status_code=400,
            detail="This lawyer has no complete licence submission, so it cannot be approved.",
        )
    return _decide(db, admin, lawyer_id, "approved", body.note)


@router.post("/lawyers/{lawyer_id}/reject")
def reject(
    lawyer_id: int,
    body: Decision,
    db: Session = Depends(get_db),
    admin: models.User = Depends(require_admin),
):
    if not (body.note or "").strip():
        raise HTTPException(status_code=400, detail="Please give a reason so the lawyer knows what to fix.")
    return _decide(db, admin, lawyer_id, "rejected", body.note)
