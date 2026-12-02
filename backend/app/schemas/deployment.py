import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import DeploymentEventType, DeploymentStatus


class DeploymentCreate(BaseModel):
    application_id: uuid.UUID
    environment_id: uuid.UUID
    commit_sha: str = Field(min_length=7, max_length=64)


class DeploymentRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    application_id: uuid.UUID
    environment_id: uuid.UUID
    requested_by_id: uuid.UUID
    commit_sha: str
    status: DeploymentStatus
    created_at: datetime
    started_at: datetime | None
    completed_at: datetime | None


class DeploymentEventRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    deployment_id: uuid.UUID
    type: DeploymentEventType
    message: str | None
    occurred_at: datetime
