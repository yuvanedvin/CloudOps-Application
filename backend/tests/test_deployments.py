from fastapi.testclient import TestClient


def _create_application_and_environment(
    client: TestClient, headers: dict[str, str], environment_type: str = "PRODUCTION"
) -> tuple[str, str]:
    application = client.post(
        "/api/v1/applications",
        headers=headers,
        json={"name": "orders-api"},
    )
    assert application.status_code == 201, application.text
    application_id = application.json()["id"]

    environment = client.post(
        f"/api/v1/applications/{application_id}/environments",
        headers=headers,
        json={"name": environment_type.lower(), "type": environment_type},
    )
    assert environment.status_code == 201, environment.text
    return application_id, environment.json()["id"]


def test_production_deployment_creates_pending_approval(
    client: TestClient, developer_headers, approver_headers
) -> None:
    application_id, environment_id = _create_application_and_environment(client, developer_headers)

    deployment = client.post(
        "/api/v1/deployments",
        headers=developer_headers,
        json={
            "application_id": application_id,
            "environment_id": environment_id,
            "commit_sha": "abcdef1234567890",
        },
    )
    assert deployment.status_code == 201, deployment.text
    assert deployment.json()["status"] == "PENDING"

    approvals = client.get("/api/v1/approvals", headers=approver_headers)
    assert approvals.status_code == 200, approvals.text
    pending = approvals.json()
    assert len(pending) == 1
    assert pending[0]["deployment"]["id"] == deployment.json()["id"]

    decision = client.post(
        f"/api/v1/approvals/{pending[0]['id']}/approve",
        headers=approver_headers,
        json={"comments": "Looks good"},
    )
    assert decision.status_code == 200, decision.text
    assert decision.json()["status"] == "APPROVED"


def test_requester_cannot_approve_own_production_deployment(
    client: TestClient, admin_headers
) -> None:
    application_id, environment_id = _create_application_and_environment(client, admin_headers)

    deployment = client.post(
        "/api/v1/deployments",
        headers=admin_headers,
        json={
            "application_id": application_id,
            "environment_id": environment_id,
            "commit_sha": "abcdef1234567890",
        },
    )
    assert deployment.status_code == 201, deployment.text

    approvals = client.get("/api/v1/approvals", headers=admin_headers)
    assert approvals.status_code == 200, approvals.text
    approval_id = approvals.json()[0]["id"]

    decision = client.post(
        f"/api/v1/approvals/{approval_id}/approve",
        headers=admin_headers,
        json={"comments": "Approving my own request"},
    )
    assert decision.status_code == 403
    assert decision.json()["detail"] == "You cannot approve or reject your own request"


def test_rejection_cancels_production_deployment(
    client: TestClient, developer_headers, approver_headers
) -> None:
    application_id, environment_id = _create_application_and_environment(client, developer_headers)

    deployment = client.post(
        "/api/v1/deployments",
        headers=developer_headers,
        json={
            "application_id": application_id,
            "environment_id": environment_id,
            "commit_sha": "abcdef1234567890",
        },
    )
    assert deployment.status_code == 201, deployment.text
    deployment_id = deployment.json()["id"]

    approvals = client.get("/api/v1/approvals", headers=approver_headers)
    approval_id = approvals.json()[0]["id"]

    decision = client.post(
        f"/api/v1/approvals/{approval_id}/reject",
        headers=approver_headers,
        json={"comments": "Missing rollback plan"},
    )
    assert decision.status_code == 200, decision.text
    assert decision.json()["status"] == "REJECTED"

    refreshed = client.get(f"/api/v1/deployments/{deployment_id}", headers=developer_headers)
    assert refreshed.status_code == 200, refreshed.text
    assert refreshed.json()["status"] == "CANCELLED"


def test_non_production_deployment_does_not_create_approval(
    client: TestClient, developer_headers, approver_headers
) -> None:
    application_id, environment_id = _create_application_and_environment(
        client, developer_headers, environment_type="DEVELOPMENT"
    )

    deployment = client.post(
        "/api/v1/deployments",
        headers=developer_headers,
        json={
            "application_id": application_id,
            "environment_id": environment_id,
            "commit_sha": "abcdef1234567890",
        },
    )
    assert deployment.status_code == 201, deployment.text

    approvals = client.get("/api/v1/approvals", headers=approver_headers)
    assert approvals.status_code == 200
    assert approvals.json() == []
