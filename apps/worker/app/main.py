from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.core.config import get_settings
from app.routes import analysis, health, root, scoring


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    application = FastAPI(
        title="SmartLead AI Worker",
        description=(
            "Servicio interno de SmartLead AI para recoleccion autorizada, "
            "normalizacion, analisis y procesamiento."
        ),
        version=settings.service_version,
        docs_url="/docs",
        redoc_url=None,
        lifespan=lifespan,
    )
    application.include_router(root.router)
    application.include_router(health.router)
    application.include_router(analysis.router)
    application.include_router(scoring.router)
    return application


app = create_app()
