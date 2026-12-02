from uuid import UUID

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_roles
from app.db.session import get_db
from app.models.enums import Role
from app.models.environment import Environment
from app.models.user import User
from app.schemas.environment import EnvironmentCreate, EnvironmentRead, EnvironmentUpdate
from app.services.environment_service import EnvironmentService

router = APIRouter(tags=["Environments"])


@router.get(
    "/applications/{application_id}/environments",
    response_model=list[EnvironmentRead],
)
def list_environments(
    application_id: UUID,
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[Environment]:
    return EnvironmentService(db).list_for_application(application_id)


@router.post(
    "/applications/{application_id}/environments",
    response_model=EnvironmentRead,
    status_code=201,
)
def create_environment(
    application_id: UUID,
    payload: EnvironmentCreate,
    actor: User = Depends(require_roles(Role.ADMIN, Role.DEVELOPER)),
    db: Session = Depends(get_db),
) -> Environment:
    return EnvironmentService(db).create(actor, application_id, payload)


@router.patch("/environments/{environment_id}", response_model=EnvironmentRead)
def update_environment(
    environment_id: UUID,
    payload: EnvironmentUpdate,
    actor: User = Depends(require_roles(Role.ADMIN, Role.DEVELOPER)),
    db: Session = Depends(get_db),
) -> Environment:
    return EnvironmentService(db).update(actor, environment_id, payload)


@router.delete("/environments/{environment_id}", status_code=204)
def delete_environment(
    environment_id: UUID,
    actor: User = Depends(require_roles(Role.ADMIN, Role.DEVELOPER)),
    db: Session = Depends(get_db),
) -> Response:
    EnvironmentService(db).delete(actor, environment_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
