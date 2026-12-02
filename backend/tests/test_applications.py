from fastapi.testclient import TestClient


def test_developer_can_register_and_list_application(client: TestClient, developer_headers) -> None:
    create = client.post(
        "/api/v1/applications",
        headers=developer_headers,
        json={
            "name": "payments-api",
            "description": "Payment service",
            "repo_url": "https://github.com/example/payments-api",
        },
    )
    assert create.status_code == 201, create.text
    application = create.json()
    assert application["name"] == "payments-api"

    listing = client.get("/api/v1/applications", headers=developer_headers)
    assert listing.status_code == 200
    assert [item["id"] for item in listing.json()] == [application["id"]]


def test_approver_cannot_create_application(client: TestClient, approver_headers) -> None:
    response = client.post(
        "/api/v1/applications",
        headers=approver_headers,
        json={"name": "approver-app"},
    )
    assert response.status_code == 403
