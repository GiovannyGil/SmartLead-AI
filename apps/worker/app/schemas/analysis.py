from pydantic import BaseModel, Field


class PresenceRequest(BaseModel):
    url: str = Field(min_length=4, max_length=2048)


class PresenceResponse(BaseModel):
    inspectedUrl: str
    reachable: bool | None
    httpsEnabled: bool | None
    responsive: bool | None
    mobileFriendly: bool | None
    hasContactInfo: bool | None
    hasForms: bool | None
    hasCatalog: bool | None
    hasOnlineMenu: bool | None
    hasReservations: bool | None
    hasOnlineOrders: bool | None
    performanceScore: int | None
    accessibilityScore: int | None
    detectedTechnologies: list[str]
    evidence: dict
