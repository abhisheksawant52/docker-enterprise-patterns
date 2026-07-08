.DEFAULT_GOAL := help
.PHONY: help lint build scan clean compose-up compose-down

# Example applications, each with its own Dockerfile.
EXAMPLES := python node go
REGISTRY  ?= docker-enterprise-patterns
TAG       ?= latest

help: ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | \
		awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-14s\033[0m %s\n", $$1, $$2}'

lint: ## Lint every example Dockerfile with hadolint
	@for ex in $(EXAMPLES); do \
		echo "==> hadolint examples/$$ex/Dockerfile"; \
		hadolint examples/$$ex/Dockerfile || exit 1; \
	done

build: ## Build every example image (no push)
	@for ex in $(EXAMPLES); do \
		echo "==> docker build examples/$$ex"; \
		docker build -t $(REGISTRY)/$$ex-example:$(TAG) examples/$$ex || exit 1; \
	done

scan: ## Scan built images for vulnerabilities with trivy
	@for ex in $(EXAMPLES); do \
		echo "==> trivy image $(REGISTRY)/$$ex-example:$(TAG)"; \
		trivy image --exit-code 0 --severity HIGH,CRITICAL $(REGISTRY)/$$ex-example:$(TAG) || exit 1; \
	done

compose-up: ## Start the multi-service compose stack
	docker compose -f examples/compose/docker-compose.yml up --build -d

compose-down: ## Stop and remove the compose stack and volumes
	docker compose -f examples/compose/docker-compose.yml down -v

clean: ## Remove built example images
	@for ex in $(EXAMPLES); do \
		docker image rm $(REGISTRY)/$$ex-example:$(TAG) 2>/dev/null || true; \
	done
