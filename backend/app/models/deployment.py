import uuid
from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, ForeignKey, String, Uuid
from sqlalchemy import Enum as SAEnum
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.common import utcnow
from app.models.enums import DeploymentStatus

if TYPE_CHECKING:
    from app.models.application import Application
    from app.models.approval import Approval
    from app.models.deployment_event import DeploymentEvent
    from app.models.environment import Environment
    from app.models.user import User


class Deployment(Base):
    __tablename__ = "deployments"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    application_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("applications.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    environment_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("environments.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    requested_by_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )
    commit_sha: Mapped[str] = mapped_column(String(64), nullable=False)
    status: Mapped[DeploymentStatus] = mapped_column(
        SAEnum(DeploymentStatus, native_enum=False, length=20),
        default=DeploymentStatus.PENDING,
        nullable=False,
        index=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    application: Mapped["Application"] = relationship(back_populates="deployments")
    environment: Mapped["Environment"] = relationship(back_populates="deployments")
    requested_by: Mapped["User"] = relationship(
        back_populates="requested_deployments", foreign_keys=[requested_by_id]
    )
    approvals: Mapped[list["Approval"]] = relationship(
        back_populates="deployment", cascade="all, delete-orphan"
    )
    events: Mapped[list["DeploymentEvent"]] = relationship(
        back_populates="deployment", cascade="all, delete-orphan"
    )
