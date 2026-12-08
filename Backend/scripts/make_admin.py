"""Create an administrator (or promote an existing account) who can approve lawyers.

Run from the Backend folder:
    python scripts/make_admin.py admin@example.com "Admin Name"
You are asked for a password if the account does not exist yet.
"""

import getpass
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.database import SessionLocal  # noqa: E402
from app import models  # noqa: E402
from app.routers.auth import hash_password, validate_password  # noqa: E402


def main() -> None:
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(1)
    email = sys.argv[1].strip().lower()
    name = sys.argv[2] if len(sys.argv) > 2 else "Administrator"
    db = SessionLocal()
    try:
        user = db.query(models.User).filter(models.User.email == email).first()
        if user:
            user.role = "admin"
            db.commit()
            print(f"{email} is now an administrator.")
            return
        password = getpass.getpass("Password for the new administrator: ")
        if not validate_password(password):
            print("Password must be at least 6 characters with letters and numbers.")
            sys.exit(1)
        db.add(models.User(email=email, name=name, password_hash=hash_password(password), role="admin"))
        db.commit()
        print(f"Administrator {email} created.")
    finally:
        db.close()


if __name__ == "__main__":
    main()
