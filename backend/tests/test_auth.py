from fastapi.testclient import TestClient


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
