import uuid
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, String, Uuid
from sqlalchemy import Enum as SAEnum
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.enums import Role
from app.models.mixins import TimestampMixin

if TYPE_CHECKING:
    from app.models.application import Application
    from app.models.approval import Approval
    from app.models.audit_event import AuditEvent
    from app.models.deployment import Deployment


class User(TimestampMixin, Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[Role] = mapped_column(
        SAEnum(Role, native_enum=False, length=20), default=Role.DEVELOPER, nullable=False
    )
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    applications: Mapped[list["Application"]] = relationship(back_populates="owner")
    requested_deployments: Mapped[list["Deployment"]] = relationship(
        back_populates="requested_by", foreign_keys="Deployment.requested_by_id"
    )
    requested_approvals: Mapped[list["Approval"]] = relationship(
        back_populates="requested_by", foreign_keys="Approval.requested_by_id"
    )
    decided_approvals: Mapped[list["Approval"]] = relationship(
        back_populates="approver", foreign_keys="Approval.approver_id"
    )
    audit_events: Mapped[list["AuditEvent"]] = relationship(back_populates="user")
