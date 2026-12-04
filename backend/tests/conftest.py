from collections.abc import Generator

import pytest
from app.core.security import hash_password
from app.db.base import Base
from app.db.session import get_db
from app.main import app
from app.models import Role, User
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

engine = create_engine(
    "sqlite://",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def override_get_db() -> Generator[Session, None, None]:
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db


@pytest.fixture(autouse=True)
def reset_database() -> Generator[None, None, None]:
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    yield
    Base.metadata.drop_all(engine)


@pytest.fixture
def client() -> Generator[TestClient, None, None]:
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def db_session() -> Generator[Session, None, None]:
    with TestingSessionLocal() as session:
        yield session


@pytest.fixture
def seeded_users() -> dict[str, str]:
    with TestingSessionLocal() as db:
        for name, email, role in [
            ("Admin", "admin@cloudops.dev", Role.ADMIN),
            ("Developer", "developer@cloudops.dev", Role.DEVELOPER),
            ("Approver", "approver@cloudops.dev", Role.APPROVER),
        ]:
            db.add(
                User(
                    name=name,
                    email=email,
                    password_hash=hash_password("ChangeMe123!"),
                    role=role,
                )
            )
        db.commit()
    return {
        "admin": "admin@cloudops.dev",
        "developer": "developer@cloudops.dev",
        "approver": "approver@cloudops.dev",
        "password": "ChangeMe123!",
    }


def login_headers(client: TestClient, email: str, password: str = "ChangeMe123!") -> dict[str, str]:
    response = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": password},
    )
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


@pytest.fixture
def admin_headers(client: TestClient, seeded_users: dict[str, str]) -> dict[str, str]:
    return login_headers(client, seeded_users["admin"])


@pytest.fixture
def developer_headers(client: TestClient, seeded_users: dict[str, str]) -> dict[str, str]:
    return login_headers(client, seeded_users["developer"])


@pytest.fixture
def approver_headers(client: TestClient, seeded_users: dict[str, str]) -> dict[str, str]:
    return login_headers(client, seeded_users["approver"])
