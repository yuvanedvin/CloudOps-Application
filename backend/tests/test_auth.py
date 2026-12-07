import pytest
from app.core.config import get_settings
from app.models import AuditEvent, User
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

REGISTRATION = {
    "name": "  New Developer  ",
    "email": "New.Developer@cloudops.dev",
    "password": "a long test passphrase",
}


@pytest.fixture
def allow_registration(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(get_settings(), "allow_self_registration", True)


def test_registration_and_login(
    client: TestClient, db_session: Session, allow_registration: None
) -> None:
    response = client.post("/api/v1/auth/register", json=REGISTRATION)
    assert response.status_code == 201
    account = response.json()
    assert account["name"] == "New Developer"
    assert account["email"] == "new.developer@cloudops.dev"
    assert account["role"] == "DEVELOPER"
    assert account["is_active"] is True
    assert "password_hash" not in account
    assert "password" not in account
    user = db_session.scalar(select(User))
    assert user is not None
    assert user.password_hash.startswith("$2")
    event = db_session.scalar(select(AuditEvent))
    assert event is not None and event.entity_id == user.id
    assert event.action == "CREATE"

    credentials = {"email": account["email"], "password": REGISTRATION["password"]}
    login = client.post("/api/v1/auth/login", json=credentials)
    assert login.status_code == 200
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}
    assert client.get("/api/v1/users", headers=headers).status_code == 403

    duplicate = client.post(
        "/api/v1/auth/register", json={**REGISTRATION, "email": account["email"]}
    )
    assert duplicate.status_code == 409


def test_registration_disabled(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(get_settings(), "allow_self_registration", False)
    assert client.post("/api/v1/auth/register", json=REGISTRATION).status_code == 403


@pytest.mark.parametrize(
    "overrides",
    [
        {"role": "ADMIN"},
        {"role": "APPROVER"},
        {"is_active": True},
        {"password": "short-secret"},
        {"password": "🔒" * 19},
        {"name": "   "},
    ],
)
def test_registration_rejects_invalid_input(
    client: TestClient, allow_registration: None, overrides: dict[str, object]
) -> None:
    payload = {**REGISTRATION, **overrides}
    response = client.post("/api/v1/auth/register", json=payload)
    assert response.status_code == 422
    assert all("input" not in error for error in response.json()["detail"])


def test_login_and_current_user(client: TestClient, seeded_users, developer_headers) -> None:
    response = client.get("/api/v1/auth/me", headers=developer_headers)
    assert response.status_code == 200
    assert response.json()["email"] == seeded_users["developer"]
    assert response.json()["role"] == "DEVELOPER"


def test_login_rejects_invalid_password(client: TestClient, seeded_users) -> None:
    response = client.post(
        "/api/v1/auth/login",
        json={"email": seeded_users["admin"], "password": "wrong-password"},
    )
    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid email or password"


def test_protected_route_requires_token(client: TestClient) -> None:
    response = client.get("/api/v1/applications")
    assert response.status_code == 401
