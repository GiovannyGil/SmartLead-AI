from fastapi import APIRouter

from app.analyzers.presence_service import inspect_presence
from app.schemas.analysis import PresenceRequest, PresenceResponse

router = APIRouter(prefix="/analysis", tags=["analysis"])


@router.post(
    "/digital-presence",
    response_model=PresenceResponse,
    summary="Inspecciona un sitio web publico y genera evidencia de presencia digital",
)
async def digital_presence(payload: PresenceRequest) -> PresenceResponse:
    result = await inspect_presence(payload.url)
    return PresenceResponse.model_validate(result)
