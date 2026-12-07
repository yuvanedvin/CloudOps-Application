from uuid import UUID

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.exceptions import ConflictError, ForbiddenError, NotFoundError
from app.core.security import hash_password, verify_password
from app.models.enums import Role
from app.models.user import User
from app.repositories.user_repository import UserRepository
from app.schemas.auth import RegistrationRequest
from app.schemas.user import ProfileUpdate, UserCreate, UserUpdate
from app.services.audit_service import AuditService


class UserService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.repository = UserRepository(db)
        self.audit = AuditService(db)

    def authenticate(self, email: str, password: str) -> User | None:
        user = self.repository.get_by_email(email)
        if user is None or not user.is_active:
            return None
        if not verify_password(password, user.password_hash):
            return None
        return user

    def list(self, limit: int = 100, offset: int = 0) -> list[User]:
        return self.repository.list(limit=limit, offset=offset)

    def get(self, user_id: UUID) -> User:
        user = self.repository.get(user_id)
        if user is None:
            raise NotFoundError("User not found")
        return user

    def register(self, payload: RegistrationRequest) -> User:
        if not get_settings().allow_self_registration:
            raise ForbiddenError("Self-registration is disabled")
        return self.create(
            UserCreate(
                name=payload.name,
                email=payload.email,
                password=payload.password,
                role=Role.DEVELOPER,
            )
        )

    def create(self, payload: UserCreate, actor_id: UUID | None = None) -> User:
        email = payload.email.lower()
        if self.repository.get_by_email(email) is not None:
            raise ConflictError("A user with this email already exists")

        user = User(
            name=payload.name,
            email=email,
            password_hash=hash_password(payload.password),
            role=payload.role,
        )
        try:
            self.repository.add(user)
        except IntegrityError as exc:
            self.db.rollback()
            if self.repository.get_by_email(email) is not None:
                raise ConflictError("A user with this email already exists") from exc
            raise
        self.audit.record(
            actor_id,
            "CREATE",
            "user",
            user.id,
            {"email": user.email, "role": user.role.value},
        )
        self.db.commit()
        self.db.refresh(user)
        return user

    def update_profile(self, user: User, payload: ProfileUpdate) -> User:
        if user.name == payload.name:
            return user
        return self.update(user.id, UserUpdate(name=payload.name), actor_id=user.id)

    def update(self, user_id: UUID, payload: UserUpdate, actor_id: UUID | None = None) -> User:
        user = self.get(user_id)
        changes = payload.model_dump(exclude_unset=True)
        for field, value in changes.items():
            setattr(user, field, value)
        self.audit.record(
            actor_id,
            "UPDATE",
            "user",
            user.id,
            {"fields": sorted(changes)},
        )
        self.db.commit()
        self.db.refresh(user)
        return user
