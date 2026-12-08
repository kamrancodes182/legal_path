"""Lightweight ALTERs for existing DBs (PostgreSQL)."""

from __future__ import annotations

import logging

from sqlalchemy import inspect, text

logger = logging.getLogger(__name__)


def ensure_doc_analysis_columns(engine) -> None:
    if engine.dialect.name != "postgresql":
        return
    with engine.begin() as conn:
        insp = inspect(conn)
        cols = {c["name"] for c in insp.get_columns("doc_analysis")}
        if "file_hash" not in cols:
            logger.info("Adding column doc_analysis.file_hash")
            conn.execute(text("ALTER TABLE doc_analysis ADD COLUMN file_hash VARCHAR(64)"))
        if "progress_stage" not in cols:
            logger.info("Adding column doc_analysis.progress_stage")
            conn.execute(text("ALTER TABLE doc_analysis ADD COLUMN progress_stage TEXT"))
        if "analysis_json" not in cols:
            logger.info("Adding column doc_analysis.analysis_json")
            conn.execute(text("ALTER TABLE doc_analysis ADD COLUMN analysis_json TEXT"))

        insp = inspect(conn)
        cols = {c["name"] for c in insp.get_columns("doc_analysis")}
        if "output_language" not in cols:
            logger.info("Adding column doc_analysis.output_language")
            conn.execute(
                text(
                    "ALTER TABLE doc_analysis ADD COLUMN output_language TEXT NOT NULL DEFAULT 'en'"
                )
            )

        insp = inspect(conn)
        idx_names = {ix["name"] for ix in insp.get_indexes("doc_analysis")}
        if "ix_doc_analysis_user_file_hash" not in idx_names:
            logger.info("Creating index ix_doc_analysis_user_file_hash")
            conn.execute(
                text(
                    "CREATE INDEX IF NOT EXISTS ix_doc_analysis_user_file_hash "
                    "ON doc_analysis (user_id, file_hash)"
                )
            )
        if "ix_doc_analysis_user_hash_lang" not in idx_names:
            logger.info("Creating index ix_doc_analysis_user_hash_lang")
            conn.execute(
                text(
                    "CREATE INDEX IF NOT EXISTS ix_doc_analysis_user_hash_lang "
                    "ON doc_analysis (user_id, file_hash, output_language)"
                )
            )


LICENSE_COLUMNS = {
    "lhc_license_number": "TEXT",
    "pbc_license_number": "TEXT",
    "lhc_license_file": "TEXT",
    "pbc_license_file": "TEXT",
    "license_check": "TEXT",
    "verification_note": "TEXT",
    "verified_at": "TIMESTAMP",
    "verified_by": "INTEGER",
}


def ensure_lawyer_license_columns(engine) -> None:
    """Add the licence columns to an existing lawyer_profiles table.

    Lawyers who registered before licence checks existed are kept working (marked approved
    with a note); every new registration has to pass the licence check and be approved.
    """
    with engine.begin() as conn:
        insp = inspect(conn)
        if "lawyer_profiles" not in insp.get_table_names():
            return
        cols = {c["name"] for c in insp.get_columns("lawyer_profiles")}
        added = False
        for name, ctype in LICENSE_COLUMNS.items():
            if name not in cols:
                logger.info("Adding column lawyer_profiles.%s", name)
                conn.execute(text(f"ALTER TABLE lawyer_profiles ADD COLUMN {name} {ctype}"))
                added = True
        if added:
            conn.execute(
                text(
                    "UPDATE lawyer_profiles SET verification_status = 'approved', "
                    "verification_note = 'Account created before licence verification was introduced' "
                    "WHERE lhc_license_number IS NULL"
                )
            )


FILE_COLUMNS = {
    "users": {"avatar_data": "BLOB", "avatar_mime": "TEXT"},
    "lawyer_profiles": {"lhc_license_data": "BLOB", "pbc_license_data": "BLOB"},
    "doc_analysis": {"file_data": "BLOB", "content_type": "TEXT"},
    "messages": {"audio_data": "BLOB", "audio_mime": "TEXT", "audio_seconds": "INTEGER"},
}


def ensure_file_storage_columns(engine) -> None:
    """Add the columns that keep uploaded files (photos, licence cards, documents) in the database."""
    binary = "BYTEA" if engine.dialect.name == "postgresql" else "BLOB"
    with engine.begin() as conn:
        insp = inspect(conn)
        tables = set(insp.get_table_names())
        for table, columns in FILE_COLUMNS.items():
            if table not in tables:
                continue
            have = {c["name"] for c in insp.get_columns(table)}
            for name, ctype in columns.items():
                if name not in have:
                    logger.info("Adding column %s.%s", table, name)
                    conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {name} {binary if ctype == 'BLOB' else ctype}"))


def import_disk_files_into_db(SessionLocal) -> None:
    """One-time move: files saved on disk by older versions are copied into the database."""
    from pathlib import Path

    from app import models
    from app.services import license_check

    uploads = Path(__file__).resolve().parent.parent / "uploads" / "avatars"
    db = SessionLocal()
    try:
        moved = 0
        for p in db.query(models.LawyerProfile).all():
            for which in ("lhc", "pbc"):
                name = getattr(p, f"{which}_license_file")
                if name and getattr(p, f"{which}_license_data") is None:
                    path = license_check.private_path(name)
                    if path.exists():
                        setattr(p, f"{which}_license_data", path.read_bytes())
                        moved += 1
        for u in db.query(models.User).filter(models.User.profile_image_url.like("/uploads/avatars/%")).all():
            path = uploads / Path(u.profile_image_url).name
            if path.exists():
                data = path.read_bytes()
                u.avatar_data = data
                u.avatar_mime = {"png": "image/png", "webp": "image/webp"}.get(path.suffix.lstrip(".").lower(), "image/jpeg")
                u.profile_image_url = f"/users/{u.user_id}/avatar?v={int(path.stat().st_mtime)}"
                moved += 1
        db.commit()
        if moved:
            logger.info("Moved %s file(s) from disk into the database", moved)
    except Exception:
        db.rollback()
        logger.exception("Could not move disk files into the database")
    finally:
        db.close()
