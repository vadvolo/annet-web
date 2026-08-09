# annet-oil web frontend — build & run helpers
#
# Usage:
#   make build     Build the Docker image
#   make run       Start the frontend (detached)
#   make stop      Stop and remove the frontend container
#   make restart   Restart (stop + run)
#   make logs      Tail container logs
#   make dev       Run the Vite dev server locally (no Docker)

# Prefer `docker compose` (v2), fall back to `docker-compose` (v1).
COMPOSE ?= $(shell if docker compose version >/dev/null 2>&1; then echo "docker compose"; else echo "docker-compose"; fi)

# Load .env if present (creates it from the example on first run).
ifneq (,$(wildcard .env))
include .env
export
endif

.DEFAULT_GOAL := help
.PHONY: help build run stop restart logs dev install clean env

help: ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | \
		awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-10s\033[0m %s\n", $$1, $$2}'

env: ## Create .env from .env.example if missing
	@test -f .env || (cp .env.example .env && echo "Created .env from .env.example")

build: env ## Build the Docker image
	$(COMPOSE) build

run: env ## Start the frontend (detached)
	$(COMPOSE) up -d
	@echo "annet-oil web is up on http://localhost:$${WEB_PORT:-3000}"

stop: ## Stop and remove the frontend container
	$(COMPOSE) down

restart: ## Restart the frontend
	$(COMPOSE) down
	$(COMPOSE) up -d
	@echo "annet-oil web restarted on http://localhost:$${WEB_PORT:-3000}"

logs: ## Tail container logs
	$(COMPOSE) logs -f

# ---- Local (non-Docker) development ----

install: ## Install frontend dependencies locally
	cd frontend && npm install

dev: ## Run the Vite dev server (hot reload) on :5173
	cd frontend && npm run dev

clean: ## Remove build artifacts and containers
	$(COMPOSE) down --rmi local --volumes --remove-orphans 2>/dev/null || true
	rm -rf frontend/dist frontend/node_modules
