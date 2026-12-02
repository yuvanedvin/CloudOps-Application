from uuid import UUID

from sqlalchemy.orm import Session

from app.core.exceptions import ConflictError, ForbiddenError, NotFoundError
from app.models.enums import Role
from app.models.environment import Environment
from app.models.user import User
from app.repositories.application_repository import ApplicationRepository
from app.repositories.deployment_repository import DeploymentRepository
from app.repositories.environment_repository import EnvironmentRepository
from app.schemas.environment import EnvironmentCreate, EnvironmentUpdate
from app.services.audit_service import AuditService


class EnvironmentService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.repository = EnvironmentRepository(db)
        self.applications = ApplicationRepository(db)
        self.deployments = DeploymentRepository(db)
        self.audit = AuditService(db)

    def list_for_application(self, application_id: UUID) -> list[Environment]:
        self._get_application(application_id)
        return self.repository.list_for_application(application_id)

    def get(self, environment_id: UUID) -> Environment:
        environment = self.repository.get(environment_id)
        if environment is None:
            raise NotFoundError("Environment not found")
        return environment

    def _get_application(self, application_id: UUID):
        application = self.applications.get(application_id)
        if application is None:
            raise NotFoundError("Application not found")
        return application

    def _ensure_can_manage(self, actor: User, application_id: UUID) -> None:
        application = self._get_application(application_id)
        if actor.role == Role.ADMIN:
            return
        if application.owner_id != actor.id:
            raise ForbiddenError("You can only manage environments for applications you own")

    def create(self, actor: User, application_id: UUID, payload: EnvironmentCreate) -> Environment:
        self._ensure_can_manage(actor, application_id)
        if self.repository.get_by_name(application_id, payload.name) is not None:
            raise ConflictError("An environment with this name already exists")

        environment = Environment(
            application_id=application_id,
            name=payload.name,
            type=payload.type,
            config=payload.config,
        )
        self.repository.add(environment)
        self.audit.record(
            actor.id,
            "CREATE",
            "environment",
            environment.id,
            {"application_id": str(application_id), "name": environment.name},
        )
        self.db.commit()
        self.db.refresh(environment)
        return environment

    def update(self, actor: User, environment_id: UUID, payload: EnvironmentUpdate) -> Environment:
        environment = self.get(environment_id)
        self._ensure_can_manage(actor, environment.application_id)

        changes = payload.model_dump(exclude_unset=True)
        new_name = changes.get("name")
        if new_name and new_name != environment.name:
            existing = self.repository.get_by_name(environment.application_id, new_name)
            if existing is not None:
                raise ConflictError("An environment with this name already exists")

        for field, value in changes.items():
            setattr(environment, field, value)

        self.audit.record(
            actor.id,
            "UPDATE",
            "environment",
            environment.id,
            {"fields": sorted(changes)},
        )
        self.db.commit()
        self.db.refresh(environment)
        return environment

    def delete(self, actor: User, environment_id: UUID) -> None:
        environment = self.get(environment_id)
        self._ensure_can_manage(actor, environment.application_id)

        if self.deployments.list(environment_id=environment.id, limit=1):
            raise ConflictError("Environments with deployment history cannot be deleted")

        self.audit.record(
            actor.id,
            "DELETE",
            "environment",
            environment.id,
            {"name": environment.name},
        )
        self.repository.delete(environment)
        self.db.commit()
