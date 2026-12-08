"""Export every table of the database to CSV files (and optionally the stored files).

Run from the Backend folder:
    python scripts/export_data.py            -> exports/<date>/<table>.csv
    python scripts/export_data.py --files    -> also writes photos, licence cards and documents
Password hashes are never exported. Binary columns are replaced by their size in bytes.
"""

import csv
import sys
from datetime import datetime
from pathlib import Path

BACKEND = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND))

from sqlalchemy import inspect, text  # noqa: E402

from app.database import engine  # noqa: E402

SKIP_COLUMNS = {"password_hash"}


def file_extension(blob: bytes) -> str:
    if blob[:4] == b"%PDF":
        return ".pdf"
    if blob[:4] == b"\x89PNG":
        return ".png"
    if blob[8:12] == b"WEBP":
        return ".webp"
    return ".jpg"


FILE_JOBS = [
    ("avatar", "SELECT user_id, avatar_data FROM users WHERE avatar_data IS NOT NULL"),
    ("lhc_card", "SELECT lawyer_id, lhc_license_data FROM lawyer_profiles WHERE lhc_license_data IS NOT NULL"),
    ("pbc_card", "SELECT lawyer_id, pbc_license_data FROM lawyer_profiles WHERE pbc_license_data IS NOT NULL"),
    ("generated_doc", "SELECT doc_id, pdf_data FROM documents WHERE pdf_data IS NOT NULL"),
    ("analysed_doc", "SELECT analysis_id, file_data FROM doc_analysis WHERE file_data IS NOT NULL"),
]


def main() -> None:
    out = BACKEND / "exports" / datetime.now().strftime("%Y-%m-%d_%H%M%S")
    out.mkdir(parents=True, exist_ok=True)
    insp = inspect(engine)
    with engine.connect() as conn:
        for table in sorted(insp.get_table_names()):
            cols = [c["name"] for c in insp.get_columns(table) if c["name"] not in SKIP_COLUMNS]
            rows = conn.execute(text(f"SELECT {', '.join(cols)} FROM {table}")).fetchall()
            with open(out / f"{table}.csv", "w", newline="", encoding="utf-8-sig") as f:
                w = csv.writer(f)
                w.writerow(cols)
                for r in rows:
                    w.writerow([f"<{len(v)} bytes>" if isinstance(v, (bytes, bytearray, memoryview)) else v for v in r])
            print(f"{table}: {len(rows)} rows")

        if "--files" in sys.argv:
            files = out / "files"
            files.mkdir(exist_ok=True)
            for label, sql in FILE_JOBS:
                for key, blob in conn.execute(text(sql)).fetchall():
                    data = bytes(blob)
                    (files / f"{label}_{key}{file_extension(data)}").write_bytes(data)
            print(f"files written to {files}")
    print(f"Export finished: {out}")


if __name__ == "__main__":
    main()
