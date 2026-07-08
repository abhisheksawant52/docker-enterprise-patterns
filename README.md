# Docker Enterprise Patterns

Production-grade, runnable reference Dockerfiles and Compose stacks that
demonstrate the container hardening patterns every enterprise image should use:
multi-stage builds, distroless/slim bases, non-root users, `HEALTHCHECK`,
read-only root filesystems, and least-privilege runtime.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![CI](https://github.com/abhisheksawant52/docker-enterprise-patterns/actions/workflows/ci.yml/badge.svg)](https://github.com/abhisheksawant52/docker-enterprise-patterns/actions/workflows/ci.yml)
[![Docker](https://img.shields.io/badge/docker-buildkit-2496ED.svg?logo=docker&logoColor=white)](https://docs.docker.com/build/buildkit/)
[![Hadolint](https://img.shields.io/badge/lint-hadolint-blue.svg)](https://github.com/hadolint/hadolint)

## Overview

Most container security and reliability problems are self-inflicted: images run
as `root`, ship a full build toolchain into production, float on mutable base
tags, and have no way to signal readiness. This repository collects the patterns
that prevent those problems and — crucially — proves them with **small,
buildable examples** rather than prose alone.

Each language example (Python, Node.js, Go) is a complete, minimal application
with its own multi-stage `Dockerfile` and `.dockerignore`, so you can copy a
directory as a starting point and immediately `docker build` it. A Compose stack
wires the Python service behind an unprivileged nginx reverse proxy with Redis,
demonstrating healthcheck-gated startup, resource limits, and a read-only root
filesystem.

It is aimed at platform, DevOps, and application engineers who want a house
style for container images that can be enforced in code review and in CI with
[hadolint](https://github.com/hadolint/hadolint).

## Architecture

The examples follow one build-and-harden pipeline, illustrated below for the Go
example (the others differ only in the builder toolchain):

```mermaid
flowchart LR
    A[Source + go.mod] --> B[Builder stage<br/>golang:1.22<br/>CGO_ENABLED=0]
    B --> C[Static binary]
    C --> D[Runtime stage<br/>distroless/static:nonroot]
    D --> E{Quality gates}
    E --> F[hadolint]
    E --> G[docker build in CI]
    E --> H[trivy scan]
    F --> I[(Registry)]
    G --> I
    H --> I
```

Components:

- **Example patterns** (`examples/python`, `examples/node`, `examples/go`) —
  self-contained apps, each a multi-stage build ending in a minimal, non-root
  runtime image with a `HEALTHCHECK`.
- **Compose stack** (`examples/compose`) — Python web app + Redis + unprivileged
  nginx proxy, with `depends_on: condition: service_healthy`.
- **hadolint config** (`.hadolint.yaml`) — trusted registries and rule policy.
- **CI** (`.github/workflows/ci.yml`) — lints every Dockerfile, lints YAML, and
  builds each image to keep the patterns honest.

## Features

- Multi-stage builds that keep compilers and package managers out of runtime.
- Distroless (`gcr.io/distroless/static:nonroot`) and `-slim` runtime bases.
- Every container runs as a dedicated non-root user.
- Self-contained `HEALTHCHECK`s that work even on shell-less distroless images.
- Read-only root filesystem, `no-new-privileges`, and resource limits in Compose.
- One `.dockerignore` per example to shrink build context and avoid leaks.
- hadolint + yamllint enforced locally (pre-commit) and in CI.
- Dependabot updates for Docker base images, npm, Go modules, pip, and Actions.

## Tech Stack

Docker / BuildKit · Docker Compose v2 · Python 3.12 (Flask + gunicorn) ·
Node.js 20 · Go 1.22 · Redis 7 · nginx (unprivileged) · hadolint · yamllint ·
GitHub Actions

## Getting Started

### Prerequisites

- Docker 24+ with BuildKit (bundled with modern Docker Desktop / Engine)
- Docker Compose v2 (`docker compose`)
- `make` (optional, for the convenience targets)
- [`hadolint`](https://github.com/hadolint/hadolint) (optional, for local lint)

### Build a single example

```bash
# Python (Flask + gunicorn, slim runtime)
docker build -t docker-enterprise-patterns/python-example examples/python
docker run --rm -p 8000:8000 docker-enterprise-patterns/python-example
curl http://localhost:8000/health   # -> {"status":"ok"}

# Go (static binary on distroless)
docker build -t docker-enterprise-patterns/go-example examples/go

# Node.js (non-root node user)
docker build -t docker-enterprise-patterns/node-example examples/node
```

### Build everything and lint

```bash
make lint     # hadolint over examples/**/Dockerfile
make build    # docker build each example image
make scan     # trivy scan of the built images (requires trivy)
```

### Run the multi-service stack

```bash
docker compose -f examples/compose/docker-compose.yml up --build
curl http://localhost:8080/health   # request served via the nginx proxy
docker compose -f examples/compose/docker-compose.yml down -v
```

### Lint a Dockerfile directly

```bash
hadolint --config .hadolint.yaml examples/python/Dockerfile
```

## Project Structure

```
.
├── examples/
│   ├── python/            # Flask app, multi-stage slim image
│   │   ├── Dockerfile
│   │   ├── app.py
│   │   ├── requirements.txt
│   │   └── .dockerignore
│   ├── node/              # http server, multi-stage slim image
│   │   ├── Dockerfile
│   │   ├── server.js
│   │   ├── healthcheck.js
│   │   ├── package.json
│   │   ├── package-lock.json
│   │   └── .dockerignore
│   ├── go/                # static binary on distroless/static:nonroot
│   │   ├── Dockerfile
│   │   ├── main.go
│   │   ├── go.mod
│   │   └── .dockerignore
│   └── compose/           # web + redis + unprivileged nginx proxy
│       ├── docker-compose.yml
│       └── nginx.conf
├── docs/patterns.md       # written guidance for each pattern
├── .hadolint.yaml         # hadolint policy
├── .yamllint.yaml         # yamllint policy
├── Makefile               # help / lint / build / scan / clean
└── .github/workflows/ci.yml
```

## Configuration

The example apps read a small set of environment variables (12-factor style),
overridable at `docker run` / Compose time without rebuilding:

| Variable    | Default   | Applies to     | Description                          |
| ----------- | --------- | -------------- | ------------------------------------ |
| `APP_HOST`  | `0.0.0.0` | all examples   | Bind address inside the container.   |
| `APP_PORT`  | `8000` / `3000` / `8080` | python / node / go | Listen port.        |
| `REDIS_URL` | `redis://redis:6379/0` | compose `web` | Redis connection string. |

Build-time knobs (Makefile variables):

| Variable   | Default                     | Description                        |
| ---------- | --------------------------- | ---------------------------------- |
| `REGISTRY` | `docker-enterprise-patterns`| Image name prefix.                 |
| `TAG`      | `latest`                    | Tag applied to built images.       |
| `EXAMPLES` | `python node go`            | Which examples to lint/build.      |

## Deployment

These images are deployment-target agnostic. The `HEALTHCHECK` maps directly to
Kubernetes `livenessProbe`/`readinessProbe`, and the distroless/non-root
patterns satisfy common Pod Security Standards (`runAsNonRoot`,
`readOnlyRootFilesystem`, `allowPrivilegeEscalation: false`). Push the built
images to any registry (`docker.io`, `ghcr.io`, `gcr.io` — all trusted in
`.hadolint.yaml`) and reference them from your orchestrator manifests. See
[`docs/patterns.md`](docs/patterns.md) for how each pattern maps to runtime
hardening.

## Contributing

Contributions are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md) and our
[Code of Conduct](CODE_OF_CONDUCT.md).

## Security

Please report vulnerabilities as described in [SECURITY.md](SECURITY.md).

## License

Released under the [MIT License](LICENSE).
