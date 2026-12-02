from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import require_roles
from app.db.session import get_db
from app.models.audit_event import AuditEvent
from app.models.enums import Role
from app.models.user import User
from app.schemas.audit import AuditEventRead
from app.services.audit_service import AuditService

router = APIRouter(prefix="/audit-events", tags=["Audit"])


@router.get("", response_model=list[AuditEventRead])
def list_audit_events(
    limit: int = Query(100, ge=1, le=500),
    offset: int = Query(0, ge=0),
    _: User = Depends(require_roles(Role.ADMIN)),
    db: Session = Depends(get_db),
) -> list[AuditEvent]:
    return AuditService(db).list(limit=limit, offset=offset)
