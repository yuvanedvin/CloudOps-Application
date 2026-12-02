from uuid import UUID

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_roles
from app.db.session import get_db
from app.models.application import Application
from app.models.enums import Role
from app.models.user import User
from app.schemas.application import ApplicationCreate, ApplicationRead, ApplicationUpdate
from app.services.application_service import ApplicationService

router = APIRouter(prefix="/applications", tags=["Applications"])


@router.get("", response_model=list[ApplicationRead])
def list_applications(
    limit: int = Query(100, ge=1, le=500),
    offset: int = Query(0, ge=0),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[Application]:
    return ApplicationService(db).list(limit=limit, offset=offset)


@router.post("", response_model=ApplicationRead, status_code=201)
def create_application(
    payload: ApplicationCreate,
    actor: User = Depends(require_roles(Role.ADMIN, Role.DEVELOPER)),
    db: Session = Depends(get_db),
) -> Application:
    return ApplicationService(db).create(actor, payload)


@router.get("/{application_id}", response_model=ApplicationRead)
def get_application(
    application_id: UUID,
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Application:
    return ApplicationService(db).get(application_id)


@router.patch("/{application_id}", response_model=ApplicationRead)
def update_application(
    application_id: UUID,
    payload: ApplicationUpdate,
    actor: User = Depends(require_roles(Role.ADMIN, Role.DEVELOPER)),
    db: Session = Depends(get_db),
) -> Application:
    return ApplicationService(db).update(actor, application_id, payload)


@router.delete("/{application_id}", status_code=204)
def delete_application(
    application_id: UUID,
    actor: User = Depends(require_roles(Role.ADMIN, Role.DEVELOPER)),
    db: Session = Depends(get_db),
) -> Response:
    ApplicationService(db).delete(actor, application_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
