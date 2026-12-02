from sqlalchemy import select

from app.models.audit_event import AuditEvent
from app.repositories.base import BaseRepository


class AuditRepository(BaseRepository[AuditEvent]):
    model = AuditEvent

    def list(self, limit: int = 100, offset: int = 0) -> list[AuditEvent]:
        statement = (
            select(AuditEvent).order_by(AuditEvent.occurred_at.desc()).limit(limit).offset(offset)
        )
        return list(self.db.scalars(statement).all())
