from datetime import datetime
from typing import Literal

from pydantic import BaseModel


class HealthResponse(BaseModel):
    status: Literal["ok"] = "ok"
    service: str
    version: str
    environment: str
    timestamp: datetime


class ServiceInfo(BaseModel):
    name: str
    version: str
    description: str
    docs: str
    health: str
