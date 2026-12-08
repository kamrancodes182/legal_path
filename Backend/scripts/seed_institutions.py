"""Load courts, police stations and legal offices from pk_legal_points_standardized.geojson.

Run from the Backend folder:  python scripts/seed_institutions.py
Safe to run again: rows already loaded (same OpenStreetMap id) are skipped.
"""

import json
import sys
from pathlib import Path

BACKEND = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND))

from app.database import SessionLocal  # noqa: E402
from app import models  # noqa: E402

TYPE_BY_CATEGORY = {"Police": "police", "Court": "court", "Legal Office": "lawyer"}


def main() -> None:
    data = json.loads((BACKEND / "pk_legal_points_standardized.geojson").read_text(encoding="utf-8"))
    db = SessionLocal()
    try:
        have = {oid for (oid,) in db.query(models.LegalInstitution.osm_id).all()}
        added = 0
        for f in data["features"]:
            p = f["properties"]
            osm_id = p.get("id") or f.get("id")
            name = p.get("name_en") or p.get("name_ur") or p.get("raw_original_name")
            if not osm_id or osm_id in have or not name:
                continue
            db.add(
                models.LegalInstitution(
                    osm_id=osm_id,
                    name=name,
                    amenity=p.get("subcategory"),
                    office=p.get("organization_type"),
                    type=TYPE_BY_CATEGORY.get(p.get("category"), "other"),
                    address=p.get("address") or p.get("area"),
                    jurisdiction=p.get("province"),
                    city=p.get("city"),
                    latitude=p.get("latitude"),
                    longitude=p.get("longitude"),
                )
            )
            have.add(osm_id)
            added += 1
        db.commit()
        print(f"Added {added} institutions.")
    finally:
        db.close()


if __name__ == "__main__":
    main()
