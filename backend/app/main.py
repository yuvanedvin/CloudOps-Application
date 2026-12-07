import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.health import router as health_router
from app.api.v1.router import api_router
from app.core.config import get_settings
from app.core.exceptions import AppError
from app.core.logging import configure_logging

logger = logging.getLogger(__name__)

API_DESCRIPTION = """
CloudOps is a deployment and environment management API.

It provides application registration, environment configuration, deployment
tracking, production approval, audit history, and authenticated GitHub webhook
ingestion. GitHub Actions remains responsible for the actual build and deploy.
"""

TAGS_METADATA = [
    {"name": "System", "description": "Service metadata and discovery."},
    {"name": "Health", "description": "Liveness and readiness probes."},
    {"name": "Authentication", "description": "Registration, login, and current-user identity."},
    {"name": "Users", "description": "Administrative user management."},
    {"name": "Applications", "description": "Application registry."},
    {"name": "Environments", "description": "Per-application environment configuration."},
    {"name": "Deployments", "description": "Deployment records, history, and events."},
    {"name": "Approvals", "description": "Production deployment approval workflow."},
    {"name": "Webhooks", "description": "Signed machine-to-machine deployment events."},
    {"name": "Audit", "description": "Administrative audit trail."},
]


@asynccontextmanager
async def lifespan(_: FastAPI):
    settings = get_settings()
    logger.info(
        "Starting %s %s in %s mode",
        settings.app_name,
        settings.app_version,
        settings.app_env,
    )
    if settings.is_production and settings.jwt_secret == "local-development-secret-change-me":
        raise RuntimeError("JWT_SECRET must be set to a strong value in production")
    yield
    logger.info("Stopping %s", settings.app_name)


def create_app() -> FastAPI:
    settings = get_settings()
    configure_logging()

    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description=API_DESCRIPTION,
        openapi_url="/openapi.json",
        docs_url="/docs",
        redoc_url="/redoc",
        openapi_tags=TAGS_METADATA,
        contact={
            "name": "CloudOps maintainers",
            "url": "https://github.com/yuvanedvin/CloudOps-Application",
        },
        license_info={"name": "Proprietary"},
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.exception_handler(AppError)
    async def app_error_handler(_: Request, exc: AppError) -> JSONResponse:
        return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})

    @app.exception_handler(RequestValidationError)
    async def request_validation_handler(_: Request, exc: RequestValidationError) -> JSONResponse:
        # Validation errors can otherwise echo submitted credentials.
        detail = [
            {"loc": error["loc"], "msg": error["msg"], "type": error["type"]}
            for error in exc.errors()
        ]
        return JSONResponse(status_code=422, content={"detail": detail})

    @app.get("/", tags=["System"], summary="API information")
    def root() -> dict[str, str]:
        return {
            "name": settings.app_name,
            "version": settings.app_version,
            "environment": settings.app_env,
            "docs": "/docs",
            "health": "/health/live",
            "readiness": "/health/ready",
            "api": settings.api_v1_prefix,
        }

    app.include_router(health_router)
    app.include_router(api_router, prefix=settings.api_v1_prefix)
    return app


app = create_app()
