"""Scoring comercial explicable y determinista."""

from __future__ import annotations

from typing import Any

from pydantic import BaseModel, Field, field_validator

SERVICE_CATALOG = [
    "Desarrollo de software a medida",
    "Desarrollo de páginas y aplicaciones web",
    "Aplicaciones móviles",
    "Aplicaciones de escritorio",
    "Automatización de procesos empresariales",
    "Sistemas de gestión y administración",
    "Análisis de datos y Business Intelligence",
    "Integraciones entre plataformas y servicios",
    "Soluciones tecnológicas para pymes",
]

DISCLAIMER = (
    "Puntuación orientativa y explicable basada únicamente en la evidencia disponible. "
    "No garantiza resultados comerciales ni reemplaza la validación humana."
)


class BusinessInfo(BaseModel):
    name: str
    description: str | None = None
    website: str | None = None
    categoryName: str | None = None
    city: str | None = None
    department: str | None = None
    sourcesCount: int = 0
    hasLocation: bool = False
    hasCategory: bool = False


class OpportunityInfo(BaseModel):
    title: str
    evidence: str
    suggestedService: str
    confidence: str = "LOW"


class DigitalPresenceInfo(BaseModel):
    present: bool = False
    reachable: bool | None = None
    httpsEnabled: bool | None = None
    responsive: bool | None = None
    mobileFriendly: bool | None = None
    hasContactInfo: bool | None = None
    hasForms: bool | None = None
    hasCatalog: bool | None = None
    hasOnlineMenu: bool | None = None
    hasReservations: bool | None = None
    hasOnlineOrders: bool | None = None
    performanceScore: int | None = None
    accessibilityScore: int | None = None


class ContactInfo(BaseModel):
    hasEmail: bool = False
    hasPhone: bool = False
    verified: bool = False
    suppressed: bool = False


class ScoringWeights(BaseModel):
    opportunities: int = Field(default=25, ge=0)
    informationQuality: int = Field(default=15, ge=0)
    digitalPresence: int = Field(default=20, ge=0)
    contactability: int = Field(default=15, ge=0)
    serviceCompatibility: int = Field(default=15, ge=0)
    needEvidence: int = Field(default=10, ge=0)
    highPotentialThreshold: int = Field(default=70, ge=1, le=100)


class ScoreRequest(BaseModel):
    business: BusinessInfo
    opportunities: list[OpportunityInfo] = Field(default_factory=list)
    digitalPresence: DigitalPresenceInfo = Field(default_factory=DigitalPresenceInfo)
    contacts: list[ContactInfo] = Field(default_factory=list)
    analysesCount: int = 0
    weights: ScoringWeights = Field(default_factory=ScoringWeights)

    @field_validator("contacts")
    @classmethod
    def limit_contacts(cls, value: list[ContactInfo]) -> list[ContactInfo]:
        return value[:50]

    @field_validator("opportunities")
    @classmethod
    def limit_opportunities(cls, value: list[OpportunityInfo]) -> list[OpportunityInfo]:
        return value[:50]


def _ratio_to_points(ratio: float, weight: int) -> int:
    return max(0, min(weight, round(max(0.0, min(1.0, ratio)) * weight)))


def calculate_score(payload: ScoreRequest) -> dict[str, Any]:
    business = payload.business
    presence = payload.digitalPresence
    opportunities = payload.opportunities
    contacts = payload.contacts
    weights = payload.weights
    factors: list[dict[str, Any]] = []

    # 1. Oportunidades identificadas
    confidence_value = {"HIGH": 1.0, "MEDIUM": 0.7, "LOW": 0.4}
    opportunity_sum = sum(
        confidence_value.get(opportunity.confidence.upper(), 0.4)
        for opportunity in opportunities
    )
    opportunities_ratio = min(1.0, opportunity_sum / 2.4)
    opportunity_points = _ratio_to_points(opportunities_ratio, weights.opportunities)
    factors.append(
        {
            "key": "opportunities",
            "label": "Oportunidades identificadas",
            "points": opportunity_points,
            "maxPoints": weights.opportunities,
            "reason": (
                f"Se detectaron {len(opportunities)} oportunidad(es) con confianza ponderada."
                if opportunities
                else "No se identificaron oportunidades con la evidencia disponible."
            ),
            "evidence": [op.title for op in opportunities[:5]],
        }
    )

    # 2. Calidad de la informacion
    info_ratio = 0.0
    info_detail: list[str] = []
    if business.description and business.description.strip():
        info_ratio += 0.2
        info_detail.append("descripción")
    else:
        info_detail.append("sin descripción")
    if business.website:
        info_ratio += 0.2
        info_detail.append("sitio web")
    else:
        info_detail.append("sin sitio web")
    if business.hasCategory and business.categoryName:
        info_ratio += 0.15
        info_detail.append("categoría")
    if business.hasLocation or business.city or business.department:
        info_ratio += 0.15
        info_detail.append("ubicación")
    if business.city or business.department:
        info_ratio += 0.1
        info_detail.append("ciudad/departamento")
    if business.sourcesCount >= 1:
        info_ratio += 0.1
        info_detail.append(f"{business.sourcesCount} fuente(s)")
    if business.sourcesCount >= 2:
        info_ratio += 0.05
        info_detail.append("múltiples fuentes")
    if payload.analysesCount > 0:
        info_ratio += 0.05
        info_detail.append("análisis previo")
    info_points = _ratio_to_points(info_ratio, weights.informationQuality)
    factors.append(
        {
            "key": "informationQuality",
            "label": "Calidad de la información",
            "points": info_points,
            "maxPoints": weights.informationQuality,
            "reason": "Datos disponibles: " + ", ".join(info_detail) + ".",
            "evidence": info_detail[:8],
        }
    )

    # 3. Presencia digital
    if not presence.present:
        presence_ratio = 0.0
        presence_reason = "No se registró sitio web propio en las fuentes consultadas."
        presence_evidence: list[str] = []
    else:
        presence_ratio = 0.0
        presence_evidence = []
        if presence.reachable is True:
            presence_ratio += 0.25
            presence_evidence.append("Sitio accesible")
        elif presence.reachable is False:
            presence_evidence.append("Sitio no accesible")
        if presence.httpsEnabled:
            presence_ratio += 0.15
            presence_evidence.append("HTTPS activo")
        if presence.responsive:
            presence_ratio += 0.15
            presence_evidence.append("Diseño adaptable")
        if presence.mobileFriendly:
            presence_ratio += 0.1
            presence_evidence.append("Apto para móviles")
        if presence.hasContactInfo:
            presence_ratio += 0.1
            presence_evidence.append("Información de contacto visible")
        if presence.hasForms:
            presence_ratio += 0.05
            presence_evidence.append("Formularios disponibles")
        if any(
            [
                presence.hasCatalog,
                presence.hasOnlineMenu,
                presence.hasReservations,
                presence.hasOnlineOrders,
            ]
        ):
            presence_ratio += 0.1
            presence_evidence.append("Funcionalidades comerciales digitales")
        if presence.performanceScore is not None:
            presence_ratio += 0.05 * (max(0, min(100, presence.performanceScore)) / 100)
            presence_evidence.append(
                f"Rendimiento heuristico {presence.performanceScore}/100"
            )
        if presence.accessibilityScore is not None:
            presence_ratio += 0.05 * (
                max(0, min(100, presence.accessibilityScore)) / 100
            )
            presence_evidence.append(
                f"Accesibilidad heurística {presence.accessibilityScore}/100"
            )
        presence_reason = (
            "Presencia digital evaluada con la inspección más reciente del sitio web."
            if presence.reachable is not None
            else "Existe sitio web registrado, pero aún no se ha inspeccionado técnicamente."
        )
    presence_points = _ratio_to_points(presence_ratio, weights.digitalPresence)
    factors.append(
        {
            "key": "digitalPresence",
            "label": "Presencia digital",
            "points": presence_points,
            "maxPoints": weights.digitalPresence,
            "reason": presence_reason,
            "evidence": presence_evidence,
        }
    )

    # 4. Contactabilidad
    active_contacts = [contact for contact in contacts if not contact.suppressed]
    suppressed_count = len(contacts) - len(active_contacts)
    contact_ratio = 0.0
    contact_evidence: list[str] = []
    if active_contacts:
        best = 0.0
        for contact in active_contacts:
            base = 0.0
            if contact.hasEmail:
                base += 0.5
            if contact.hasPhone:
                base += 0.4
            if contact.verified:
                base = min(1.0, base + 0.25)
            best = max(best, base)
        contact_ratio = best
        if any(contact.hasEmail for contact in active_contacts):
            contact_evidence.append("Correo disponible")
        if any(contact.hasPhone for contact in active_contacts):
            contact_evidence.append("Teléfono disponible")
        if any(contact.verified for contact in active_contacts):
            contact_evidence.append("Contacto verificado")
    if suppressed_count > 0:
        contact_evidence.append(f"{suppressed_count} contacto(s) excluido(s) por supresión")
    contact_points = _ratio_to_points(contact_ratio, weights.contactability)
    factors.append(
        {
            "key": "contactability",
            "label": "Contactabilidad",
            "points": contact_points,
            "maxPoints": weights.contactability,
            "reason": (
                "Hay canales de contacto disponibles y no excluidos."
                if contact_ratio > 0
                else "No hay canales de contacto activos disponibles o todos están excluidos."
            ),
            "evidence": contact_evidence,
        }
    )

    # 5. Compatibilidad de servicios
    catalog_matches = [
        opportunity
        for opportunity in opportunities
        if any(
            service.lower() in opportunity.suggestedService.lower()
            or opportunity.suggestedService.lower() in service.lower()
            for service in SERVICE_CATALOG
        )
    ]
    if opportunities:
        service_ratio = 0.6 if catalog_matches else 0.4
        if len(catalog_matches) >= 2:
            service_ratio = 0.9
        if len(catalog_matches) >= 3:
            service_ratio = 1.0
    elif business.hasCategory:
        service_ratio = 0.2
    else:
        service_ratio = 0.0
    service_points = _ratio_to_points(service_ratio, weights.serviceCompatibility)
    factors.append(
        {
            "key": "serviceCompatibility",
            "label": "Compatibilidad con los servicios",
            "points": service_points,
            "maxPoints": weights.serviceCompatibility,
            "reason": (
                f"{len(catalog_matches)} oportunidad(es) alineadas con el catálogo de servicios."
                if opportunities
                else "Sin oportunidades detectadas para estimar compatibilidad."
            ),
            "evidence": [op.suggestedService for op in catalog_matches[:5]],
        }
    )

    # 6. Evidencia de necesidad
    evidenced = [
        opportunity
        for opportunity in opportunities
        if len(opportunity.evidence.strip()) >= 10
    ]
    evidence_ratio = min(1.0, len(evidenced) / 2.0)
    if evidenced:
        high_confidence = sum(
            1 for opportunity in evidenced if opportunity.confidence.upper() == "HIGH"
        )
        evidence_ratio = min(1.0, evidence_ratio + 0.1 * high_confidence)
    evidence_points = _ratio_to_points(evidence_ratio, weights.needEvidence)
    factors.append(
        {
            "key": "needEvidence",
            "label": "Evidencia de necesidad",
            "points": evidence_points,
            "maxPoints": weights.needEvidence,
            "reason": (
                f"{len(evidenced)} oportunidad(es) cuentan con evidencia textual verificable."
                if evidenced
                else "No hay evidencia suficiente que respalde una necesidad comercial."
            ),
            "evidence": [op.evidence[:140] for op in evidenced[:3]],
        }
    )

    score = int(max(0, min(100, sum(factor["points"] for factor in factors))))
    threshold = weights.highPotentialThreshold
    if score >= threshold:
        classification = "high"
    elif score >= max(40, threshold // 2):
        classification = "medium"
    else:
        classification = "low"

    if not factors or score == 0:
        explanation = (
            "La puntuación es 0 porque no hay evidencia suficiente registrada para el negocio."
        )
    else:
        top = sorted(factors, key=lambda factor: factor["points"], reverse=True)[:3]
        top_text = ", ".join(
            f"{factor['label']} ({factor['points']}/{factor['maxPoints']})"
            for factor in top
            if factor["points"] > 0
        )
        explanation = (
            f"Puntuación {score}/100 ({classification}). "
            f"Factores con mayor aporte: {top_text or 'ninguno'}. "
            f"Total de oportunidades activas: {len(opportunities)}."
        )

    return {
        "score": score,
        "classification": classification,
        "factors": factors,
        "explanation": explanation,
        "disclaimer": DISCLAIMER,
    }
