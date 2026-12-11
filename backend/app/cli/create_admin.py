"""Trusted server-side CLI to provision or promote an administrator account."""
import argparse
import getpass
import sys

from backend.app.database import Base, SessionLocal, engine
from backend.app.models import User
from backend.app.services.auth import ensure_admin_account, normalize_email


def provision_admin(email: str, name: str, password: str) -> User:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        return ensure_admin_account(db, email=email, name=name, password=password)
    finally:
        db.close()


def main() -> int:
    parser = argparse.ArgumentParser(description="Provision a Raahi administrator account.")
    parser.add_argument("--email", required=True, help="Admin email address")
    parser.add_argument("--name", default="Raahi Admin", help="Admin display name")
    parser.add_argument("--password", help="Admin password (if omitted, prompts securely)")
    args = parser.parse_args()

    password = args.password or getpass.getpass("Admin password (min 8 chars, letter + number): ")
    if not args.password:
        confirm = getpass.getpass("Confirm admin password: ")
        if password != confirm:
            print("Error: Passwords do not match.", file=sys.stderr)
            return 1

    user = provision_admin(args.email, args.name, password)
    print(f"Provisioned admin account: id={user.id}, email={normalize_email(user.email or '')}, role={user.role}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

