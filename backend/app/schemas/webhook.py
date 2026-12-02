import uuid
from typing import Literal

from pydantic import BaseModel, Field


class GitHubDeploymentEvent(BaseModel):
    deployment_id: uuid.UUID
    event: Literal["started", "succeeded", "failed", "cancelled", "log"]
    message: str | None = Field(default=None, max_length=2000)


class WebhookResponse(BaseModel):
    status: str
    event_id: uuid.UUID | None = None
