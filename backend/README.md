# CloudOps Backend

FastAPI service for the CloudOps deployment and environment management platform.

- Application factory: `app/main.py`
- Settings: `app/core/config.py` (environment variables / `.env`)
- API routers: `app/api/v1/`
- Health probes: `GET /health/live`, `GET /health/ready`
- Migrations: `alembic/`
- Tests: `tests/`

See the repository [README](../README.md) and [developer guide](../docs/DEVELOPER_GUIDE.md) for setup and workflow.
