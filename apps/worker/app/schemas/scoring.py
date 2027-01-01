from pydantic import BaseModel


class ScoreFactorResponse(BaseModel):
    key: str
    label: str
    points: int
    maxPoints: int
    reason: str
    evidence: list[str] = []


class ScoreResponse(BaseModel):
    score: int
    classification: str
    factors: list[ScoreFactorResponse]
    explanation: str
    disclaimer: str
