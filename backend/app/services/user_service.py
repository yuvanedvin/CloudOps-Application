from uuid import UUID

from sqlalchemy.orm import Session

from app.core.exceptions import ConflictError, NotFoundError
from app.core.security import hash_password, verify_password
from app.models.user import User
from app.repositories.user_repository import UserRepository
from app.schemas.user import UserCreate, UserUpdate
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
        self.repository.add(user)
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
