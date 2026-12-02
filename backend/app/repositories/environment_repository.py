from uuid import UUID

from sqlalchemy import select

from app.models.environment import Environment
from app.repositories.base import BaseRepository


class EnvironmentRepository(BaseRepository[Environment]):
    model = Environment

    def list_for_application(self, application_id: UUID) -> list[Environment]:
        statement = (
            select(Environment)
            .where(Environment.application_id == application_id)
            .order_by(Environment.name)
        )
        return list(self.db.scalars(statement).all())

    def get_by_name(self, application_id: UUID, name: str) -> Environment | None:
        statement = select(Environment).where(
            Environment.application_id == application_id, Environment.name == name
        )
        return self.db.scalar(statement)
