SHELL := /bin/bash
PYTHON ?= python3
BACKEND_DIR := backend
FRONTEND_DIR := frontend
COMPOSE := docker compose -f infra/docker-compose.yml
BACKEND_VENV := $(BACKEND_DIR)/.venv
BACKEND_PY := $(BACKEND_VENV)/bin/python
BACKEND_PIP := $(BACKEND_VENV)/bin/pip

.PHONY: help install backend-install frontend-install up down dev-db dev-backend dev-frontend migrate seed test test-backend test-frontend lint lint-backend lint-frontend format format-backend format-frontend infra-fmt infra-validate clean

help:
	@echo "CloudOps developer commands"
	@echo ""
	@echo "  make install         Install backend and frontend dependencies"
	@echo "  make up              Start the full Docker stack"
	@echo "  make down            Stop the Docker stack"
	@echo "  make dev-db          Start PostgreSQL only"
	@echo "  make dev-backend     Run FastAPI with reload"
	@echo "  make dev-frontend    Run Vite with HMR"
	@echo "  make migrate         Apply database migrations"
	@echo "  make seed            Create local demo users"
	@echo "  make test            Run all tests"
	@echo "  make lint            Run all linters and type checks"
	@echo "  make format          Apply formatters"
	@echo "  make infra-validate  Format check and validate Terraform"

install: backend-install frontend-install

backend-install:
	cd $(BACKEND_DIR) && $(PYTHON) -m venv .venv
	$(BACKEND_PIP) install --upgrade pip
	cd $(BACKEND_DIR) && .venv/bin/pip install -e ".[dev]"

frontend-install:
	cd $(FRONTEND_DIR) && npm ci

up:
	$(COMPOSE) up --build

down:
	$(COMPOSE) down

dev-db:
	$(COMPOSE) up -d db

dev-backend:
	cd $(BACKEND_DIR) && .venv/bin/uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

dev-frontend:
	cd $(FRONTEND_DIR) && npm run dev

migrate:
	cd $(BACKEND_DIR) && .venv/bin/alembic upgrade head

seed: ## Create demo users (uses backend/.venv, or a one-off Docker container)
	@if [ -x "$(BACKEND_PY)" ]; then \
		cd $(BACKEND_DIR) && .venv/bin/python -m app.db.init_db; \
	elif command -v docker >/dev/null 2>&1; then \
		echo "backend/.venv not found; seeding through a one-off Docker container."; \
		$(COMPOSE) run --rm backend sh -c "alembic upgrade head && python -m app.db.init_db"; \
	else \
		echo "Cannot seed: backend/.venv is missing and Docker is unavailable."; \
		echo "Run 'make install' for host-based development, or 'make up' for Docker."; \
		exit 1; \
	fi

test: test-backend test-frontend

test-backend:
	cd $(BACKEND_DIR) && .venv/bin/pytest

test-frontend:
	cd $(FRONTEND_DIR) && npm run test

lint: lint-backend lint-frontend

lint-backend:
	cd $(BACKEND_DIR) && .venv/bin/ruff check .
	cd $(BACKEND_DIR) && .venv/bin/mypy app

lint-frontend:
	cd $(FRONTEND_DIR) && npm run lint
	cd $(FRONTEND_DIR) && npm run format:check
	cd $(FRONTEND_DIR) && npm run typecheck

format: format-backend format-frontend

format-backend:
	cd $(BACKEND_DIR) && .venv/bin/ruff format .
	cd $(BACKEND_DIR) && .venv/bin/ruff check --fix .

format-frontend:
	cd $(FRONTEND_DIR) && npm run format

infra-fmt:
	terraform -chdir=infra/terraform fmt -recursive

infra-validate:
	terraform -chdir=infra/terraform fmt -check -recursive
	terraform -chdir=infra/terraform/envs/dev init -backend=false -input=false
	terraform -chdir=infra/terraform/envs/dev validate

clean:
	rm -rf $(BACKEND_VENV) $(FRONTEND_DIR)/node_modules $(FRONTEND_DIR)/dist
	find . -type d -name __pycache__ -prune -exec rm -rf {} +
	rm -rf backend/.pytest_cache backend/.ruff_cache backend/.mypy_cache
