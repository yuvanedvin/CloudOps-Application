import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import EnvironmentType


class EnvironmentCreate(BaseModel):
    name: str = Field(min_length=1, max_length=50)
    type: EnvironmentType = EnvironmentType.DEVELOPMENT
    config: dict[str, Any] | None = None


class EnvironmentUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=50)
    type: EnvironmentType | None = None
    config: dict[str, Any] | None = None


class EnvironmentRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    application_id: uuid.UUID
    name: str
    type: EnvironmentType
    config: dict[str, Any] | None
    created_at: datetime
    updated_at: datetime
