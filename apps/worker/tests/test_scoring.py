from fastapi.testclient import TestClient

from app.main import app
from app.scoring.engine import ScoreRequest, calculate_score


def _base_payload(**overrides):
    payload = {
        "business": {
            "name": "Restaurante El Buen Sabor",
            "description": "Restaurante de comida típica",
            "website": "https://example.com",
            "categoryName": "Restaurantes",
            "city": "Medellín",
            "department": "Antioquia",
            "sourcesCount": 2,
            "hasLocation": True,
            "hasCategory": True,
        },
        "opportunities": [
            {
                "title": "Reservas en línea",
                "evidence": "No se detectaron enlaces de reserva en la inspección.",
                "suggestedService": "Desarrollo de páginas y aplicaciones web",
                "confidence": "HIGH",
            },
            {
                "title": "Menú digital",
                "evidence": "No se detectó menú digital en la página inspeccionada.",
                "suggestedService": "Desarrollo de páginas y aplicaciones web",
                "confidence": "MEDIUM",
            },
        ],
        "digitalPresence": {
            "present": True,
            "reachable": True,
            "httpsEnabled": True,
            "responsive": True,
            "mobileFriendly": True,
            "hasContactInfo": True,
            "hasForms": False,
            "hasCatalog": False,
            "hasOnlineMenu": False,
            "hasReservations": False,
            "hasOnlineOrders": False,
            "performanceScore": 70,
            "accessibilityScore": 80,
        },
        "contacts": [
            {"hasEmail": True, "hasPhone": True, "verified": True, "suppressed": False}
        ],
        "analysesCount": 1,
        "weights": {
            "opportunities": 25,
            "informationQuality": 15,
            "digitalPresence": 20,
            "contactability": 15,
            "serviceCompatibility": 15,
            "needEvidence": 10,
            "highPotentialThreshold": 70,
        },
    }
    payload.update(overrides)
    return payload


def test_score_is_between_0_and_100_and_explained() -> None:
    result = calculate_score(ScoreRequest.model_validate(_base_payload()))
    assert 0 <= result["score"] <= 100
    assert result["classification"] in {"low", "medium", "high"}
    assert len(result["factors"]) == 6
    assert sum(factor["points"] for factor in result["factors"]) == result["score"]
    assert result["explanation"]
    assert result["disclaimer"]
    for factor in result["factors"]:
        assert 0 <= factor["points"] <= factor["maxPoints"]


def test_empty_business_scores_zero_without_evidence() -> None:
    payload = _base_payload(
        business={"name": "Sin datos", "sourcesCount": 0},
        opportunities=[],
        digitalPresence={"present": False},
        contacts=[],
        analysesCount=0,
    )
    result = calculate_score(ScoreRequest.model_validate(payload))
    assert result["score"] == 0
    assert result["classification"] == "low"


def test_suppressed_contacts_do_not_add_contactability() -> None:
    payload = _base_payload(
        contacts=[
            {"hasEmail": True, "hasPhone": True, "verified": True, "suppressed": True}
        ]
    )
    result = calculate_score(ScoreRequest.model_validate(payload))
    contact_factor = next(
        factor for factor in result["factors"] if factor["key"] == "contactability"
    )
    assert contact_factor["points"] == 0
    assert any("excluido" in item for item in contact_factor["evidence"])


def test_scoring_route_returns_contract() -> None:
    with TestClient(app) as client:
        response = client.post("/scoring/score", json=_base_payload())
    assert response.status_code == 200
    body = response.json()
    assert set(body) == {
        "score",
        "classification",
        "factors",
        "explanation",
        "disclaimer",
    }
    assert body["score"] > 0
