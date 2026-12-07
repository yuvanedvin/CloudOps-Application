# CloudOps - Developer Guide

| Field | Value |
| --- | --- |
| Status | Draft v0.1 - target workflow |
| Last updated | 2026-12-02 |
| Audience | Contributors to the CloudOps frontend, backend, and infrastructure |
| Prerequisite reading | [Architecture](./ARCHITECTURE.md), [Product vision](../CloudOps.md) |

## 1. Important Context

The repository contains a working Phase 0 scaffold: FastAPI backend, React frontend, PostgreSQL schema and migration, Docker Compose stack, Terraform dev baseline, and GitHub Actions CI. The commands and paths in this guide describe the **current developer workflow**.

Update this guide in the same pull request as any change to setup, commands, environment variables, or repository layout so it never drifts from the implementation.

## 2. Technology Baseline

| Layer | Choice | Notes |
| --- | --- | --- |
| Frontend | React + TypeScript + Vite | SPA served by ECS behind the ALB |
| Routing | React Router | Route-level code splitting |
| Server state | TanStack Query | Recommended; confirm in an ADR |
| Forms | React Hook Form + Zod | Recommended; confirm in an ADR |
| Backend | Python 3.12 (3.10+ supported) + FastAPI | OpenAPI contract generated from code |
| ORM | SQLAlchemy 2.0 | Async or sync session; choose one project-wide |
| Validation | Pydantic v2 | Request and response schemas |
| Migrations | Alembic | Every schema change is a reviewed migration |
| Database | PostgreSQL 16 | RDS in deployed environments, Docker locally |
| Testing | pytest, Vitest, React Testing Library, Playwright | Unit, integration, and end-to-end |
| Infrastructure | Terraform | Remote state in S3 with locking |
| CI/CD | GitHub Actions | OIDC to AWS; no long-lived cloud keys |
| Containers | Docker, Amazon ECR, ECS Fargate | Immutable image tags |

If you change one of these choices, record the decision in `docs/adr/` and update this table.

## 3. Prerequisites

Install and verify:

| Tool | Version | Verify |
| --- | --- | --- |
| Git | 2.40+ | `git --version` |
| Python | 3.12 recommended (3.10+ supported) | `python3 --version` |
| Node.js | 20 LTS | `node --version` |
| npm | 10+ | `npm --version` |
| Docker + Compose | Current | `docker compose version` |
| PostgreSQL client | 16 | `psql --version` |
| Terraform | 1.7+ | `terraform version` |
| AWS CLI | v2 | `aws --version` |
| Make | Current | `make --version` |

Optional: `pre-commit`, `ruff`, `mypy`, `pgAdmin`, `TablePlus`, or any PostgreSQL GUI.

## 4. First-Day Setup

### 4.1 Clone the repository

```bash
git clone https://github.com/yuvanedvin/CloudOps-Application.git
cd CloudOps-Application
```

### 4.2 Create local configuration

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Never commit `.env` files. Use placeholder local values only; real secrets live in AWS Secrets Manager.

### 4.3 Start PostgreSQL

```bash
docker compose -f infra/docker-compose.yml up -d db
docker compose -f infra/docker-compose.yml ps
```

The local database should listen on `localhost:5432`. If that port is already in use, change the host port in the Compose file and update `DATABASE_URL`.

### 4.4 Set up the backend

```bash
cd backend
python3.12 -m venv .venv
source .venv/bin/activate
pip install --upgrade pip
pip install -e ".[dev]"
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

Verify:

```bash
curl http://localhost:8000/health/live
curl http://localhost:8000/health/ready
```

OpenAPI documentation is available at `http://localhost:8000/docs`.

### 4.5 Set up the frontend

In a second terminal:

```bash
cd frontend
npm ci
npm run dev
```

The Vite dev server should proxy `/api` to `http://localhost:8000`, or use `VITE_API_BASE_URL` to point at the backend. Verify the login page loads and a request appears in the backend log.

### 4.6 Run the test suites

```bash
make test
```

Or individually:

```bash
cd backend && pytest
cd frontend && npm run test
```

### 4.7 Optional: run the full stack in containers

```bash
docker compose -f infra/docker-compose.yml up --build
```

Use this when testing container networking, environment variable injection, or the production build. Hot reload is normally faster outside containers.

## 5. Repository Map

```text
backend/app/api/v1/     HTTP routers, one module per resource
backend/app/core/       Settings, security helpers, logging
backend/app/models/     SQLAlchemy persistence models
backend/app/schemas/    Pydantic request/response contracts
backend/app/services/   Business rules and orchestration
backend/app/repositories/ Database queries
backend/alembic/        Schema migrations
backend/tests/          Unit and integration tests

frontend/src/api/       Typed API client and query hooks
frontend/src/features/  Feature modules (auth, applications, deployments, ...)
frontend/src/components/ Shared presentational components
frontend/src/routes/    Route definitions and guards
frontend/src/lib/       Utilities and configuration
frontend/src/types/     Shared TypeScript types

infra/terraform/        AWS infrastructure as code
.github/workflows/      CI and deployment pipelines
docs/                   Architecture, ADRs, and this guide
```

See [ARCHITECTURE.md](./ARCHITECTURE.md) for the full target tree and component responsibilities.

## 6. Environment Variables

### Backend

| Variable | Required | Example | Notes |
| --- | --- | --- | --- |
| `APP_ENV` | Yes | `local` | `local`, `dev`, `staging`, `prod` |
| `DATABASE_URL` | One of this or `DB_*` | `postgresql+psycopg://cloudops:cloudops@localhost:5432/cloudops` | Never log this value |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | One of these or `DATABASE_URL` | `localhost`, `5432`, `cloudops` | Used to build the URL when `DATABASE_URL` is unset |
| `JWT_SECRET` | Local only | `change-me` | In AWS, load from Secrets Manager |
| `JWT_ALGORITHM` | Yes | `HS256` | Or `RS256` with a managed key pair |
| `ALLOW_SELF_REGISTRATION` | No | `false` | Enables public creation of active developer accounts |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Yes | `30` | Keep short |
| `REFRESH_TOKEN_EXPIRE_DAYS` | If refresh tokens | `7` | Rotate on use |
| `GITHUB_WEBHOOK_SECRET` | Yes for webhooks | `change-me` | From Secrets Manager in AWS |
| `CORS_ORIGINS` | Yes | `http://localhost:5173` | Comma-separated allowlist |
| `LOG_LEVEL` | No | `INFO` | `DEBUG` locally only |
| `AWS_REGION` | In AWS | `ap-south-1` | Confirm the chosen region |

### Self-registration

Set `ALLOW_SELF_REGISTRATION=true` in `backend/.env` for a native backend and restart it.
For Docker Compose, run `ALLOW_SELF_REGISTRATION=true make up` from the repository root.
Open `/register` in the frontend, create an account, then sign in.

Anyone who can reach the endpoint while it is enabled can create an active developer account.
The endpoint does not verify email ownership. Keep it disabled on public deployments without
an access gate, and apply rate limits at the proxy when exposing it to untrusted traffic.

### Frontend

| Variable | Required | Example | Notes |
| --- | --- | --- | --- |
| `VITE_API_BASE_URL` | Yes | `http://localhost:8000/api/v1` | Must not contain secrets |
| `VITE_APP_ENV` | No | `local` | Display and analytics only |

Only variables prefixed with `VITE_` are exposed to the browser. Never put a secret in a `VITE_` variable.

## 7. Backend Development

### 7.1 Request flow

```text
Router (HTTP) -> Service (business rules) -> Repository (query) -> Model (table)
```

Keep each layer focused:

- **Router:** parse input, resolve dependencies, call a service, return a response model.
- **Service:** enforce authorization-sensitive rules, state transitions, and audit writes.
- **Repository:** build queries. Do not put HTTP concepts here.
- **Model:** map the database. Do not put request-specific logic here.

### 7.2 Adding an endpoint

1. Define or update the Pydantic request and response schemas in `app/schemas/`.
2. Add the business rule to a service, not the router.
3. Add any query to a repository.
4. Add the router with an explicit response model and status code.
5. Register the router in `app/api/v1/__init__.py` or the main API router.
6. Add an RBAC dependency to every protected route.
7. Write unit tests for the service and integration tests for the route.
8. Update the OpenAPI examples if the contract is non-obvious.
9. Add an audit event if the action changes deployment or security state.

### 7.3 Authorization dependency

Use a single reusable dependency rather than ad-hoc role checks:

```python
from fastapi import Depends, HTTPException, status
from app.core.security import get_current_user

def require_roles(*allowed_roles: str):
    def dependency(user=Depends(get_current_user)):
        if user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient permissions",
            )
        return user

    return dependency
```

Usage:

```python
@router.post(
    "/approvals/{approval_id}/approve",
    dependencies=[Depends(require_roles("ADMIN", "APPROVER"))],
)
def approve(approval_id: UUID, ...):
    ...
```

The exact helper signature may differ, but the pattern must be consistent and tested.

### 7.4 Database rules

- Use UUID primary keys.
- Use timezone-aware UTC timestamps.
- Enforce foreign keys and uniqueness in the database, not only in Python.
- Use `CHECK` constraints or PostgreSQL enums for status and role values.
- Never store plaintext secrets in `environments.config`; store a Secrets Manager ARN or reference.
- Use `SELECT ... FOR UPDATE` or an equivalent guard when two approvers could decide the same request concurrently.
- Prefer soft delete or restricted deletion for applications that have deployment history.

### 7.5 Error handling

- Raise domain-specific exceptions in services and map them to HTTP responses in one place.
- Do not return stack traces or SQL errors to clients.
- Use `401` for missing/invalid credentials, `403` for authenticated but not allowed, `404` for missing resources, and `409` for invalid state transitions.
- Log the exception with a request ID, but never log the JWT, password, or database URL.

## 8. Database Migrations

Every schema change goes through Alembic.

```bash
cd backend
alembic revision --autogenerate -m "add commit_sha to deployments"
# Review the generated file before applying it.
alembic upgrade head
alembic downgrade -1
alembic upgrade head
```

Rules:

1. Review autogenerated migrations; they frequently miss constraints, indexes, and server defaults.
2. Never edit a migration that has already run in a shared environment.
3. Never run manual `ALTER TABLE` statements against staging or production.
4. Include a working downgrade for reversible changes, or document why a change is irreversible.
5. Test migrations against a fresh database and against a copy of the previous schema.
6. Migrations run as a dedicated ECS task before the new service revision starts.
7. Store migrations in source control with the code that depends on them.

Useful checks:

```bash
alembic current
alembic heads
alembic history --verbose
```

## 9. Frontend Development

### 9.1 Feature structure

Organize by feature, not by file type. A feature owns its components, hooks, and tests:

```text
frontend/src/features/deployments/
├── components/
│   ├── DeploymentTable.tsx
│   └── DeploymentStatusBadge.tsx
├── hooks/
│   └── useDeployments.ts
├── api.ts
├── types.ts
└── __tests__/
```

### 9.2 API client

- Keep a single HTTP client with the base URL, JSON headers, and token attachment.
- Handle `401` in one place by clearing the session and redirecting to login.
- Do not duplicate fetch logic across components.
- Types should reflect the OpenAPI contract. Generate them if the team adopts an OpenAPI code generator.

### 9.3 Auth and route guards

- Keep the current user and role in one auth context.
- Guard routes by role for usability, but never rely on the guard for security.
- Hide actions the user cannot perform and show a clear explanation.
- Handle token expiry and refresh without losing in-progress form data where practical.

### 9.4 Forms and validation

- Validate required fields and formats on the client for fast feedback.
- Mirror critical validation on the server.
- Show field-level errors from the API.
- For destructive or production actions, require explicit confirmation and display the target environment and commit.

### 9.5 Testing

- Component tests for status badges, approval controls, and permission-dependent rendering.
- Hook tests for query and mutation behavior.
- End-to-end tests for login, application creation, deployment request, and approval.
- Mock the API at the network boundary, not by mocking internal hooks.

## 10. API Conventions

| Topic | Convention |
| --- | --- |
| Base path | `/api/v1` |
| Auth | `Authorization: Bearer <token>` |
| Content type | `application/json` |
| IDs | UUID strings |
| Timestamps | ISO 8601 UTC, e.g. `2026-12-02T10:15:30Z` |
| Field naming | `snake_case` |
| Pagination | Consistent `limit` + `cursor` or `page` + `page_size` |
| Filtering | Explicit query parameters, validated by Pydantic |
| Errors | Stable problem-details shape |
| Request tracing | `X-Request-ID` response header |

Generate and review the OpenAPI document whenever a route or schema changes. The frontend and backend contracts must not drift silently.

## 11. GitHub Webhook Development

CloudOps receives deployment updates from GitHub Actions.

### 11.1 Required headers

```text
X-GitHub-Event: deployment_status
X-GitHub-Delivery: <unique-delivery-id>
X-Hub-Signature-256: sha256=<hex-digest>
```

### 11.2 Implementation rules

1. Read the **raw** request body before JSON parsing.
2. Compute `HMAC-SHA256(webhook_secret, raw_body)`.
3. Compare using a constant-time function.
4. Reject missing, malformed, or mismatched signatures with `401`.
5. Persist the delivery ID and reject duplicates.
6. Return quickly; move slow work to a background task or queue.
7. Record the event before changing deployment state.
8. Keep the endpoint out of the public browser API contract.

### 11.3 Local testing

Expose the local backend with a tunnel such as `cloudflared` or `ngrok`, then configure a test webhook in a disposable GitHub repository. Alternatively, write an integration test that signs a fixture payload with the local secret. Do not test signature verification by disabling it.

## 12. Testing Strategy

| Level | Scope | Tool | Runs |
| --- | --- | --- | --- |
| Backend unit | Services, state transitions, RBAC helpers | pytest | Every pull request |
| Backend integration | Routers, database, migrations | pytest + PostgreSQL | Every pull request |
| Frontend unit | Components, hooks, guards | Vitest + React Testing Library | Every pull request |
| End-to-end | Login, registry, deployment, approval | Playwright | Pull request and main |
| Infrastructure | Format, validate, plan | Terraform | Every pull request |
| Smoke | Deployed health and login | Script or Playwright | After deployment |

Test requirements:

- A production deployment cannot start without approval.
- A developer cannot approve their own request if that policy is adopted.
- A rejected approval cancels the deployment and is audited.
- A duplicate webhook does not create a duplicate event.
- A user without the required role receives `403`.
- A missing or invalid token receives `401`.
- A deployment cannot move from a terminal state back to `RUNNING`.

Use a disposable schema or container per integration test run. Never point tests at shared staging or production data.

## 13. Git and Review Workflow

### 13.1 Branches

Use short-lived branches from `main`:

```text
feat/production-approval
fix/webhook-signature-check
chore/ci-cache
docs/architecture-baseline
```

### 13.2 Commits

Write imperative, scoped messages:

```text
feat(approvals): require approver role for production decisions
fix(webhooks): reject duplicate delivery ids
docs(architecture): document production approval flow
```

### 13.3 Pull requests

A pull request should be small, focused, and reviewable. Include:

- What changed and why.
- Which user story or issue it addresses.
- Screenshots for UI changes.
- Migration and rollback notes for schema changes.
- Test evidence.
- Security impact, especially for auth, RBAC, webhooks, and secrets.

Required checks before merge:

- Backend lint, type check, and tests.
- Frontend lint, type check, and tests.
- Production build succeeds.
- Terraform format and validate.
- At least one reviewer approval.
- No unresolved review comments.

`main` is protected. Squash merge by default.

## 14. CI/CD Workflow

### 14.1 Pull requests

```text
lint -> typecheck -> unit tests -> integration tests -> build -> terraform validate
```

Failures block merge. Do not bypass checks with an admin merge unless there is an incident and the reason is recorded.

### 14.2 Main branch

```text
build images -> push to ECR -> run migrations -> deploy ECS -> smoke tests
```

### 14.3 Deployment rules

- Use GitHub OIDC to assume a scoped AWS role. Do not store AWS access keys.
- Tag images with the commit SHA. Do not deploy `latest` to production.
- Deploy backend and frontend independently with health checks.
- Run migrations before the new backend revision receives traffic.
- Roll back the ECS service revision if health checks fail.
- Production requires a GitHub Environment approval.
- Record the deployment in CloudOps itself where practical, so the platform dogfoods its own workflow.

### 14.4 Repository secrets and variables

Configure in GitHub Environments, not in committed files:

| Name | Type | Purpose |
| --- | --- | --- |
| `AWS_ROLE_ARN` | Secret | OIDC deployment role |
| `AWS_REGION` | Variable | Target region |
| `ECR_REPOSITORY_BACKEND` | Variable | Backend image repository |
| `ECR_REPOSITORY_FRONTEND` | Variable | Frontend image repository |
| `ECS_CLUSTER` | Variable | ECS cluster name |
| `ECS_SERVICE_BACKEND` | Variable | Backend service name |
| `ECS_SERVICE_FRONTEND` | Variable | Frontend service name |

Application secrets such as `DATABASE_URL` and `GITHUB_WEBHOOK_SECRET` belong in AWS Secrets Manager, not GitHub.

## 15. Local Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| `connection refused` on port 5432 | Database container not running | `docker compose -f infra/docker-compose.yml up -d db` |
| `password authentication failed` | `.env` and Compose credentials differ | Align `DATABASE_URL` with the Compose service |
| CORS error in browser | Origin missing from `CORS_ORIGINS` | Add the exact Vite origin, including port |
| `401` on every request | Expired token, wrong signing key, or missing header | Re-login and compare `JWT_SECRET` |
| `403` for a valid user | Role mismatch or missing RBAC dependency | Check the user role and route dependency |
| `alembic` says multiple heads | Parallel migrations | Merge the heads with a new revision; do not delete history |
| Webhook returns `401` | Wrong secret, modified body, or parsed-before-verify | Verify the raw body and secret |
| Webhook ignored | Duplicate delivery ID | Check the stored delivery IDs |
| Frontend calls `localhost` in a deployed build | `VITE_API_BASE_URL` baked incorrectly | Rebuild with the correct environment value |
| Terraform state lock | Interrupted apply | Confirm no apply is running, then release the lock deliberately |
| ECS task exits immediately | Missing secret or bad task role | Inspect CloudWatch logs and the task stopped reason |

## 16. Security Rules for Contributors

1. Never commit credentials, tokens, private keys, or real customer data.
2. Never log authorization headers, passwords, database URLs, or secret values.
3. Never trust a role or permission sent by the browser; enforce it on the server.
4. Never disable webhook signature verification to make local testing easier.
5. Never expose a secret through a `VITE_` variable.
6. Use parameterized queries through the ORM; never interpolate SQL with user input.
7. Validate and bound every request payload.
8. Write an audit event for deployment, approval, user, and security changes.
9. Keep dependencies patched; review lockfile changes.
10. Report a suspected secret leak immediately and rotate the secret; deleting the commit is not sufficient.

## 17. Definition of Done

A change is done when:

- The acceptance criteria are met and demonstrable.
- Unit and integration tests cover the new behavior.
- Authorization is enforced on the server and tested.
- Audit events are written where required.
- Database changes have a reviewed migration and a tested rollback.
- API changes update the OpenAPI contract and frontend types.
- UI changes handle loading, empty, error, and permission-denied states.
- Logs contain useful context but no sensitive data.
- Documentation and environment variable tables are updated.
- CI is green and the pull request has an approval.

## 18. Onboarding Checklist

- [ ] Clone the repository and create local `.env` files.
- [ ] Start PostgreSQL with Docker Compose.
- [ ] Install backend dependencies and run migrations.
- [ ] Start the backend and confirm `/health/live`, `/health/ready`, and `/docs`.
- [ ] Install frontend dependencies and start Vite.
- [ ] Log in with a seeded local account.
- [ ] Run the full test suite.
- [ ] Read the product vision and architecture document.
- [ ] Review the ERD and raise any schema gaps.
- [ ] Pick a Phase 0 or Phase 1 issue and open a draft pull request.
- [ ] Confirm access to the GitHub repository and the team's communication channel.
- [ ] Request AWS read-only access only if the role requires it.

## 19. Common Commands

These are the current entry points:

```bash
# Repository
make install          # Install backend and frontend dependencies
make up               # Start the full Docker stack
make test             # Run backend and frontend tests
make lint             # Run all linters and format checks
make format           # Apply formatters
make migrate          # Apply Alembic migrations

# Backend
cd backend
source .venv/bin/activate
uvicorn app.main:app --reload --port 8000
pytest
pytest --cov=app
ruff check .
ruff format .
mypy app
alembic upgrade head

# Frontend
cd frontend
npm run dev
npm run build
npm run lint
npm run test
npm run test:e2e

# Infrastructure
cd infra/terraform/envs/dev
terraform init
terraform fmt -check -recursive
terraform validate
terraform plan
```

If a command in this section does not exist, either add the corresponding script or update this guide. Do not leave onboarding commands aspirational.

## 20. Getting Help

- Architecture and data-model questions: read [ARCHITECTURE.md](./ARCHITECTURE.md) and raise a documentation change with the proposed decision.
- Product scope questions: read [CloudOps.md](../CloudOps.md) and confirm with the product owner.
- Security concerns: report privately to the maintainers; do not open a public issue with exploit details.
- Infrastructure access: request through the team's normal access process; never share credentials in chat.
