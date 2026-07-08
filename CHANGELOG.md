# Changelog

All notable changes to this project are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and this project
adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-07-08

### Added

- Runnable example patterns for Python, Node.js, and Go, each with a
  multi-stage Dockerfile, minimal app source, and `.dockerignore`.
- Multi-service `docker-compose.yml` (web + Redis + unprivileged nginx proxy)
  demonstrating healthchecks, non-root users, read-only rootfs, resource
  limits, networks, and named volumes.
- `docs/patterns.md` explaining each best-practice pattern.
- hadolint configuration (`.hadolint.yaml`).
- CI pipeline (hadolint + yamllint lint job, multi-language image build job),
  pre-commit hooks, and open-source project files.
