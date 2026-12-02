from uuid import UUID

from sqlalchemy import select

from app.models.deployment import Deployment
from app.models.enums import DeploymentStatus
from app.repositories.base import BaseRepository


class DeploymentRepository(BaseRepository[Deployment]):
    model = Deployment

    def list(
        self,
        application_id: UUID | None = None,
        environment_id: UUID | None = None,
        status: DeploymentStatus | None = None,
        limit: int = 100,
        offset: int = 0,
    ) -> list[Deployment]:
        statement = select(Deployment)
        if application_id is not None:
            statement = statement.where(Deployment.application_id == application_id)
        if environment_id is not None:
            statement = statement.where(Deployment.environment_id == environment_id)
        if status is not None:
            statement = statement.where(Deployment.status == status)
        statement = statement.order_by(Deployment.created_at.desc()).limit(limit).offset(offset)
        return list(self.db.scalars(statement).all())
