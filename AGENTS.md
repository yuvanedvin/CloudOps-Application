# AGENTS.md

Guidance for AI coding agents working in the CloudOps repository. Read this file
before making changes, then consult the linked documents when a task touches
architecture, product scope, or review requirements.

CloudOps is a deployment and environment management platform. It records
applications, environments, deployments, approvals, and audit events. GitHub
Actions performs the actual build and deploy; CloudOps gates and reports on it.

## Project architecture

### Repository layout

```text
.
├── backend/                  FastAPI API, SQLAlchemy models, Alembic migrations, pytest
├── frontend/                 React + TypeScript SPA built with Vite
├── infra/                    Docker Compose stack and Terraform dev environment
├── docs/                     Architecture, developer guide, diagrams
├── .github/workflows/ci.yml  CI for backend, migrations, frontend, Terraform
├── CloudOps.md               Product vision, personas, user stories
├── CONTRIBUTING.md           Branch, commit, review, and style conventions
├── Makefile                  Primary developer command entry point
└── README.md                 Setup and command overview
```

Deeper references:

- `docs/ARCHITECTURE.md` - system design, data model, API surface, roadmap.
- `docs/DEVELOPER_GUIDE.md` - onboarding, environment variables, workflows.
- `CONTRIBUTING.md` - branching, commits, code style, review checklist.
- `CloudOps.md` - product scope and acceptance criteria.

### Backend

FastAPI application factory in `backend/app/main.py`. It mounts:

- Health probes at `/health/live` and `/health/ready` (readiness runs `SELECT 1`).
- Versioned API routers under `/api/v1`, registered in `app/api/v1/router.py`.
- OpenAPI docs at `/docs` and `/openapi.json`.

The backend uses a layered structure:

```text
HTTP router -> service -> repository -> SQLAlchemy model -> PostgreSQL
```

- `app/api/` - request parsing, dependencies, status codes, response models.
- `app/services/` - business rules, state transitions, audit writes.
- `app/repositories/` - database queries only.
- `app/models/` - SQLAlchemy persistence models and domain enums.
- `app/schemas/` - Pydantic v2 request/response contracts.
- `app/core/` - settings, JWT/bcrypt helpers, logging, domain exceptions.
- `app/db/` - engine/session, declarative base, demo-user seeding.
- `alembic/` - schema migrations; `tests/` - pytest suite.

Authentication is JWT bearer based. `app/api/deps.py` provides
`get_current_user` and `require_roles(...)`. Roles are `ADMIN`, `DEVELOPER`, and
`APPROVER`. Protected routes must declare an explicit role dependency.

Core domain rules enforced in services:

- Production deployments automatically create a `PENDING` approval.
- A deployment cannot start without approval; rejection cancels it.
- A user cannot approve or reject their own request.
- Terminal deployments cannot be cancelled or moved back to `RUNNING`.
- Deployment, approval, and security actions write audit events.
- GitHub webhooks are HMAC-SHA256 verified against the raw body, deduplicated
  by delivery ID, and are idempotent.

### Frontend

React 19 + TypeScript (strict) + Vite 6 + React Router 7 + TanStack Query 5.
Providers are composed in `src/main.tsx`. Routes live in
`src/routes/AppRoutes.tsx`.

- `src/features/<domain>/` - feature pages, hooks, and feature-specific code
  (`auth`, `applications`, `deployments`, `approvals`, `audit`, `users`).
- `src/components/` - shared layout and UI primitives.
- `src/api/` - typed API modules built on `src/api/client.ts`.
- `src/types/` - shared TypeScript types.
- `src/lib/` - utilities such as formatting.

The API client attaches the bearer token and handles `401` globally by clearing
the session and dispatching `cloudops:unauthorized`. `AuthProvider` restores the
session from `/auth/me` on load. Route guards (`ProtectedRoute`,
`RequireRole`) are usability only; the API remains the authorization authority.

### Infrastructure and CI

- `infra/docker-compose.yml` runs `db` (PostgreSQL 16), `backend`, and
  `frontend` for the full local stack.
- `infra/terraform/envs/dev/` is the current Terraform environment. There are
  no reusable modules yet.
- `.github/workflows/ci.yml` has four jobs: backend lint/types/tests, Alembic
  upgrade/downgrade/re-upgrade on PostgreSQL 16, frontend lint/format/type/
  test/build, and Terraform format/validate.

## Coding conventions

### General

- Keep changes scoped to the task; do not mix unrelated refactors.
- Update the relevant documentation in the same change when commands, layout,
  environment variables, or architecture change.
- Use Conventional Commits (`feat(scope): ...`, `fix(scope): ...`), imperative
  mood, summary under 72 characters.
- Branch from `main` using `feat/`, `fix/`, `chore/`, or `docs/` prefixes.
- Never commit `.env` files, credentials, or secrets. Commit only examples.

### Backend (Python)

- Python 3.10+ supported; CI runs 3.12.
- Ruff for lint and format, line length 100, target `py310`. Lint rules:
  `E`, `F`, `I`, `B`, `UP`, `SIM` (with `B008` ignored).
- mypy runs on `app/`; add type hints to public functions.
- Keep HTTP concerns in routers, business rules in services, and queries in
  repositories. Do not put business rules in routers.
- Use Pydantic schemas at the API boundary; do not expose ORM models directly.
- Raise `AppError` subclasses from `app/core/exceptions.py` so they map to
  consistent HTTP statuses (`401`, `403`, `404`, `409`, `422`).
- Use UUID primary keys and timezone-aware UTC timestamps.
- Add an audit event for deployment, approval, user, and security changes.
- Every protected route needs an explicit role dependency.
- Keep API field names `snake_case`; timestamps are ISO 8601 UTC in JSON.
- Use `limit`/`offset` pagination as existing endpoints do.

### Frontend (TypeScript/React)

- TypeScript strict mode with `noUnusedLocals` and `noUnusedParameters`.
- Prettier: single quotes, print width 100, trailing commas.
- ESLint: recommended TypeScript rules plus React Hooks rules.
- Organize by feature under `src/features/`; shared presentational pieces go in
  `src/components/`.
- Use TanStack Query for server state; keep only UI state local.
- Reuse `apiRequest` and the typed modules in `src/api/`; do not scatter fetch
  logic through components.
- Handle loading, empty, error, and permission-denied states in the UI.
- Label inputs, preserve keyboard navigation, and show visible focus states.
- Never treat a client-side role check as security.

### Database and migrations

- Every schema change includes an Alembic migration.
- Generate with `alembic revision --autogenerate -m "..."`, then review it for
  constraints, indexes, server defaults, and a working downgrade.
- Never edit a migration that has already run in a shared environment.
- Test upgrade and downgrade against PostgreSQL; do not rely on SQLite behavior
  for migration correctness.
- Keep foreign keys, uniqueness, and check constraints in the database.

### Security

- Enforce authorization server-side on every protected action.
- Never log tokens, passwords, database URLs, webhook secrets, or other
  sensitive values.
- Verify GitHub webhooks against the raw request body with a constant-time
  comparison; never disable signature verification for convenience.
- Store deployed secrets in AWS Secrets Manager. Never put secrets in Terraform
  files, images, or `VITE_*` variables.
- Do not weaken CORS, token, or password-handling behavior as a shortcut.

## Development commands

### Prerequisites

Python 3.10+ (3.12 recommended), Node.js 20+, npm 10+, Docker with Compose,
Make, and Terraform 1.7+ for infrastructure work.

### First-time setup

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
make install
```

`make install` creates `backend/.venv`, installs `.[dev]`, and runs `npm ci` in
`frontend/`.

### Run the stack

```bash
make up          # Full Docker stack, builds images
make down        # Stop the stack
```

- Frontend: http://localhost:5173
- API: http://localhost:8000
- API docs: http://localhost:8000/docs

Seeded demo accounts (controlled by `SEED_DEMO_USERS`, created by `make seed`):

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

`APPROVER` is the verification role for production approvals. Account lists are
set with `SEED_ADMIN_EMAILS`, `SEED_DEVELOPER_EMAILS`, and
`SEED_APPROVER_EMAILS` (comma-separated).

### Run without Docker

```bash
make dev-db        # PostgreSQL only
make migrate       # alembic upgrade head
make seed          # create demo users
make dev-backend   # uvicorn with reload on :8000
make dev-frontend  # Vite with HMR on :5173
```

### Quality and validation

```bash
make lint            # backend ruff check + mypy; frontend eslint, prettier check, tsc
make format          # backend ruff format/fix; frontend prettier write
make test            # backend pytest + frontend vitest
make infra-validate  # terraform fmt check, init -backend=false, validate
```

Useful individual commands:

```bash
cd backend
.venv/bin/ruff format --check .
.venv/bin/ruff check .
.venv/bin/ruff check --fix .
.venv/bin/ruff format .
.venv/bin/mypy app
.venv/bin/pytest

cd frontend
npm run lint
npm run format:check
npm run format
npm run typecheck
npm run test
npm run build
```

### Database and migrations

```bash
cd backend
.venv/bin/alembic upgrade head
.venv/bin/alembic downgrade -1
.venv/bin/alembic revision --autogenerate -m "describe change"
.venv/bin/alembic current
.venv/bin/alembic heads
```

### Infrastructure

```bash
make infra-fmt
make infra-validate
terraform -chdir=infra/terraform/envs/dev plan
```

## Testing instructions

### Quick run

```bash
make test
# or separately
make test-backend
make test-frontend
```

### Backend tests

- Framework: pytest with FastAPI `TestClient`.
- Location: `backend/tests/` (`test_auth.py`, `test_applications.py`,
  `test_deployments.py`, `test_health.py`).
- `tests/conftest.py` overrides `get_db` with an in-memory SQLite engine and an
  autouse fixture recreates all tables per test.
- Reusable fixtures: `client`, `seeded_users`, `admin_headers`,
  `developer_headers`, `approver_headers`, and `login_headers`.
- The suite tests routers, authorization, deployment/approval rules, and health
  behavior. SQLite is fine for these tests but not proof that migrations work on
  PostgreSQL.

```bash
cd backend
.venv/bin/pytest                                  # full suite
.venv/bin/pytest tests/test_auth.py               # one file
.venv/bin/pytest tests/test_auth.py::test_login   # one test
```

### Frontend tests

- Framework: Vitest with jsdom and React Testing Library.
- Config: `frontend/vite.config.ts`; setup file `src/test/setup.ts`.
- Place tests next to the code as `*.test.tsx` / `*.test.ts` (for example
  `src/components/ui/StatusBadge.test.tsx`).

```bash
cd frontend
npm run test                                   # single run
npm run test:watch                             # watch mode
npm run test -- src/components/ui/StatusBadge.test.tsx
```

### CI parity

Before finishing a change, run the checks CI runs:

```bash
cd backend
.venv/bin/ruff format --check .
.venv/bin/ruff check .
.venv/bin/mypy app
.venv/bin/pytest

cd ../frontend
npm run lint
npm run format:check
npm run typecheck
npm run test
npm run build
```

For schema changes, also verify migrations against PostgreSQL 16:

```bash
cd backend
DATABASE_URL=postgresql+psycopg://cloudops:cloudops@localhost:5432/cloudops \
  .venv/bin/alembic upgrade head
DATABASE_URL=postgresql+psycopg://cloudops:cloudops@localhost:5432/cloudops \
  .venv/bin/alembic downgrade base
DATABASE_URL=postgresql+psycopg://cloudops:cloudops@localhost:5432/cloudops \
  .venv/bin/alembic upgrade head
```

### Behavior that must stay covered

- Missing or invalid credentials return `401`; insufficient role returns `403`.
- Production deployments require an approval before running.
- A user cannot approve or reject their own request.
- Rejection records a reason and cancels the deployment.
- Duplicate webhook deliveries do not create duplicate events.
- Terminal deployments cannot transition back to an active state.
- Health readiness returns `503` when the database is unavailable.

### Definition of done

- Acceptance criteria met and demonstrable.
- Tests cover new behavior, including authorization paths.
- Audit events written where required.
- Schema changes have a reviewed migration and tested rollback.
- API changes update the OpenAPI contract and frontend types.
- UI handles loading, empty, error, and permission-denied states.
- Logs contain context but no sensitive data.
- `make lint`, `make test`, and `make infra-validate` pass as applicable.
