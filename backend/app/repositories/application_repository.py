import builtins
from uuid import UUID

from sqlalchemy import select

from app.models.application import Application
from app.repositories.base import BaseRepository


class ApplicationRepository(BaseRepository[Application]):
    model = Application

    def list(self, limit: int = 100, offset: int = 0) -> list[Application]:
        statement = (
            select(Application).order_by(Application.created_at.desc()).limit(limit).offset(offset)
        )
        return list(self.db.scalars(statement).all())

    def list_by_owner(self, owner_id: UUID) -> builtins.list[Application]:
        statement = select(Application).where(Application.owner_id == owner_id)
        return list(self.db.scalars(statement).all())
