# Contributing to CloudOps

## Branching Model

CloudOps uses short-lived branches and a protected `main` branch (GitHub Flow).

| Branch | Purpose | Example |
| --- | --- | --- |
| `main` | Always deployable; protected | `main` |
| `feat/<topic>` | New capability | `feat/production-approval` |
| `fix/<topic>` | Bug fix | `fix/webhook-signature` |
| `chore/<topic>` | Tooling, dependencies, refactors | `chore/ci-cache` |
| `docs/<topic>` | Documentation only | `docs/api-conventions` |

Rules:

1. Branch from an up-to-date `main`.
2. Keep a branch focused on one change.
3. Rebase or merge `main` before requesting review.
4. Delete the branch after merge.
5. Never force-push a shared branch.

## Commit Convention

Use [Conventional Commits](https://www.conventionalcommits.org/):

```text
<type>(<scope>): <imperative summary>

[optional body]

[optional footer]
```

Allowed types:

| Type | Use |
| --- | --- |
| `feat` | User-visible capability |
| `fix` | Bug fix |
| `docs` | Documentation |
| `refactor` | Code change with no behavior change |
| `test` | Tests only |
| `chore` | Build, tooling, dependencies |
| `ci` | CI/CD configuration |
| `perf` | Performance improvement |
| `build` | Container or packaging changes |
| `revert` | Revert a previous commit |

Examples:

```text
feat(approvals): require approver role for production decisions
fix(webhooks): reject duplicate delivery ids
docs(architecture): document production approval flow
chore(deps): update fastapi to 0.115
```

Guidelines:

- Use the imperative mood: "add", not "added".
- Keep the summary under 72 characters.
- Explain *why* in the body, not *what*; the diff shows the what.
- Reference the issue in the footer: `Refs: #12`.
- Use `BREAKING CHANGE:` in the footer for incompatible changes.

## Pull Requests

A pull request should:

- Link the issue or user story it addresses.
- Describe the change and the reason for it.
- Include screenshots for UI changes.
- Include migration and rollback notes for schema changes.
- Note any security impact, especially auth, RBAC, webhooks, and secrets.
- Keep the diff reviewable; split unrelated changes.

Before requesting review:

```bash
make lint
make test
make infra-validate
```

Required checks:

- Backend lint and tests pass.
- Frontend lint, tests, and production build pass.
- Terraform format and validate pass.
- At least one reviewer approves.
- No unresolved comments.
- `main` is green.

Use squash merge unless the commits are intentionally meaningful and atomic.

## Code Style

### Backend

- Python 3.10+.
- Ruff for linting and formatting; line length 100.
- Type hints on public functions.
- Keep HTTP handling in routers, business rules in services, queries in repositories.
- Use Pydantic schemas at the API boundary.
- Every schema change includes an Alembic migration.
- Every protected route has an explicit role dependency.

### Frontend

- TypeScript strict mode.
- Feature-oriented folders under `src/features`.
- Shared presentational components under `src/components`.
- Server state through TanStack Query; avoid duplicating server data in local state.
- Client-side role checks are usability only; the API is the authority.
- Accessibility: label every input, preserve keyboard navigation, and provide visible focus states.

### Infrastructure

- Terraform formatted with `terraform fmt`.
- Pin provider and module versions.
- No secrets in `.tf` or `.tfvars` files.
- Use remote state for shared environments.
- Every environment has its own state and variables.

## Environment and Secrets

- Commit only `.env.example`, never `.env`.
- Use placeholder values locally.
- Load deployed secrets from AWS Secrets Manager.
- Rotate any credential that may have been exposed.
- Do not log tokens, passwords, database URLs, or webhook secrets.

## Database Changes

1. Update the SQLAlchemy model.
2. Generate an Alembic revision.
3. Review the migration for missing constraints, indexes, and server defaults.
4. Test both upgrade and downgrade.
5. Update the ERD documentation if the data model changes.

## Review Checklist

- [ ] Behavior matches the acceptance criteria.
- [ ] Authorization is enforced server-side and tested.
- [ ] Audit events are written for deployment, approval, user, and security changes.
- [ ] Database changes have a reviewed migration and rollback.
- [ ] API changes update the OpenAPI contract and frontend types.
- [ ] UI handles loading, empty, error, and permission-denied states.
- [ ] Logs contain context but no sensitive data.
- [ ] Tests cover the change.
- [ ] Documentation is updated.
