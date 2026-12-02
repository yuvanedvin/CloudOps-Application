## Summary

<!-- What changed, and why? Link the issue or user story. -->

Refs:

## Changes

-

## Test Evidence

<!-- Commands run, screenshots for UI changes, migration notes. -->

- [ ] `make lint`
- [ ] `make test`
- [ ] `make infra-validate`

## Checklist

- [ ] Behavior matches the acceptance criteria.
- [ ] Authorization is enforced server-side and covered by tests.
- [ ] Audit events are written for deployment, approval, user, or security changes.
- [ ] Database changes include a reviewed migration with a tested downgrade.
- [ ] API changes update the OpenAPI contract and frontend types.
- [ ] UI handles loading, empty, error, and permission-denied states.
- [ ] Logs contain useful context but no secrets or tokens.
- [ ] Documentation and environment variable tables are updated.
- [ ] No secrets, credentials, or real customer data are included.
