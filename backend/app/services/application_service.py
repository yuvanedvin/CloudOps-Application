from uuid import UUID

from sqlalchemy.orm import Session

from app.core.exceptions import ConflictError, ForbiddenError, NotFoundError
from app.models.application import Application
from app.models.enums import Role
from app.models.user import User
from app.repositories.application_repository import ApplicationRepository
from app.repositories.deployment_repository import DeploymentRepository
from app.schemas.application import ApplicationCreate, ApplicationUpdate
from app.services.audit_service import AuditService


class ApplicationService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.repository = ApplicationRepository(db)
        self.deployments = DeploymentRepository(db)
        self.audit = AuditService(db)

    def list(self, limit: int = 100, offset: int = 0) -> list[Application]:
        return self.repository.list(limit=limit, offset=offset)

    def get(self, application_id: UUID) -> Application:
        application = self.repository.get(application_id)
        if application is None:
            raise NotFoundError("Application not found")
        return application

    def _ensure_can_manage(self, actor: User, application: Application) -> None:
        if actor.role == Role.ADMIN:
            return
        if application.owner_id != actor.id:
            raise ForbiddenError("You can only manage applications you own")

    def create(self, actor: User, payload: ApplicationCreate) -> Application:
        application = Application(
            name=payload.name,
            description=payload.description,
            repo_url=payload.repo_url,
            owner_id=actor.id,
        )
        self.repository.add(application)
        self.audit.record(
            actor.id,
            "CREATE",
            "application",
            application.id,
            {"name": application.name},
        )
        self.db.commit()
        self.db.refresh(application)
        return application

    def update(self, actor: User, application_id: UUID, payload: ApplicationUpdate) -> Application:
        application = self.get(application_id)
        self._ensure_can_manage(actor, application)

        changes = payload.model_dump(exclude_unset=True)
        for field, value in changes.items():
            setattr(application, field, value)

        self.audit.record(
            actor.id,
            "UPDATE",
            "application",
            application.id,
            {"fields": sorted(changes)},
        )
        self.db.commit()
        self.db.refresh(application)
        return application

    def delete(self, actor: User, application_id: UUID) -> None:
        application = self.get(application_id)
        self._ensure_can_manage(actor, application)

        if self.deployments.list(application_id=application.id, limit=1):
            raise ConflictError("Applications with deployment history cannot be deleted")

        self.audit.record(
            actor.id,
            "DELETE",
            "application",
            application.id,
            {"name": application.name},
        )
        self.repository.delete(application)
        self.db.commit()
