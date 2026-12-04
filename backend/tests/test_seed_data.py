from collections import Counter

from app.core.config import Settings
from app.core.security import verify_password
from app.db.init_db import build_demo_accounts, seed_users
from app.models import Role, User
from sqlalchemy import func, select
from sqlalchemy.orm import Session


def test_demo_accounts_match_requested_role_counts() -> None:
    accounts = build_demo_accounts(Settings())

    counts = Counter(account.role for account in accounts)
    assert counts == {Role.ADMIN: 2, Role.DEVELOPER: 3, Role.APPROVER: 5}


def test_demo_account_emails_are_parsed_and_deduplicated() -> None:
    settings = Settings(
        seed_admin_emails=" admin@example.dev , ADMIN@example.dev ",
        seed_developer_emails="dev@example.dev",
        seed_approver_emails=" ",
    )

    accounts = build_demo_accounts(settings)

    assert [account.email for account in accounts] == [
        "admin@example.dev",
        "dev@example.dev",
    ]


def test_seed_users_creates_requested_accounts(db_session: Session) -> None:
    settings = Settings()

    created, skipped = seed_users(db_session, settings)

    assert (created, skipped) == (10, 0)
    role_counts = dict(
        db_session.execute(select(User.role, func.count()).group_by(User.role)).all()
    )
    assert role_counts == {Role.ADMIN: 2, Role.DEVELOPER: 3, Role.APPROVER: 5}
    users = db_session.scalars(select(User)).all()
    assert len(users) == 10
    assert len({user.password_hash for user in users}) == 1
    assert verify_password(settings.seed_password, users[0].password_hash)
    assert all(user.is_active for user in users)


def test_seed_users_is_idempotent(db_session: Session) -> None:
    settings = Settings()

    assert seed_users(db_session, settings) == (10, 0)
    assert seed_users(db_session, settings) == (0, 10)
    assert db_session.scalar(select(func.count()).select_from(User)) == 10
