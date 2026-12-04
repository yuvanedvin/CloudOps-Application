# CloudOps

CloudOps is a deployment and environment management platform. It gives a team one place to register applications, configure environments, track deployments, and require approval before production releases. GitHub Actions performs the actual build and deploy; CloudOps records, gates, and reports on it.

> **Status:** Phase 0 scaffold. The backend, frontend, database schema, local stack, and CI baseline are in place. The product features are being built incrementally against the roadmap in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Stack

| Layer | Technology |
| --- | --- |
| Frontend | React, TypeScript, Vite, React Router, TanStack Query |
| Backend | Python, FastAPI, SQLAlchemy 2.0, Alembic, Pydantic v2 |
| Database | PostgreSQL 16 |
| Local runtime | Docker Compose |
| Cloud runtime | AWS ECS Fargate, ALB, RDS, Secrets Manager, CloudWatch |
| Infrastructure | Terraform |
| CI | GitHub Actions |

## Repository Layout

```text
.
├── backend/                  FastAPI application, migrations, tests
├── frontend/                 React SPA
├── infra/                    Docker Compose and Terraform dev baseline
├── docs/                     Architecture and developer guide
├── .github/                  GitHub Actions CI and pull request template
├── CloudOps.md               Product vision and user stories
├── CONTRIBUTING.md           Branch, commit, and review conventions
├── Makefile                  Common developer commands
└── README.md
```

## Quick Start

### Prerequisites

- Python 3.10+
- Node.js 20+
- Docker and Docker Compose
- Make

### 1. Configure local environment

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

### 2. Run the full stack in Docker

```bash
make up
```

The frontend is available at <http://localhost:5173> and the API at <http://localhost:8000>. API documentation is at <http://localhost:8000/docs>.

The Docker stack does not seed demo users on startup. After `make up`, run:

```bash
make seed
```

`make seed` uses `backend/.venv` when it exists; otherwise it runs a one-off
container against the Compose database. Seeding is restricted to `APP_ENV=local`
and can be disabled with `SEED_DEMO_USERS=false`. The account lists are
configurable with `SEED_ADMIN_EMAILS`, `SEED_DEVELOPER_EMAILS`, and
`SEED_APPROVER_EMAILS` (comma-separated).

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@cloudops.dev` | `ChangeMe123!` |
| Admin | `admin2@cloudops.dev` | `ChangeMe123!` |
| Developer | `developer@cloudops.dev` | `ChangeMe123!` |
| Developer | `developer2@cloudops.dev` | `ChangeMe123!` |
| Developer | `developer3@cloudops.dev` | `ChangeMe123!` |
| Approver | `approver@cloudops.dev` | `ChangeMe123!` |
| Approver | `approver2@cloudops.dev` | `ChangeMe123!` |
| Approver | `approver3@cloudops.dev` | `ChangeMe123!` |
| Approver | `approver4@cloudops.dev` | `ChangeMe123!` |
| Approver | `approver5@cloudops.dev` | `ChangeMe123!` |

`APPROVER` is CloudOps's verification role: it approves or rejects production
deployments. Demo users are created only by the explicit `make seed` command.

### 3. Verify the API

```bash
curl http://localhost:8000/health/live
curl http://localhost:8000/health/ready
```

`GET /health/live` returns:

```json
{"status": "alive"}
```

`GET /health/ready` returns:

```json
{"status": "ready", "checks": {"database": "ok"}}
```

`/health/live` reports that the process is running and never depends on external services. `/health/ready` runs `SELECT 1` against PostgreSQL and returns `503` with `{"status": "not_ready", "checks": {"database": "unavailable"}}` when the database is unreachable.

### 4. Run without Docker

```bash
make install
make dev-db
make migrate
make seed
make dev-backend
```

In a second terminal:

```bash
make dev-frontend
```

## Common Commands

```bash
make install        # Install backend and frontend dependencies
make up             # Start the full Docker stack
make down           # Stop the Docker stack
make dev-db         # Start only PostgreSQL
make dev-backend    # Run FastAPI with reload
make dev-frontend   # Run Vite with HMR
make migrate        # Apply Alembic migrations
make seed           # Create demo users
make test           # Run backend and frontend tests
make lint           # Run all linters and type checks
make format         # Apply Python and frontend formatting
make infra-validate # Terraform format check and validate
```

## Validation

CI runs on every pull request and covers:

- Backend formatting, linting, type checking, and pytest.
- Alembic upgrade, downgrade, and re-upgrade against PostgreSQL 16.
- Frontend linting, formatting, type checking, Vitest, and production build.
- Terraform formatting and validation.

Run the same checks locally with `make lint`, `make test`, and `make infra-validate`.

## Documentation

- [Product vision and user stories](CloudOps.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Developer guide](docs/DEVELOPER_GUIDE.md)
- [Contributing and conventions](CONTRIBUTING.md)
- [Architecture diagram](docs/CloudOps%20Architecture%20Diagram.webp)
- [Database ERD](docs/Deployment%20Management%20System%20ERD.webp)

## Security

Do not commit secrets. Local development uses placeholder values in `.env` files; deployed environments load secrets from AWS Secrets Manager. Report suspected leaks privately to the maintainers.
