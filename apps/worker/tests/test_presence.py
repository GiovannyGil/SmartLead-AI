import pytest
from fastapi.testclient import TestClient

from app.analyzers.presence import analyze_html
from app.analyzers.url_safety import UnsafeUrlError, validate_public_url
from app.main import app

SAMPLE_HTML = """<!doctype html>
<html lang="es">
<head>
  <title>Restaurante El Buen Sabor</title>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="generator" content="WordPress 6.4">
  <meta name="description" content="Comida típica en Medellín">
  <link rel="stylesheet" href="/wp-content/themes/theme/style.css">
  <script src="/wp-includes/js/jquery/jquery.min.js"></script>
</head>
<body>
  <h1>Restaurante El Buen Sabor</h1>
  <img src="plato.jpg">
  <img src="local.jpg" alt="Fachada del restaurante">
  <p>Contáctanos al +57 300 123 4567 o escribe a hola@buensabor.co</p>
  <a href="mailto:hola@buensabor.co">Escríbenos</a>
  <a href="/menu">Nuestro menú</a>
  <a href="/reservas">Reservar mesa</a>
  <form action="/contacto"><input type="email" name="email"></form>
</body>
</html>"""


def test_analyze_html_detects_signals_and_technology() -> None:
    result = analyze_html(
        SAMPLE_HTML,
        final_url="https://buensabor.co/",
        status_code=200,
        content_type="text/html",
    )
    assert result["reachable"] is True
    assert result["httpsEnabled"] is True
    assert result["responsive"] is True
    assert result["hasContactInfo"] is True
    assert result["hasForms"] is True
    assert result["hasOnlineMenu"] is True
    assert result["hasReservations"] is True
    assert "WordPress" in result["detectedTechnologies"]
    assert "jQuery" in result["detectedTechnologies"]
    assert result["performanceScore"] is not None
    assert result["accessibilityScore"] is not None
    assert result["evidence"]["title"] == "Restaurante El Buen Sabor"
    assert result["evidence"]["counts"]["imagesWithoutAlt"] == 1


def test_analyze_html_without_signals_is_conservative() -> None:
    result = analyze_html(
        "<html><head></head><body><p>Hola</p></body></html>",
        final_url="http://example.com",
        status_code=200,
    )
    assert result["reachable"] is True
    assert result["httpsEnabled"] is False
    assert result["responsive"] is False
    assert result["hasContactInfo"] is False
    assert result["hasForms"] is False
    assert result["hasReservations"] is False
    assert result["hasOnlineOrders"] is False


def test_validate_public_url_rejects_local_and_private_targets() -> None:
    with pytest.raises(UnsafeUrlError):
        import asyncio

        asyncio.run(validate_public_url("http://localhost:3000"))
    with pytest.raises(UnsafeUrlError):
        import asyncio

        asyncio.run(validate_public_url("http://127.0.0.1/admin"))
    with pytest.raises(UnsafeUrlError):
        import asyncio

        asyncio.run(validate_public_url("ftp://example.com/file"))
    with pytest.raises(UnsafeUrlError):
        import asyncio

        asyncio.run(validate_public_url("http://user:pass@example.com"))


def test_presence_route_returns_unreachable_for_private_url() -> None:
    with TestClient(app) as client:
        response = client.post(
            "/analysis/digital-presence", json={"url": "http://127.0.0.1:8000"}
        )
    assert response.status_code == 200
    payload = response.json()
    assert payload["reachable"] is False
    assert payload["evidence"]["error"]
    assert payload["detectedTechnologies"] == []
