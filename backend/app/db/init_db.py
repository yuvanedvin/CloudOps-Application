from sqlalchemy import select

from app.core.config import get_settings
from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models import Role, User


def seed_demo_users() -> None:
    """Create local demo accounts. Safe to run repeatedly."""
    settings = get_settings()
    if not settings.seed_demo_users:
        print("Demo user seeding is disabled.")
        return

    accounts = [
        ("CloudOps Admin", settings.seed_admin_email, Role.ADMIN),
        ("CloudOps Developer", settings.seed_developer_email, Role.DEVELOPER),
        ("CloudOps Approver", settings.seed_approver_email, Role.APPROVER),
    ]

    with SessionLocal() as db:
        for name, email, role in accounts:
            existing = db.scalar(select(User).where(User.email == email))
            if existing is not None:
                continue
            db.add(
                User(
                    name=name,
                    email=email,
                    role=role,
                    password_hash=hash_password(settings.seed_password),
                )
            )
        db.commit()

    print("Demo users are ready.")


if __name__ == "__main__":
    seed_demo_users()
