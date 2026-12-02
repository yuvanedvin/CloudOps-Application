import builtins
from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy.orm import Session

from app.core.exceptions import ConflictError, NotFoundError, ValidationError
from app.models.approval import Approval
from app.models.deployment import Deployment
from app.models.deployment_event import DeploymentEvent
from app.models.enums import (
    TERMINAL_DEPLOYMENT_STATUSES,
    ApprovalStatus,
    DeploymentStatus,
    EnvironmentType,
)
from app.models.environment import Environment
from app.models.user import User
from app.repositories.application_repository import ApplicationRepository
from app.repositories.approval_repository import ApprovalRepository
from app.repositories.deployment_repository import DeploymentRepository
from app.repositories.environment_repository import EnvironmentRepository
from app.schemas.deployment import DeploymentCreate
from app.services.audit_service import AuditService


class DeploymentService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.repository = DeploymentRepository(db)
        self.applications = ApplicationRepository(db)
        self.environments = EnvironmentRepository(db)
        self.approvals = ApprovalRepository(db)
        self.audit = AuditService(db)

    def list(
        self,
        application_id: UUID | None = None,
        environment_id: UUID | None = None,
        status: DeploymentStatus | None = None,
        limit: int = 100,
        offset: int = 0,
    ) -> list[Deployment]:
        return self.repository.list(
            application_id=application_id,
            environment_id=environment_id,
            status=status,
            limit=limit,
            offset=offset,
        )

    def get(self, deployment_id: UUID) -> Deployment:
        deployment = self.repository.get(deployment_id)
        if deployment is None:
            raise NotFoundError("Deployment not found")
        return deployment

    def get_events(self, deployment_id: UUID) -> builtins.list[DeploymentEvent]:
        deployment = self.get(deployment_id)
        return sorted(deployment.events, key=lambda event: event.occurred_at)

    def create(self, actor: User, payload: DeploymentCreate) -> Deployment:
        application = self.applications.get(payload.application_id)
        if application is None:
            raise NotFoundError("Application not found")

        environment = self.environments.get(payload.environment_id)
        if environment is None:
            raise NotFoundError("Environment not found")
        if environment.application_id != application.id:
            raise ValidationError("Environment does not belong to the selected application")

        deployment = Deployment(
            application_id=application.id,
            environment_id=environment.id,
            requested_by_id=actor.id,
            commit_sha=payload.commit_sha,
            status=DeploymentStatus.PENDING,
        )
        self.repository.add(deployment)

        if environment.type == EnvironmentType.PRODUCTION:
            approval = Approval(
                deployment_id=deployment.id,
                requested_by_id=actor.id,
                status=ApprovalStatus.PENDING,
            )
            self.approvals.add(approval)

        self.audit.record(
            actor.id,
            "CREATE",
            "deployment",
            deployment.id,
            {
                "application_id": str(application.id),
                "environment_id": str(environment.id),
                "environment_type": environment.type.value,
                "commit_sha": deployment.commit_sha,
            },
        )
        self.db.commit()
        self.db.refresh(deployment)
        return deployment

    def cancel(self, actor: User, deployment_id: UUID) -> Deployment:
        deployment = self.get(deployment_id)
        if deployment.status in TERMINAL_DEPLOYMENT_STATUSES:
            raise ConflictError("This deployment is already in a terminal state")

        previous_status = deployment.status
        deployment.status = DeploymentStatus.CANCELLED
        deployment.completed_at = datetime.now(timezone.utc)
        self.audit.record(
            actor.id,
            "CANCEL",
            "deployment",
            deployment.id,
            {"previous_status": previous_status.value},
        )
        self.db.commit()
        self.db.refresh(deployment)
        return deployment

    def assert_production_approved(self, deployment: Deployment) -> None:
        environment: Environment = deployment.environment
        if environment.type != EnvironmentType.PRODUCTION:
            return
        if self.approvals.get_approved_for_deployment(deployment.id) is None:
            raise ConflictError("Production deployment requires an approved request")
