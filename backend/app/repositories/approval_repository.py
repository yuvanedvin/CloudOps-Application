from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import joinedload

from app.models.approval import Approval
from app.models.enums import ApprovalStatus
from app.repositories.base import BaseRepository


class ApprovalRepository(BaseRepository[Approval]):
    model = Approval

    def list_by_status(self, status: ApprovalStatus, limit: int = 100) -> list[Approval]:
        statement = (
            select(Approval)
            .options(joinedload(Approval.deployment))
            .where(Approval.status == status)
            .order_by(Approval.requested_at.asc())
            .limit(limit)
        )
        return list(self.db.scalars(statement).unique().all())

    def list_for_deployment(self, deployment_id: UUID) -> list[Approval]:
        statement = select(Approval).where(Approval.deployment_id == deployment_id)
        return list(self.db.scalars(statement).all())

    def get_approved_for_deployment(self, deployment_id: UUID) -> Approval | None:
        statement = select(Approval).where(
            Approval.deployment_id == deployment_id,
            Approval.status == ApprovalStatus.APPROVED,
        )
        return self.db.scalar(statement)
