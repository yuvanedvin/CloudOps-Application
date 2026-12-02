from fastapi import APIRouter

from app.api.v1 import (
    applications,
    approvals,
    audit,
    auth,
    deployments,
    environments,
    users,
    webhooks,
)

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(applications.router)
api_router.include_router(environments.router)
api_router.include_router(deployments.router)
api_router.include_router(approvals.router)
api_router.include_router(webhooks.router)
api_router.include_router(audit.router)
