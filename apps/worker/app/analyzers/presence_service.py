"""Servicio de inspeccion de presencia digital."""

from __future__ import annotations

from typing import Any

from app.analyzers.presence import analyze_html
from app.analyzers.url_safety import FetchError, UnsafeUrlError, safe_fetch


def unreachable_result(url: str, error: str, status_code: int | None = None) -> dict[str, Any]:
    return {
        "inspectedUrl": url,
        "reachable": False,
        "httpsEnabled": url.lower().startswith("https://"),
        "responsive": None,
        "mobileFriendly": None,
        "hasContactInfo": None,
        "hasForms": None,
        "hasCatalog": None,
        "hasOnlineMenu": None,
        "hasReservations": None,
        "hasOnlineOrders": None,
        "performanceScore": None,
        "accessibilityScore": None,
        "detectedTechnologies": [],
        "evidence": {
            "statusCode": status_code,
            "error": error,
            "note": "La ausencia de respuesta no permite inferir caracteristicas del sitio.",
        },
    }


async def inspect_presence(url: str) -> dict[str, Any]:
    try:
        result = await safe_fetch(url)
    except UnsafeUrlError as exc:
        return unreachable_result(url, str(exc))
    except FetchError as exc:
        return unreachable_result(url, str(exc), exc.status_code)

    if result.content_type and not any(
        allowed in result.content_type
        for allowed in ("text/html", "application/xhtml", "text/plain")
    ):
        return unreachable_result(
            url,
            f"El contenido no es HTML ({result.content_type})",
            result.status_code,
        )

    analysis = analyze_html(
        result.text,
        final_url=result.final_url,
        status_code=result.status_code,
        content_type=result.content_type,
        byte_size=len(result.text.encode("utf-8", errors="ignore")),
    )
    return {"inspectedUrl": url, **analysis}
