# CloudOps - Repository and System Architecture

| Field | Value |
| --- | --- |
| Status | Draft v0.1 - design baseline with Phase 0 scaffold |
| Last updated | 2026-12-02 |
| Source material | `CloudOps.md`, `docs/CloudOps Architecture Diagram.webp`, `docs/Deployment Management System ERD.webp` |
| Repository state | Phase 0 scaffold implemented; product phases continue against this baseline |

## 1. Purpose

This document describes the intended architecture of CloudOps and the target structure of this repository. It translates the product requirements and the two design diagrams into an implementation-oriented reference for developers.

The Phase 0 scaffold now implements the structural decisions below. Product features are added incrementally against the roadmap, and the design remains subject to the open decisions in Section 15. The diagrams remain the visual source of truth; this document is the textual companion.

## 2. Current Repository State

The repository contains a working Phase 0 baseline:

| Path | Purpose | State |
| --- | --- | --- |
| `CloudOps.md` | Product vision, personas, user stories, MVP scope | Complete |
| `docs/CloudOps Architecture Diagram.webp` | AWS deployment and data-flow diagram | Complete |
| `docs/Deployment Management System ERD.webp` | Entity-relationship diagram | Complete |
| `docs/ARCHITECTURE.md` | This architecture baseline | Current |
| `docs/DEVELOPER_GUIDE.md` | Developer onboarding and workflow guide | Current |
| `backend/` | FastAPI app, SQLAlchemy models, services, Alembic migration, tests | Scaffold complete |
| `frontend/` | React + Vite + TypeScript SPA with auth, dashboard, and admin views | Scaffold complete |
| `infra/` | Docker Compose stack and Terraform dev baseline | Scaffold complete |
| `.github/workflows/ci.yml` | Backend, migration, frontend, and Terraform checks | Complete |

The local stack starts with `make up`. The API exposes `GET /health/live` for liveness and `GET /health/ready` for readiness; readiness verifies PostgreSQL with `SELECT 1` and returns `503` when the database is unavailable. The initial Alembic migration creates the full Phase 0 schema. Product features (approval edge cases, webhook hardening, ECS/RDS/ALB modules) continue in later phases.

## 3. Product Scope Summary

CloudOps is a deployment and environment management platform. It lets a team:

- Register applications and associate them with Git repositories.
- Configure development, staging, and production environments.
- Record deployments and their status.
- Require approval before a production deployment proceeds.
- Review deployment history and audit events.
- Receive deployment updates from GitHub Actions through authenticated webhooks.

CloudOps does **not** build or execute application deployments. GitHub Actions remains responsible for the actual build and deploy. CloudOps owns the deployment record, approval gate, and visibility.

Out of scope for the MVP: multi-tenancy, billing, Kubernetes orchestration, automatic cloud resource discovery, and direct deployment execution from CloudOps.

## 4. System Context

```mermaid
flowchart TB
    Users[Admin / Developer / Approver] -->|HTTPS| ALB[Application Load Balancer]

    subgraph AWS[AWS Cloud - Production]
        ALB --> FE[Frontend<br/>React + Vite<br/>ECS Fargate]
        ALB -->|/api/*| BE[Backend API<br/>FastAPI<br/>ECS Fargate]
        BE --> DB[(PostgreSQL<br/>Amazon RDS)]
        BE --> Secrets[AWS Secrets Manager]
        BE --> Logs[CloudWatch]
        BE --> Storage[S3]
        BE --> IAM[IAM]
    end

    GitHub[GitHub repositories] --> Actions[GitHub Actions]
    Actions -->|build and deploy platform| FE
    Actions -->|build and deploy platform| BE
    Actions -->|signed deployment webhook| ALB
```

Two pipelines must not be conflated:

1. **The CloudOps platform pipeline** builds and deploys the CloudOps frontend and backend to ECS.
2. **Registered application pipelines** belong to the applications tracked by CloudOps. Those workflows call CloudOps webhooks and read the approval state, but still perform the actual deployment themselves.

The architecture diagram primarily depicts the first pipeline while also showing the deployment-event webhook path used by the second.

### 4.1 Actors

| Actor | Description | Primary needs |
| --- | --- | --- |
| Admin | Platform administrator | User and role management, application visibility, audit review |
| Developer | Application owner or team member | Register applications, configure environments, track and request deployments |
| Approver | Release reviewer | Review and approve or reject production deployment requests |
| GitHub Actions | Machine caller | Report deployment events, check approval state |

### 4.2 Trust boundaries

The architecture diagram defines four trust boundaries:

| Boundary | Contents | Rule |
| --- | --- | --- |
| Client trust | User browser, JWT token | All traffic over HTTPS; no trusted business logic in the browser |
| Application trust | React frontend, FastAPI backend | Every API request authenticated and authorized server-side |
| Database trust | PostgreSQL | Reachable only from the backend; credentials never leave Secrets Manager |
| AWS cloud / infrastructure | ALB, ECS, RDS, S3, IAM, CloudWatch | Least-privilege IAM; private networking for data services |

GitHub Actions is an external machine identity. It must never be trusted implicitly; webhook payloads must be signature-verified and API calls must use a scoped credential.

## 5. Component Architecture

| Component | Technology | Responsibility |
| --- | --- | --- |
| Web client | React + Vite, TypeScript | Dashboard, forms, role-aware navigation, API calls with JWT |
| API | FastAPI, Python | Authentication, RBAC, business rules, approval workflow, webhook handling |
| Database | PostgreSQL on Amazon RDS | Users, applications, environments, deployments, approvals, events, audit records |
| Load balancer | AWS ALB | HTTPS termination and routing to frontend/backend target groups |
| Compute | AWS ECS Fargate | Runs frontend and backend containers without server management |
| Image registry | Amazon ECR | Stores versioned container images (inferred; not shown in the diagram) |
| CI/CD | GitHub Actions | Lint, test, build, push images, deploy ECS services, run migrations |
| Secrets | AWS Secrets Manager | DB credentials, JWT signing key, GitHub webhook secret, other secrets |
| Monitoring | Amazon CloudWatch | Logs, metrics, alarms, dashboards |
| Object storage | Amazon S3 | Terraform remote state and static assets |
| Access control | AWS IAM | Task roles, deployment roles, least-privilege access |
| Infrastructure as code | Terraform | Reproducible VPC, ECS, RDS, ALB, S3, IAM, monitoring |

### 5.1 Why a single-page app plus API

The React SPA and FastAPI backend are deployed independently behind one ALB. This keeps UI release cadence separate from API release cadence and allows the API to be consumed later by automation or additional clients.

### 5.2 Backend layering

The backend should use a layered structure so that HTTP handling, business rules, and persistence remain testable and replaceable:

```
HTTP router -> service -> repository -> SQLAlchemy model -> PostgreSQL
```

- Routers handle request parsing, dependencies, status codes, and response models.
- Services own business rules such as approval eligibility and state transitions.
- Repositories own database queries.
- Models define persistence; Pydantic schemas define API contracts.

Business rules must not live in routers or React components.

### 5.3 Frontend structure

The frontend should be feature-oriented rather than type-oriented:

- `features/auth`, `features/applications`, `features/environments`, `features/deployments`, `features/approvals`, `features/audit`
- Shared API client, auth context, route guards, layout, and UI primitives
- Server state managed through a query library; local UI state kept local

Authorization in the UI is a convenience only. Every protected action must be re-checked by the API.

## 6. Key Flows

### 6.1 Authentication

1. The user submits credentials to `POST /api/v1/auth/login` over HTTPS.
2. FastAPI verifies the password hash.
3. FastAPI issues a signed, short-lived JWT containing at least `sub`, `role`, `iat`, and `exp`.
4. The browser stores the token and sends it as `Authorization: Bearer <token>` on subsequent requests.
5. FastAPI validates signature and expiry, then enforces role-based access control.

The diagram shows the token stored in the browser. Prefer an `HttpOnly`, `Secure`, `SameSite` cookie or short-lived in-memory access token plus refresh token. `localStorage` is the least desirable option because any XSS becomes token theft. See Open Decision 2.

### 6.2 Standard API request

1. React calls the API through the ALB.
2. FastAPI validates the JWT and loads the current user.
3. The RBAC dependency checks the required permission.
4. The service layer executes the operation and writes an audit event where required.
5. The API returns a typed JSON response.

### 6.3 Production deployment approval

```mermaid
sequenceDiagram
    autonumber
    participant Dev as Developer
    participant FE as React UI
    participant API as FastAPI
    participant DB as PostgreSQL
    participant Reviewer as Approver / Admin
    participant GH as GitHub Actions

    Dev->>FE: Request production deployment
    FE->>API: POST /api/v1/deployments
    API->>DB: Create deployment (PENDING) + approval (PENDING)
    API->>DB: Write audit event
    Reviewer->>FE: Review request
    FE->>API: POST /api/v1/approvals/{id}/approve
    API->>DB: Approval APPROVED + audit event
    GH->>API: Check approval / report deployment start
    API->>DB: Deployment RUNNING
    GH->>API: Signed webhook - completed
    API->>DB: Deployment SUCCEEDED or FAILED
```

Rules:

- A production deployment may not transition to `RUNNING` until an authorized approval exists.
- A rejection is recorded with a reason and the deployment is cancelled.
- One approval is sufficient for the MVP, unless the team chooses a stricter policy.
- The approver identity and decision time are persisted.
- Every approval and status change writes an audit event.

### 6.4 Deployment events from GitHub Actions

1. A workflow in a registered application repository completes a build or deploy step.
2. It calls `POST /api/v1/webhooks/github` with a JSON payload and an HMAC signature.
3. FastAPI verifies the signature against the secret from Secrets Manager using a constant-time comparison.
4. The event is deduplicated by delivery ID and recorded as a `deployment_event`.
5. The parent deployment status is updated according to the event type.
6. A failure or timeout raises a CloudWatch alarm.

Webhook handlers must be idempotent, must validate the raw request body before parsing, and must reject unsigned or stale requests.

## 7. Data Architecture

### 7.1 Entity-relationship model

The following diagram reconstructs the ERD from `docs/Deployment Management System ERD.webp`.

```mermaid
erDiagram
    USER ||--o{ APPLICATION : owns
    USER ||--o{ APPROVAL : decides
    USER ||--o{ AUDIT_EVENT : performs
    APPLICATION ||--o{ ENVIRONMENT : has
    APPLICATION ||--o{ DEPLOYMENT : has
    ENVIRONMENT ||--o{ DEPLOYMENT : targets
    DEPLOYMENT ||--o{ APPROVAL : requires
    DEPLOYMENT ||--o{ DEPLOYMENT_EVENT : emits

    USER {
        uuid id PK
        varchar name
        varchar email UK
        varchar password_hash
        varchar role
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }
    APPLICATION {
        uuid id PK
        varchar name
        varchar description
        varchar repo_url
        uuid owner_id FK
        timestamp created_at
        timestamp updated_at
    }
    ENVIRONMENT {
        uuid id PK
        uuid application_id FK
        varchar name
        varchar type
        json config
        timestamp created_at
        timestamp updated_at
    }
    DEPLOYMENT {
        uuid id PK
        uuid application_id FK
        uuid environment_id FK
        uuid requested_by_id FK
        varchar commit_sha
        varchar status
        timestamp started_at
        timestamp completed_at
    }
    APPROVAL {
        uuid id PK
        uuid deployment_id FK
        uuid requested_by_id FK
        uuid approver_id FK
        varchar status
        text comments
        timestamp requested_at
        timestamp approved_at
    }
    DEPLOYMENT_EVENT {
        uuid id PK
        uuid deployment_id FK
        varchar type
        text message
        timestamp occurred_at
        varchar delivery_id UK
    }
    AUDIT_EVENT {
        uuid id PK
        uuid user_id FK
        varchar action
        varchar entity_type
        uuid entity_id
        timestamp timestamp
        json details
    }
```

### 7.2 Entity details

Table names should be plural in PostgreSQL even though the ERD uses singular entity names.

#### users

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | UUID | PK | Generated by the application |
| name | VARCHAR(100) | NOT NULL | Display name |
| email | VARCHAR(255) | UNIQUE, NOT NULL | Login identifier; stored normalized lowercase |
| password_hash | VARCHAR(255) | NOT NULL | bcrypt hash; never a plaintext password |
| role | VARCHAR(20) | NOT NULL | `ADMIN`, `DEVELOPER`, `APPROVER` |
| is_active | BOOLEAN | NOT NULL | Inactive users cannot authenticate |
| created_at | TIMESTAMP | NOT NULL | UTC |
| updated_at | TIMESTAMP | NOT NULL | UTC |

#### applications

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | UUID | PK | |
| name | VARCHAR(100) | NOT NULL | Consider unique per owner |
| description | VARCHAR(255) | NULL | |
| repo_url | VARCHAR(255) | NULL | Git repository URL |
| owner_id | UUID | FK -> users.id | One user owns many applications |
| created_at | TIMESTAMP | NOT NULL | UTC |
| updated_at | TIMESTAMP | NOT NULL | UTC |

#### environments

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | UUID | PK | |
| application_id | UUID | FK -> applications.id | |
| name | VARCHAR(50) | NOT NULL | Unique with `application_id` |
| type | VARCHAR(20) | NOT NULL | `DEVELOPMENT`, `STAGING`, `PRODUCTION` |
| config | JSON | NULL | Non-secret configuration; secret references only |
| created_at | TIMESTAMP | NOT NULL | UTC |
| updated_at | TIMESTAMP | NOT NULL | UTC |

The `type` column makes the production approval gate deterministic; a free-text environment name alone would be unsafe.

#### deployments

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | UUID | PK | |
| application_id | UUID | FK -> applications.id | |
| environment_id | UUID | FK -> environments.id | |
| requested_by_id | UUID | FK -> users.id | User who created the request |
| commit_sha | VARCHAR(64) | NOT NULL | Git commit being deployed |
| status | VARCHAR(20) | NOT NULL | `PENDING`, `RUNNING`, `SUCCEEDED`, `FAILED`, `CANCELLED` |
| created_at | TIMESTAMP | NOT NULL | UTC |
| started_at | TIMESTAMP | NULL | Set when the deployment starts |
| completed_at | TIMESTAMP | NULL | Set on terminal state |

#### approvals

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | UUID | PK | |
| deployment_id | UUID | FK -> deployments.id | |
| requested_by_id | UUID | FK -> users.id | User who requested the deployment |
| approver_id | UUID | FK -> users.id, NULL | Reviewer who decided |
| status | VARCHAR(20) | NOT NULL | `PENDING`, `APPROVED`, `REJECTED` |
| comments | TEXT | NULL | Decision context; recommended for rejection |
| requested_at | TIMESTAMP | NOT NULL | Request timestamp |
| approved_at | TIMESTAMP | NULL | Decision timestamp |

The scaffold adds `requested_by_id` and `requested_at` so the request is attributable. The API prevents any user from approving or rejecting their own request.

#### deployment_events

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | UUID | PK | |
| deployment_id | UUID | FK -> deployments.id | |
| type | VARCHAR(20) | NOT NULL | `STARTED`, `SUCCEEDED`, `FAILED`, `CANCELLED`, `LOG` |
| message | TEXT | NULL | Human-readable detail |
| occurred_at | TIMESTAMP | NOT NULL | UTC |
| delivery_id | VARCHAR(100) | UNIQUE, NULL | GitHub delivery ID for idempotency |

#### audit_events

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | UUID | PK | |
| user_id | UUID | FK -> users.id | Actor; nullable for system actions |
| action | VARCHAR(50) | NOT NULL | e.g. `LOGIN`, `CREATE`, `UPDATE`, `APPROVE`, `REJECT` |
| entity_type | VARCHAR(50) | NOT NULL | Target entity name |
| entity_id | UUID | NOT NULL | Target identifier; intentionally not an FK because it is polymorphic |
| timestamp | TIMESTAMP | NOT NULL | Prefer `occurred_at` |
| details | JSON | NULL | Before/after values or contextual metadata |

Audit records are append-only. Application users must not be able to update or delete them.

### 7.3 Status model

Deployment states from the ERD:

```text
PENDING -> RUNNING -> SUCCEEDED
                   -> FAILED
PENDING -> CANCELLED
RUNNING -> CANCELLED
```

Approval states:

```text
PENDING -> APPROVED
        -> REJECTED
```

A production deployment remains in `PENDING` while its approval is `PENDING`. If the approval is rejected, the deployment moves to `CANCELLED`. Only an `APPROVED` production deployment may move to `RUNNING`.

### 7.4 Business rules

1. Every primary key is a UUID.
2. Foreign keys are enforced by the database.
3. Only `ADMIN` and `APPROVER` users may approve a production deployment. See Open Decision 1 for the `DevOps` label conflict.
4. At least one valid approval is required before a production deployment starts.
5. An unapproved or rejected request is never treated as approved.
6. Deployment and approval timestamps are stored in UTC.
7. All user and system actions that affect deployments or security are audited.
8. Sensitive values are stored as references to Secrets Manager, never as plaintext in `environments.config`.
9. A user cannot approve or reject a production request they created.

### 7.5 Recommended indexes

- `users(email)` unique.
- `applications(owner_id)`.
- `environments(application_id)` and unique `(application_id, name)`.
- `deployments(application_id, started_at DESC)`.
- `deployments(environment_id, status)`.
- `approvals(deployment_id, status)` and `approvals(approver_id)`.
- `deployment_events(deployment_id, timestamp)`.
- `audit_events(timestamp DESC)`, `audit_events(entity_type, entity_id)`, and `audit_events(user_id)`.

## 8. Security Architecture

| Control | Design |
| --- | --- |
| Transport | HTTPS everywhere; TLS terminated at the ALB |
| Authentication | JWT bearer tokens issued by FastAPI after password verification |
| Password storage | Argon2id or bcrypt with per-password salt; never reversible encryption |
| Authorization | Server-side RBAC dependency on every protected route |
| Webhook authenticity | HMAC-SHA256 signature verification with the shared secret |
| Secret storage | AWS Secrets Manager; no secrets in source control, images, or Terraform state output |
| Database access | Private subnets, security group restricted to the backend tasks |
| IAM | Separate least-privilege task execution and task roles |
| CORS | Explicit frontend origin allowlist |
| Input validation | Pydantic schemas; parameterized queries through the ORM |
| Rate limiting | Login and webhook endpoints at minimum |
| Audit | Append-only audit events with actor, action, target, and timestamp |
| Logging | Structured logs with request IDs; never log tokens, passwords, or secrets |

### 8.1 Proposed role matrix

This matrix reconciles the personas in `CloudOps.md` with the ERD. Confirm it before implementation.

| Capability | Admin | Developer | Approver |
| --- | --- | --- | --- |
| Manage users and roles | Yes | No | No |
| View all applications | Yes | Own/team applications | Read-only |
| Create/update applications | Yes | Yes | No |
| Configure environments | Yes | Development/staging | No |
| Create deployment records | Yes | Yes | No |
| View deployment history | Yes | Yes | Yes |
| Request production deployment | Yes | Yes | No |
| Approve/reject production deployment | Yes | No | Yes |
| View audit events | Yes | No | No |

### 8.2 Security decisions

Resolved for the scaffold: no user may approve or reject their own production request, and one approval is sufficient for a production deployment.

Open:

- Token storage: `HttpOnly` cookie versus in-memory access token plus refresh token.
- Session revocation strategy for compromised tokens.
- WAF and rate-limit thresholds at the ALB/API layer.

## 9. Target Repository Structure

The project should be a monorepo with independently deployable frontend, backend, and infrastructure.

```text
cloudops-application/
├── .github/
│   └── workflows/
│       ├── ci.yml
│       ├── deploy-backend.yml
│       ├── deploy-frontend.yml
│       └── terraform.yml
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── core/
│   │   │   ├── config.py
│   │   │   ├── security.py
│   │   │   └── logging.py
│   │   ├── api/
│   │   │   ├── deps.py
│   │   │   └── v1/
│   │   │       ├── auth.py
│   │   │       ├── users.py
│   │   │       ├── applications.py
│   │   │       ├── environments.py
│   │   │       ├── deployments.py
│   │   │       ├── approvals.py
│   │   │       ├── webhooks.py
│   │   │       ├── audit.py
│   │   │       └── health.py
│   │   ├── models/
│   │   ├── schemas/
│   │   ├── services/
│   │   ├── repositories/
│   │   └── db/
│   │       ├── session.py
│   │       └── base.py
│   ├── alembic/
│   │   └── versions/
│   ├── tests/
│   │   ├── unit/
│   │   ├── integration/
│   │   └── conftest.py
│   ├── Dockerfile
│   ├── pyproject.toml
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   ├── components/
│   │   ├── features/
│   │   │   ├── auth/
│   │   │   ├── applications/
│   │   │   ├── environments/
│   │   │   ├── deployments/
│   │   │   ├── approvals/
│   │   │   └── audit/
│   │   ├── hooks/
│   │   ├── lib/
│   │   ├── pages/
│   │   ├── routes/
│   │   ├── types/
│   │   └── main.tsx
│   ├── tests/
│   ├── Dockerfile
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.ts
├── infra/
│   ├── terraform/
│   │   ├── modules/
│   │   │   ├── network/
│   │   │   ├── ecs/
│   │   │   ├── rds/
│   │   │   ├── alb/
│   │   │   ├── secrets/
│   │   │   ├── observability/
│   │   │   └── iam/
│   │   └── envs/
│   │       ├── dev/
│   │       ├── staging/
│   │       └── prod/
│   └── docker-compose.yml
├── docs/
│   ├── ARCHITECTURE.md
│   ├── DEVELOPER_GUIDE.md
│   └── adr/
├── scripts/
├── .editorconfig
├── .gitignore
├── Makefile
└── README.md
```

### 9.1 Ownership boundaries

| Path | Owns | Must not contain |
| --- | --- | --- |
| `frontend/` | UI, routing, client-side validation | Business-critical authorization or secrets |
| `backend/` | API contract, authorization, business rules, persistence | Environment-specific secrets |
| `infra/` | Cloud resources and deployment topology | Application logic |
| `.github/workflows/` | Validation and delivery automation | Long-lived credentials |
| `docs/` | Design decisions and operating guidance | Generated API docs that drift from code |

## 10. API Surface

All endpoints are versioned under `/api/v1`. FastAPI will generate OpenAPI documentation at `/docs` and `/openapi.json`.

The following routes are implemented in the Phase 0 scaffold. Paths are relative to `/api/v1` unless noted.

| Area | Method and path | Access |
| --- | --- | --- |
| Auth | `POST /auth/login` | Public |
| Auth | `POST /auth/register` | Public when `ALLOW_SELF_REGISTRATION=true` |
| Auth | `GET /auth/me` | Authenticated |
| Auth | `PATCH /auth/me` | Authenticated, own display name only |
| Users | `GET/POST /users` | Admin |
| Users | `GET/PATCH /users/{id}` | Admin |
| Applications | `GET/POST /applications` | Admin, Developer |
| Applications | `GET/PATCH/DELETE /applications/{id}` | Owner, Admin |
| Environments | `GET/POST /applications/{id}/environments` | Admin, Developer |
| Environments | `PATCH/DELETE /environments/{id}` | Admin, Developer |
| Deployments | `GET /deployments` | Authenticated, filtered |
| Deployments | `POST /deployments` | Admin, Developer |
| Deployments | `GET /deployments/{id}` | Authenticated |
| Deployments | `GET /deployments/{id}/events` | Authenticated |
| Deployments | `POST /deployments/{id}/cancel` | Admin, Developer |
| Approvals | `GET /approvals?status=PENDING` | Approver, Admin |
| Approvals | `POST /approvals/{id}/approve` | Approver, Admin |
| Approvals | `POST /approvals/{id}/reject` | Approver, Admin |
| Webhooks | `POST /webhooks/github` | GitHub signature |
| Audit | `GET /audit-events` | Admin |
| Health | `GET /health/live`, `GET /health/ready` | Internal |

Production approvals are created automatically when a deployment targets an environment whose type is `PRODUCTION`; there is no separate create-approval endpoint. Refresh tokens, user deletion, and deployment execution endpoints remain future work.

### 10.1 API conventions

- JSON request and response bodies.
- UUID strings for identifiers.
- ISO 8601 UTC timestamps.
- Snake_case field names in both API and database; the frontend maps to its own view types if needed.
- Pagination via `limit` and `cursor`, or `page` and `page_size`; choose one and apply consistently.
- Validation errors return `422`; authentication failures `401`; authorization failures `403`; missing resources `404`; conflicts `409`.
- Use a stable error shape, ideally RFC 7807 problem details:

```json
{
  "type": "https://cloudops.example/errors/approval-required",
  "title": "Approval required",
  "status": 409,
  "detail": "Production deployments require an approved request.",
  "instance": "/api/v1/deployments/8f14e45f"
}
```

- Every response should include a request ID header for log correlation.

## 11. Deployment and Infrastructure

### 11.1 AWS topology

| Layer | Resource | Notes |
| --- | --- | --- |
| Network | VPC, public and private subnets | ALB in public subnets; ECS and RDS in private subnets |
| Edge | ALB, HTTPS listener, ACM certificate | Routes `/` to frontend and `/api/*` to backend |
| Compute | ECS Fargate services | One service per frontend and backend; health checks and rolling deployments |
| Registry | Amazon ECR | Versioned images tagged with commit SHA |
| Data | RDS PostgreSQL, Multi-AZ for production | Automated backups, encryption at rest |
| Secrets | Secrets Manager | Database and application secrets injected at runtime |
| Storage | S3 | Terraform remote state and assets; versioning and encryption enabled |
| Monitoring | CloudWatch | Log groups, metrics, alarms, dashboards |
| Access | IAM roles | Task execution role and task role separated |

### 11.2 CI/CD pipeline

Pull request pipeline:

1. Backend lint, type check, unit and integration tests.
2. Frontend lint, type check, unit tests, production build.
3. Terraform format check and validate.
4. Migration check against an ephemeral PostgreSQL service.
5. Container build without push.
6. Required checks block merge.

Main branch pipeline:

1. Build and push immutable images to ECR.
2. Run database migrations as a one-off ECS task before service update.
3. Deploy backend, then frontend, with health checks and rollback on failure.
4. Run smoke tests against the deployed environment.
5. Notify CloudWatch and the team on failure.

Production deployment should require a GitHub Environment approval and use an OIDC-assumed AWS role rather than long-lived access keys.

### 11.3 Environment separation

| Environment | Purpose | Data |
| --- | --- | --- |
| Local | Developer workstation | Docker PostgreSQL, seeded fixtures |
| Dev | Shared integration | Synthetic data, relaxed approvals |
| Staging | Pre-production verification | Production-like, no real customer data |
| Production | Live platform | Real data, strict approval and backups |

Each environment has its own database, secrets, JWT key, and Terraform state.

## 12. Observability

- **Logs:** structured JSON to CloudWatch, including request ID, user ID (not token), route, status, and latency.
- **Metrics:** request rate, error rate, latency, deployment events processed, webhook failures, approval queue depth.
- **Alarms:** API 5xx rate, task health, RDS CPU/storage, failed deployments, webhook signature failures, queue backlog if introduced.
- **Audit:** business-level audit events are separate from application logs and are queryable by Admins.
- **Tracing:** optional for MVP; introduce OpenTelemetry if cross-service latency becomes difficult to diagnose.

## 13. Non-Functional Requirements

| Concern | Target |
| --- | --- |
| Availability | 99.9% for the production API |
| Recovery | RDS automated backups; documented restore drill |
| Performance | p95 API latency under 500 ms for normal dashboard queries |
| Scalability | Horizontal ECS scaling; database sized for MVP load |
| Security | OWASP Top 10 baseline; least privilege; encrypted transport and storage |
| Maintainability | Typed API contracts, migrations, automated tests, IaC |
| Accessibility | WCAG 2.1 AA for core workflows |
| Auditability | Append-only, time-stamped actor/action records |

## 14. Architecture Decisions

| ID | Decision | Rationale |
| --- | --- | --- |
| ADR-001 | Monorepo with `frontend`, `backend`, `infra` | Small team, shared changes, single review workflow |
| ADR-002 | React SPA plus FastAPI API | Clear separation, independent deployability, OpenAPI contract |
| ADR-003 | PostgreSQL on RDS | Relational data with strong integrity and managed operations |
| ADR-004 | JWT authentication with RBAC | Stateless API authentication and simple role enforcement |
| ADR-005 | GitHub Actions owns deployments | Matches product scope; CloudOps records and gates, does not execute |
| ADR-006 | Terraform for infrastructure | Reproducible environments and reviewable infrastructure changes |
| ADR-007 | ECS Fargate behind an ALB | Managed containers without cluster operations |

## 15. Open Decisions and Gaps

| # | Issue | Recommendation |
| --- | --- | --- |
| 1 | Product defines `Approver`; ERD rule mentions `Admin or DevOps` | Use `ADMIN`, `DEVELOPER`, `APPROVER`; allow Admin and Approver to approve |
| 2 | JWT stored in browser | Prefer `HttpOnly` cookie or in-memory token plus refresh; avoid `localStorage` |
| 3 | Deployment lacks version/commit reference | Add `commit_sha` and optionally `version` before implementation |
| 4 | Environment has no type | Add `type` enum so the production gate is deterministic |
| 5 | Approval lacks requester fields | Add `requested_by_id` and `requested_at` |
| 6 | No explicit uniqueness rules | Add unique constraints for application name per owner and environment name per application |
| 7 | ECR is absent from the diagram | Add ECR as the image source for ECS |
| 8 | No backup/restore or disaster recovery details | Define RPO/RTO, Multi-AZ, and a restore drill |
| 9 | No WAF/rate-limit design | Add ALB WAF rules and API rate limiting for auth and webhooks |
| 10 | Audit `entity_id` is polymorphic | Keep as a logical reference, document that it is not an FK |
| 11 | No explicit deletion policy | Prefer soft delete or restrict deletes for applications with deployment history |
| 12 | No pagination or filtering contract | Define it in the OpenAPI spec before UI work |
| 13 | Timestamp column name `timestamp` | Rename to `occurred_at` or `created_at` for clarity |
| 14 | Webhook idempotency unspecified | Store GitHub delivery ID and reject duplicates |

## 16. Delivery Roadmap

| Phase | Scope | Exit criteria |
| --- | --- | --- |
| 0 - Foundation | Repo scaffolding, Docker Compose, CI, linting, migrations, health endpoints | `make up` runs locally; CI is green |
| 1 - Identity | Users, login, JWT, RBAC, Admin user management | US-01 satisfied; role matrix enforced by tests |
| 2 - Registry | Applications and environments, ownership rules | US-02 and US-03 satisfied |
| 3 - Deployments | Deployment records, history, filters, events | US-04 and US-06 satisfied |
| 4 - Approval | Production request, approve/reject, audit trail | US-05 and US-07 satisfied |
| 5 - Integration | GitHub webhook, signature verification, idempotency | Deployment status updates from a real workflow |
| 6 - Production | Terraform environments, ECS/RDS/ALB, monitoring, backups | Staging and production deployed and observable |

## 17. Related Documents

- [Product vision and user stories](../CloudOps.md)
- [Architecture diagram](./CloudOps%20Architecture%20Diagram.webp)
- [Entity-relationship diagram](./Deployment%20Management%20System%20ERD.webp)
- [Developer guide](./DEVELOPER_GUIDE.md)
