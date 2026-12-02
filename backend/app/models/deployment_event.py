import uuid
from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, ForeignKey, String, Text, Uuid
from sqlalchemy import Enum as SAEnum
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.common import utcnow
from app.models.enums import DeploymentEventType

if TYPE_CHECKING:
    from app.models.deployment import Deployment


class DeploymentEvent(Base):
    __tablename__ = "deployment_events"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    deployment_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("deployments.id", ondelete="CASCADE"), nullable=False, index=True
    )
    type: Mapped[DeploymentEventType] = mapped_column(
        SAEnum(DeploymentEventType, native_enum=False, length=20), nullable=False
    )
    message: Mapped[str | None] = mapped_column(Text, nullable=True)
    occurred_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )
    delivery_id: Mapped[str | None] = mapped_column(
        String(100), unique=True, nullable=True, index=True
    )

    deployment: Mapped["Deployment"] = relationship(back_populates="events")
