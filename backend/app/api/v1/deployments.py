from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_roles
from app.db.session import get_db
from app.models.deployment import Deployment
from app.models.deployment_event import DeploymentEvent
from app.models.enums import DeploymentStatus, Role
from app.models.user import User
from app.schemas.deployment import DeploymentCreate, DeploymentEventRead, DeploymentRead
from app.services.deployment_service import DeploymentService

router = APIRouter(prefix="/deployments", tags=["Deployments"])


@router.get("", response_model=list[DeploymentRead])
def list_deployments(
    application_id: UUID | None = Query(default=None),
    environment_id: UUID | None = Query(default=None),
    status: DeploymentStatus | None = Query(default=None),
    limit: int = Query(100, ge=1, le=500),
    offset: int = Query(0, ge=0),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[Deployment]:
    return DeploymentService(db).list(
        application_id=application_id,
        environment_id=environment_id,
        status=status,
        limit=limit,
        offset=offset,
    )


@router.post("", response_model=DeploymentRead, status_code=201)
def create_deployment(
    payload: DeploymentCreate,
    actor: User = Depends(require_roles(Role.ADMIN, Role.DEVELOPER)),
    db: Session = Depends(get_db),
) -> Deployment:
    return DeploymentService(db).create(actor, payload)


@router.get("/{deployment_id}", response_model=DeploymentRead)
def get_deployment(
    deployment_id: UUID,
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Deployment:
    return DeploymentService(db).get(deployment_id)


@router.get("/{deployment_id}/events", response_model=list[DeploymentEventRead])
def list_deployment_events(
    deployment_id: UUID,
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[DeploymentEvent]:
    return DeploymentService(db).get_events(deployment_id)


@router.post("/{deployment_id}/cancel", response_model=DeploymentRead)
def cancel_deployment(
    deployment_id: UUID,
    actor: User = Depends(require_roles(Role.ADMIN, Role.DEVELOPER)),
    db: Session = Depends(get_db),
) -> Deployment:
    return DeploymentService(db).cancel(actor, deployment_id)
