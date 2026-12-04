from dataclasses import dataclass

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models import Role, User


@dataclass(frozen=True)
class DemoAccount:
    name: str
    email: str
    role: Role


def build_demo_accounts(settings: Settings) -> list[DemoAccount]:
    """Build the demo account list from settings, skipping duplicate emails."""
    role_emails = (
        (Role.ADMIN, settings.seed_admin_email_list),
        (Role.DEVELOPER, settings.seed_developer_email_list),
        (Role.APPROVER, settings.seed_approver_email_list),
    )

    accounts: list[DemoAccount] = []
    seen: set[str] = set()
    for role, emails in role_emails:
        label = role.value.title()
        for index, email in enumerate(emails):
            if email in seen:
                continue
            seen.add(email)
            name = f"CloudOps {label}" if index == 0 else f"CloudOps {label} {index + 1}"
            accounts.append(DemoAccount(name=name, email=email, role=role))
    return accounts


def seed_users(db: Session, settings: Settings) -> tuple[int, int]:
    """Create missing demo accounts. Returns the (created, skipped) counts."""
    password_hash: str | None = None
    created = 0
    skipped = 0

    for account in build_demo_accounts(settings):
        existing = db.scalar(select(User).where(User.email == account.email))
        if existing is not None:
            skipped += 1
            continue
        if password_hash is None:
            password_hash = hash_password(settings.seed_password)
        db.add(
            User(
                name=account.name,
                email=account.email,
                role=account.role,
                password_hash=password_hash,
            )
        )
        created += 1

    db.commit()
    return created, skipped


def seed_demo_users() -> None:
    settings = get_settings()
    if settings.app_env.lower() != "local":
        print("Demo user seeding is only allowed in local environments.")
        return
    if not settings.seed_demo_users:
        print("Demo user seeding is disabled.")
        return

    with SessionLocal() as db:
        created, skipped = seed_users(db, settings)

    print(f"Demo users ready: {created} created, {skipped} already existed.")
    for account in build_demo_accounts(settings):
        print(f"  {account.role.value:<10} {account.email}")


if __name__ == "__main__":
    seed_demo_users()
