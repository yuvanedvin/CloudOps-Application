from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy.orm import Session

from app.core.exceptions import ConflictError, ForbiddenError, NotFoundError, ValidationError
from app.models.approval import Approval
from app.models.enums import ApprovalStatus, DeploymentStatus, EnvironmentType
from app.models.user import User
from app.repositories.approval_repository import ApprovalRepository
from app.schemas.approval import ApprovalDecision
from app.services.audit_service import AuditService


class ApprovalService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.repository = ApprovalRepository(db)
        self.audit = AuditService(db)

    def list_by_status(
        self, status: ApprovalStatus = ApprovalStatus.PENDING, limit: int = 100
    ) -> list[Approval]:
        return self.repository.list_by_status(status, limit=limit)

    def list_pending(self, limit: int = 100) -> list[Approval]:
        return self.list_by_status(ApprovalStatus.PENDING, limit=limit)

    def get(self, approval_id: UUID) -> Approval:
        approval = self.repository.get(approval_id)
        if approval is None:
            raise NotFoundError("Approval not found")
        return approval

    def decide(
        self,
        actor: User,
        approval_id: UUID,
        approved: bool,
        payload: ApprovalDecision,
    ) -> Approval:
        approval = self.get(approval_id)

        if approval.status != ApprovalStatus.PENDING:
            raise ConflictError("This approval has already been decided")
        if approval.requested_by_id == actor.id:
            raise ForbiddenError("You cannot approve or reject your own request")
        if approval.deployment.environment.type != EnvironmentType.PRODUCTION:
            raise ValidationError("Approvals are only valid for production deployments")

        now = datetime.now(timezone.utc)
        approval.status = ApprovalStatus.APPROVED if approved else ApprovalStatus.REJECTED
        approval.approver_id = actor.id
        approval.comments = payload.comments
        approval.approved_at = now

        if not approved:
            approval.deployment.status = DeploymentStatus.CANCELLED
            approval.deployment.completed_at = now

        self.audit.record(
            actor.id,
            "APPROVE" if approved else "REJECT",
            "approval",
            approval.id,
            {
                "deployment_id": str(approval.deployment_id),
                "comments": payload.comments,
            },
        )
        self.db.commit()
        self.db.refresh(approval)
        return approval
