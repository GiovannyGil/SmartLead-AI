from fastapi import APIRouter

from app.schemas.scoring import ScoreResponse
from app.scoring.engine import ScoreRequest, calculate_score

router = APIRouter(prefix="/scoring", tags=["scoring"])


@router.post(
    "/score",
    response_model=ScoreResponse,
    summary="Calcula el scoring comercial explicable de un negocio",
)
async def score(payload: ScoreRequest) -> ScoreResponse:
    result = calculate_score(payload)
    return ScoreResponse.model_validate(result)
