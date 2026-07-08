# Docker Best-Practice Patterns

This document explains the container patterns demonstrated by the runnable
examples under [`examples/`](../examples). Each section describes *what* the
pattern is, *why* it matters, and *how* it appears in the example Dockerfiles.

## 1. Multi-stage builds

Split the build into a **builder** stage (compilers, dev headers, package
managers) and a lean **runtime** stage that copies only the produced artifact.

- **Why:** compilers and build caches never reach production, cutting image
  size and attack surface dramatically.
- **Where:** every example. Go compiles a static binary in `golang:1.22` and
  copies it into `distroless/static`; Python builds a virtualenv in a builder
  stage; Node runs `npm ci` in a builder and copies `node_modules` forward.

```dockerfile
FROM golang:1.22-bookworm AS builder
# ... compile ...
FROM gcr.io/distroless/static:nonroot AS runtime
COPY --from=builder /out/go-example /app/go-example
```

## 2. Distroless / minimal base images

Prefer the smallest base that can run your artifact: `distroless` (no shell, no
package manager) for static binaries, `-slim` variants otherwise.

- **Why:** fewer packages means fewer CVEs and a smaller download. Distroless
  has no shell, which neutralises a whole class of exploitation techniques.
- **Trade-off:** no shell means no `RUN`/`curl` at runtime and no `docker exec`
  debugging — health probes must be self-contained (see pattern 6).
- **Where:** `examples/go` uses `gcr.io/distroless/static:nonroot`; the Python
  and Node examples use `-slim` bases where an interpreter/runtime is required.

## 3. Run as a non-root user

Never let the default `root` user run the application process.

- **Why:** if the process is compromised, a non-root user limits blast radius
  and, combined with `no-new-privileges`, blocks privilege escalation.
- **How:** create a dedicated user/group and `USER` it before `CMD`
  (Python example), reuse a base image's built-in unprivileged user (`node`,
  `nonroot`), and use `COPY --chown` so files are owned correctly.

```dockerfile
RUN groupadd --system --gid 10001 app \
    && useradd --system --uid 10001 --gid app --no-create-home app
USER app
```

## 4. Minimal layers and ordered caching

Order instructions from least- to most-frequently changed, and keep related
commands together so Docker's layer cache is effective.

- **Why:** copying dependency manifests (`requirements.txt`, `package.json`,
  `go.mod`) *before* the source means dependency layers are reused across code
  changes, making rebuilds fast.
- **How:** combine `apt-get update && apt-get install ... && rm -rf
  /var/lib/apt/lists/*` into a single `RUN`; use `--no-cache-dir` for pip.

## 5. Pin base images (ideally by digest)

Pin base images to a specific version, and for full reproducibility to a
content digest.

- **Why:** a floating tag such as `python:3.12` silently changes over time,
  breaking reproducibility and letting new CVEs (or a poisoned tag) in.
- **How:** the examples pin to specific tags (`python:3.12-slim-bookworm`,
  `node:20-bookworm-slim`) for readability. In production, go further and pin
  by digest:

```dockerfile
FROM python:3.12-slim-bookworm@sha256:<digest>
```

  Let Dependabot (configured in `.github/dependabot.yml`) raise PRs to bump the
  pinned digests on a schedule.

## 6. HEALTHCHECK

Declare a `HEALTHCHECK` so Docker and orchestrators know when a container is
actually ready to serve traffic, not merely started.

- **Why:** enables `depends_on: condition: service_healthy` in Compose and
  gates rollouts in orchestrators.
- **How:** hit a lightweight `/health` endpoint. On images without `curl`, use
  what is already present — the language runtime itself:
  - Python: `python -c "import urllib.request; ..."`.
  - Node: a small `healthcheck.js` using the `http` module.
  - Go/distroless: the application binary re-invoked with a `-healthcheck` flag.

## 7. `.dockerignore`

Ship a `.dockerignore` next to every Dockerfile.

- **Why:** it keeps the build context small (faster builds, fewer cache
  busts) and prevents secrets (`.env`), VCS metadata (`.git`), and local
  artifacts (`node_modules`, `__pycache__`) from leaking into the image.
- **Where:** one per example, each excluding language-specific junk.

## 8. Least privilege at runtime

Harden the running container beyond just the user.

- `security_opt: [no-new-privileges:true]` blocks `setuid` escalation.
- Drop Linux capabilities you do not need (`cap_drop: [ALL]`).
- Set explicit CPU/memory limits so one container cannot starve the host.
- **Where:** `examples/compose/docker-compose.yml` applies `no-new-privileges`,
  resource limits, and a dedicated network to every service.

## 9. Read-only root filesystem

Run with a read-only root filesystem and mount writable `tmpfs` only where
needed.

- **Why:** an immutable filesystem prevents attackers (and bugs) from
  persisting tampered binaries or writing web shells.
- **How:** `read_only: true` plus `tmpfs: [/tmp]` in the Compose file. Stateful
  services (Redis) instead use a named volume for their data directory.

## Enforcement

These patterns are checked automatically:

- **hadolint** lints every `examples/**/Dockerfile` (config in
  [`.hadolint.yaml`](../.hadolint.yaml)), run locally via `make lint` and in CI.
- **CI** (`.github/workflows/ci.yml`) additionally builds each example image to
  prove the patterns stay coherent.
- **pre-commit** runs hadolint and yamllint before every commit.
