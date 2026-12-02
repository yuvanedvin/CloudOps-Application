from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import require_roles
from app.db.session import get_db
from app.models.approval import Approval
from app.models.enums import ApprovalStatus, Role
from app.models.user import User
from app.schemas.approval import ApprovalDecision, ApprovalRead
from app.services.approval_service import ApprovalService

router = APIRouter(prefix="/approvals", tags=["Approvals"])


@router.get("", response_model=list[ApprovalRead])
def list_approvals(
    status: ApprovalStatus = Query(default=ApprovalStatus.PENDING),
    limit: int = Query(100, ge=1, le=500),
    _: User = Depends(require_roles(Role.ADMIN, Role.APPROVER)),
    db: Session = Depends(get_db),
) -> list[Approval]:
    return ApprovalService(db).list_by_status(status, limit=limit)


@router.post("/{approval_id}/approve", response_model=ApprovalRead)
def approve(
    approval_id: UUID,
    payload: ApprovalDecision,
    actor: User = Depends(require_roles(Role.ADMIN, Role.APPROVER)),
    db: Session = Depends(get_db),
) -> Approval:
    return ApprovalService(db).decide(actor, approval_id, approved=True, payload=payload)


@router.post("/{approval_id}/reject", response_model=ApprovalRead)
def reject(
    approval_id: UUID,
    payload: ApprovalDecision,
    actor: User = Depends(require_roles(Role.ADMIN, Role.APPROVER)),
    db: Session = Depends(get_db),
) -> Approval:
    return ApprovalService(db).decide(actor, approval_id, approved=False, payload=payload)
