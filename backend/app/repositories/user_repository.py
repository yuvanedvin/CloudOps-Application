from uuid import UUID

from sqlalchemy import select

from app.models.user import User
from app.repositories.base import BaseRepository


class UserRepository(BaseRepository[User]):
    model = User

    def get_by_email(self, email: str) -> User | None:
        return self.db.scalar(select(User).where(User.email == email.lower()))

    def list(self, limit: int = 100, offset: int = 0) -> list[User]:
        statement = select(User).order_by(User.created_at.desc()).limit(limit).offset(offset)
        return list(self.db.scalars(statement).all())

    def get_active(self, user_id: UUID) -> User | None:
        user = self.get(user_id)
        if user is None or not user.is_active:
            return None
        return user
