from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.exceptions import ConflictError, NotFoundError
from app.models.deployment_event import DeploymentEvent
from app.models.enums import (
    TERMINAL_DEPLOYMENT_STATUSES,
    DeploymentEventType,
    DeploymentStatus,
    EnvironmentType,
)
from app.repositories.approval_repository import ApprovalRepository
from app.repositories.deployment_repository import DeploymentRepository
from app.schemas.webhook import GitHubDeploymentEvent
from app.services.audit_service import AuditService

_EVENT_MAP = {
    "started": DeploymentEventType.STARTED,
    "succeeded": DeploymentEventType.SUCCEEDED,
    "failed": DeploymentEventType.FAILED,
    "cancelled": DeploymentEventType.CANCELLED,
    "log": DeploymentEventType.LOG,
}


class WebhookService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.deployments = DeploymentRepository(db)
        self.approvals = ApprovalRepository(db)
        self.audit = AuditService(db)

    def _find_delivery(self, delivery_id: str | None) -> DeploymentEvent | None:
        if not delivery_id:
            return None
        return self.db.scalar(
            select(DeploymentEvent).where(DeploymentEvent.delivery_id == delivery_id)
        )

    def handle(self, payload: GitHubDeploymentEvent, delivery_id: str | None) -> DeploymentEvent:
        existing = self._find_delivery(delivery_id)
        if existing is not None:
            return existing

        deployment = self.deployments.get(payload.deployment_id)
        if deployment is None:
            raise NotFoundError("Deployment not found")

        event_type = _EVENT_MAP[payload.event]
        now = datetime.now(timezone.utc)

        if event_type == DeploymentEventType.STARTED:
            if (
                deployment.environment.type == EnvironmentType.PRODUCTION
                and self.approvals.get_approved_for_deployment(deployment.id) is None
            ):
                raise ConflictError("Production deployment requires an approved request")
            if deployment.status != DeploymentStatus.PENDING:
                raise ConflictError("Deployment has already started or finished")
            deployment.status = DeploymentStatus.RUNNING
            deployment.started_at = now

        elif event_type in {DeploymentEventType.SUCCEEDED, DeploymentEventType.FAILED}:
            if deployment.status != DeploymentStatus.RUNNING:
                raise ConflictError("Deployment is not running")
            deployment.status = (
                DeploymentStatus.SUCCEEDED
                if event_type == DeploymentEventType.SUCCEEDED
                else DeploymentStatus.FAILED
            )
            deployment.completed_at = now

        elif event_type == DeploymentEventType.CANCELLED:
            if deployment.status in TERMINAL_DEPLOYMENT_STATUSES:
                raise ConflictError("Deployment is already in a terminal state")
            deployment.status = DeploymentStatus.CANCELLED
            deployment.completed_at = now

        event = DeploymentEvent(
            deployment_id=deployment.id,
            type=event_type,
            message=payload.message,
            occurred_at=now,
            delivery_id=delivery_id,
        )
        self.db.add(event)
        self.audit.record(
            None,
            "WEBHOOK",
            "deployment",
            deployment.id,
            {"event": event_type.value, "delivery_id": delivery_id},
        )
        self.db.commit()
        self.db.refresh(event)
        return event
