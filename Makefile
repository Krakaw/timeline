.PHONY: help dev build lint release docker-push deploy

help:
	@echo "timeline"
	@echo
	@echo "  make dev            dev server on :3000"
	@echo "  make build          production build"
	@echo "  make lint           ESLint"
	@echo "  make release        bump (BUMP=patch|minor|major), tag, push; CI builds the image"
	@echo "  make docker-push    build and push the image from this machine instead"
	@echo "  make deploy         run TAG (default: the checked-out commit) on $(DEPLOY_HOST)"

dev:
	npm run dev

build:
	npm run build

lint:
	npm run lint

# --- release ------------------------------------------------------------------

# package.json is the version; npm commits and tags it, and refuses a dirty tree.
# The tag is what .github/workflows/docker-publish.yml watches.
BUMP ?= patch
release:
	@v=$$(npm version $(BUMP)) && \
	 git push origin HEAD $$v && \
	 echo "Pushed $$v - gh run watch, then make deploy"

# On a release commit TAG is the release (v1.2.3), otherwise the commit (plus
# -dirty), so `make docker-push deploy` ships whatever is checked out.
IMAGE    := ghcr.io/krakaw/timeline
PLATFORM ?= linux/amd64
TAG      ?= $(shell git describe --tags --always --dirty)

# Needs `docker login ghcr.io` first.
docker-push:
	docker buildx build --platform $(PLATFORM) --push -t $(IMAGE):$(TAG) -t $(IMAGE):latest .

# --- the host -----------------------------------------------------------------

DEPLOY_HOST ?= live.locotec
DEPLOY_DIR  := workspace/timeline

# Pulls before touching anything, so a tag that does not exist leaves the host as
# it was. --wait is the healthcheck. Roll back with make deploy TAG=v<previous>.
# nginx is set up once by hand: deploy/timeline.conf.
deploy:
	ssh -T $(DEPLOY_HOST) 'docker pull -q $(IMAGE):$(TAG) && mkdir -p $(DEPLOY_DIR)'
	scp -q deploy/docker-compose.yml deploy/security-headers.conf deploy/.env.example $(DEPLOY_HOST):$(DEPLOY_DIR)/
	ssh -T $(DEPLOY_HOST) 'cd $(DEPLOY_DIR) && { [ -f .env ] || cp .env.example .env; } && \
	  sed -i "s|^VERSION=.*|VERSION=$(TAG)|" .env && \
	  { docker compose up -d --wait || { docker compose logs --tail 30; exit 1; }; } && docker compose ps'
