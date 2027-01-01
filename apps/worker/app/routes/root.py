from fastapi import APIRouter

from app.core.config import get_settings
from app.schemas.health import ServiceInfo

router = APIRouter(tags=["system"])


@router.get("/", response_model=ServiceInfo, summary="Informacion del servicio")
async def get_info() -> ServiceInfo:
    settings = get_settings()
    return ServiceInfo(
        name=settings.service_name,
        version=settings.service_version,
        description="Servicio Python de SmartLead AI (procesamiento y analisis)",
        docs="/docs",
        health="/health",
    )
