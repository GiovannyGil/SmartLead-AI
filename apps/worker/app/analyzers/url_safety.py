"""Validacion SSRF y descarga HTTP segura para inspeccion de sitios web."""

from __future__ import annotations

import asyncio
import ipaddress
import socket
from dataclasses import dataclass
from urllib.parse import urljoin, urlparse

import httpx

MAX_BYTES = 2_000_000
MAX_REDIRECTS = 3
USER_AGENT = "SmartLeadAI/0.2 (inspeccion tecnica de sitios publicos)"


class UnsafeUrlError(ValueError):
    """La URL no cumple las reglas de seguridad para salir a internet."""


class FetchError(RuntimeError):
    """No se pudo completar la solicitud HTTP."""

    def __init__(self, message: str, status_code: int | None = None) -> None:
        super().__init__(message)
        self.status_code = status_code


@dataclass
class FetchResult:
    url: str
    final_url: str
    status_code: int
    content_type: str
    text: str


def _is_forbidden_ip(ip: ipaddress.IPv4Address | ipaddress.IPv6Address) -> bool:
    if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped is not None:
        ip = ip.ipv4_mapped
    return bool(
        ip.is_private
        or ip.is_loopback
        or ip.is_link_local
        or ip.is_multicast
        or ip.is_reserved
        or ip.is_unspecified
    )


async def validate_public_url(raw_url: str) -> str:
    """Valida esquema, ausencia de credenciales y que TODOS los DNS sean publicos."""
    try:
        parsed = urlparse(raw_url.strip())
    except ValueError as exc:  # pragma: no cover - urlparse es tolerante
        raise UnsafeUrlError("URL invalida") from exc

    if parsed.scheme not in {"http", "https"}:
        raise UnsafeUrlError("Solo se permiten URLs http y https")
    if not parsed.hostname:
        raise UnsafeUrlError("La URL no tiene host")
    if parsed.username or parsed.password:
        raise UnsafeUrlError("La URL no puede incluir credenciales")
    hostname = parsed.hostname.rstrip(".").lower()
    if hostname in {"localhost", "localhost.localdomain"} or hostname.endswith(".local"):
        raise UnsafeUrlError("No se permiten destinos locales")

    # Si es una IP literal se valida directamente.
    try:
        literal_ip = ipaddress.ip_address(hostname.strip("[]"))
    except ValueError:
        literal_ip = None
    if literal_ip is not None:
        if _is_forbidden_ip(literal_ip):
            raise UnsafeUrlError("Direccion IP privada o reservada no permitida")
        return parsed.geturl()

    loop = asyncio.get_running_loop()
    try:
        infos = await loop.getaddrinfo(
            hostname, parsed.port or (443 if parsed.scheme == "https" else 80),
            type=socket.SOCK_STREAM,
        )
    except socket.gaierror as exc:
        raise UnsafeUrlError("No se pudo resolver el dominio") from exc
    if not infos:
        raise UnsafeUrlError("El dominio no tiene direcciones DNS")
    seen: set[str] = set()
    for info in infos:
        address = info[4][0]
        if address in seen:
            continue
        seen.add(address)
        ip = ipaddress.ip_address(address.split("%")[0])
        if _is_forbidden_ip(ip):
            raise UnsafeUrlError("El dominio resuelve a una direccion privada o reservada")
    return parsed.geturl()


async def safe_fetch(raw_url: str, timeout_seconds: float = 20.0) -> FetchResult:
    """Descarga una URL validando cada salto de redireccion (proteccion SSRF)."""
    current = await validate_public_url(raw_url)
    async with httpx.AsyncClient(
        timeout=httpx.Timeout(timeout_seconds),
        follow_redirects=False,
        headers={
            "user-agent": USER_AGENT,
            "accept": "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5",
            "accept-language": "es-CO,es;q=0.9,en;q=0.5",
        },
    ) as client:
        for hop in range(MAX_REDIRECTS + 1):
            try:
                response = await client.get(current)
            except httpx.TimeoutException as exc:
                raise FetchError(
                    "Tiempo de espera agotado al conectar con el sitio"
                ) from exc
            except httpx.HTTPError as exc:
                raise FetchError("No se pudo conectar con el sitio") from exc

            if response.status_code in {301, 302, 303, 307, 308}:
                location = response.headers.get("location")
                if not location:
                    raise FetchError(
                        f"Redireccion sin destino (HTTP {response.status_code})",
                        response.status_code,
                    )
                if hop >= MAX_REDIRECTS:
                    raise FetchError("Demasiadas redirecciones")
                current = await validate_public_url(urljoin(current, location))
                continue

            content_type = response.headers.get("content-type", "").lower()
            if response.status_code >= 400:
                raise FetchError(
                    f"El sitio respondio HTTP {response.status_code}",
                    response.status_code,
                )
            raw = response.content
            if len(raw) > MAX_BYTES:
                raw = raw[:MAX_BYTES]
            charset = response.encoding or "utf-8"
            try:
                text = raw.decode(charset, errors="replace")
            except LookupError:
                text = raw.decode("utf-8", errors="replace")
            return FetchResult(
                url=raw_url,
                final_url=str(response.url),
                status_code=response.status_code,
                content_type=content_type,
                text=text,
            )
    raise FetchError("Demasiadas redirecciones")
