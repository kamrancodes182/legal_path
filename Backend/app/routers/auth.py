# app/routers/auth.py
import os
import uuid
from datetime import datetime, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from jose import JWTError, jwt
from sqlalchemy.orm import Session
from passlib.context import CryptContext

from app import models, schemas
from app.deps import get_db
from app.services import license_check

router = APIRouter(
    prefix="/auth",
    tags=["auth"],
)

pwd_context = CryptContext(schemes=["pbkdf2_sha256"], deprecated="auto")


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)


def validate_password(pw: str) -> bool:
    if len(pw) < 6:
        return False
    has_alpha = any(c.isalpha() for c in pw)
    has_digit = any(c.isdigit() for c in pw)
    return has_alpha and has_digit


SECRET_KEY = os.getenv("JWT_SECRET_KEY", "abcdefghijklmnopqrstuvwxyz0123456789")
ALGORITHM = os.getenv("JWT_ALGORITHM", "HS256")
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("JWT_ACCESS_TOKEN_EXPIRE_MINUTES", "60"))

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    to_encode = data.copy()
    expire = datetime.utcnow() + (expires_delta or timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES))
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def lawyer_block_reason(user: models.User) -> Optional[str]:
    """Why a lawyer may not use the portal yet (None when they may)."""
    if user.role != "lawyer":
        return None
    profile = user.lawyer_profile
    if profile is None or profile.verification_status == "approved":
        return None
    if profile.verification_status == "rejected":
        note = f" Reason: {profile.verification_note}" if profile.verification_note else ""
        return "Your registration was not approved, so you cannot log in." + note
    return (
        "Your licences are still being verified. You will be able to log in as soon as an "
        "administrator approves your registration."
    )


def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> models.User:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: Optional[str] = payload.get("sub")
        if user_id is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception

    user = db.get(models.User, int(user_id))
    if user is None:
        raise credentials_exception
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account is deactivated")
    reason = lawyer_block_reason(user)
    if reason:
        raise HTTPException(status_code=403, detail=reason)
    return user


@router.post("/register", response_model=schemas.UserOut)
def register(user_in: schemas.UserCreate, db: Session = Depends(get_db)):
    existing = db.query(models.User).filter(models.User.email == user_in.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    if user_in.role not in ("client", "lawyer"):
        raise HTTPException(status_code=400, detail="role must be 'client' or 'lawyer'")

    if not validate_password(user_in.password):
        raise HTTPException(
            status_code=400,
            detail="Password must be at least 6 characters and contain both letters and numbers",
        )

    user = models.User(
        email=user_in.email,
        name=user_in.name,
        password_hash=hash_password(user_in.password),
        phone_num=user_in.phone_num,
        role=user_in.role,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@router.post("/check-license-card")
async def check_license_card(
    which: str = Form(...),
    number: str = Form(""),
    file: UploadFile = File(...),
):
    """Screen one licence document as soon as it is chosen, so a wrong card is rejected before submitting."""
    from starlette.concurrency import run_in_threadpool
    from app.services import image_check

    if which not in ("lhc", "pbc"):
        raise HTTPException(status_code=400, detail="Unknown document type")
    label = "Lahore High Court licence" if which == "lhc" else "Punjab Bar Council licence"
    data = await file.read(license_check.MAX_LICENSE_BYTES + 1)
    if len(data) > license_check.MAX_LICENSE_BYTES:
        return {"ok": False, "problems": [f"The {label} file is larger than 5 MB"]}
    kind = license_check.detect_kind(data)
    if kind is None or len(data) < license_check.MIN_LICENSE_BYTES:
        return {"ok": False, "problems": [f"The {label} must be a real PDF, JPG or PNG file"]}
    res = await run_in_threadpool(image_check.analyse, data, kind, label, number)
    return {"ok": not res.problems, "problems": res.problems, "warnings": res.warnings}


@router.post("/register-lawyer", status_code=status.HTTP_201_CREATED)
async def register_lawyer(
    name: str = Form(...),
    email: str = Form(...),
    password: str = Form(...),
    specialization: str = Form(...),
    jurisdiction: str = Form(...),
    lhc_license_number: str = Form(...),
    pbc_license_number: str = Form(...),
    lhc_license_file: UploadFile = File(...),
    pbc_license_file: UploadFile = File(...),
    phone_num: Optional[str] = Form(None),
    bio_data: Optional[str] = Form(None),
    years_of_experience: Optional[int] = Form(None),
    office_address: Optional[str] = Form(None),
    consultation_fee: Optional[float] = Form(None),
    city: Optional[str] = Form(None),
    law_school: Optional[str] = Form(None),
    grad_year: Optional[int] = Form(None),
    degree_type: Optional[str] = Form(None),
    languages: Optional[str] = Form(None),
    db: Session = Depends(get_db),
):
    """Register a lawyer. Both licences must pass the automatic checks; the account then waits
    (status 'pending') until an administrator confirms them against the official registers."""
    email = email.strip().lower()
    if db.query(models.User).filter(models.User.email == email).first():
        raise HTTPException(status_code=400, detail="Email already registered")
    if not validate_password(password):
        raise HTTPException(status_code=400, detail="Password must contain letters and numbers")

    lhc_data = await lhc_license_file.read(license_check.MAX_LICENSE_BYTES + 1)
    pbc_data = await pbc_license_file.read(license_check.MAX_LICENSE_BYTES + 1)

    checks = license_check.run_checks(
        db,
        jurisdiction=jurisdiction,
        lhc_number=lhc_license_number,
        pbc_number=pbc_license_number,
        lhc_data=lhc_data,
        pbc_data=pbc_data,
    )
    problems = license_check.failed_messages(checks)
    if problems:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Licence check failed: " + "; ".join(problems) + ".",
        )

    user = models.User(
        email=email,
        name=name.strip(),
        phone_num=phone_num,
        city=city,
        role="lawyer",
        password_hash=hash_password(password),
    )
    db.add(user)
    db.flush()
    db.add(
        models.LawyerProfile(
            lawyer_id=user.user_id,
            specialization=specialization,
            bio_data=bio_data,
            years_of_experience=years_of_experience,
            office_address=office_address,
            consultation_fee=consultation_fee,
            city=city,
            languages=languages,
            law_school=law_school,
            grad_year=grad_year,
            degree_type=degree_type,
            bar_council_number=pbc_license_number.strip(),
            lhc_license_number=lhc_license_number.strip(),
            pbc_license_number=pbc_license_number.strip(),
            lhc_license_file=(lhc_license_file.filename or "lhc-licence")[:120],
            pbc_license_file=(pbc_license_file.filename or "pbc-licence")[:120],
            lhc_license_data=lhc_data,
            pbc_license_data=pbc_data,
            license_check=license_check.dump(checks),
            verification_status="pending",
        )
    )
    db.commit()

    return {
        "message": "Your licences passed the automatic checks and were sent for verification.",
        "status": "pending",
    }


@router.post("/login", response_model=schemas.Token)
def login(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db),
):
    user = db.query(models.User).filter(models.User.email == form_data.username).first()
    if not user or not verify_password(form_data.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account is deactivated")
    reason = lawyer_block_reason(user)
    if reason:
        raise HTTPException(status_code=403, detail=reason)

    access_token = create_access_token(data={"sub": str(user.user_id)})
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": user,
    }


@router.get("/me", response_model=schemas.UserOut)
def read_me(current_user: models.User = Depends(get_current_user)):
    return current_user
