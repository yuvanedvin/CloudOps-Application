import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import ApprovalStatus
from app.schemas.deployment import DeploymentRead


class ApprovalRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    deployment_id: uuid.UUID
    requested_by_id: uuid.UUID
    approver_id: uuid.UUID | None
    status: ApprovalStatus
    comments: str | None
    requested_at: datetime
    approved_at: datetime | None
    deployment: DeploymentRead | None = None


class ApprovalDecision(BaseModel):
    comments: str | None = Field(default=None, max_length=2000)
