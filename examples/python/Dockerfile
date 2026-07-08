# syntax=docker/dockerfile:1

# ---------------------------------------------------------------------------
# Stage 1 — builder: create an isolated virtualenv with all dependencies.
# Kept separate so build tooling never ships in the runtime image.
# ---------------------------------------------------------------------------
FROM python:3.14-slim-bookworm AS builder

# Fail fast and avoid interactive prompts / .pyc noise during the build.
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /app

# Install dependencies first so this layer is cached until requirements change.
COPY requirements.txt ./
RUN python -m venv /opt/venv \
    && /opt/venv/bin/pip install --no-cache-dir -r requirements.txt

# ---------------------------------------------------------------------------
# Stage 2 — runtime: minimal slim base, non-root user, only the venv + source.
# ---------------------------------------------------------------------------
FROM python:3.14-slim-bookworm AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PATH="/opt/venv/bin:$PATH" \
    APP_HOST=0.0.0.0 \
    APP_PORT=8000

# Create an unprivileged user; never run application code as root.
RUN groupadd --system --gid 10001 app \
    && useradd --system --uid 10001 --gid app --home /app --no-create-home app

WORKDIR /app

# Copy the prepared virtualenv and application source with correct ownership.
COPY --from=builder --chown=app:app /opt/venv /opt/venv
COPY --chown=app:app app.py ./

USER app

EXPOSE 8000

# Liveness/readiness probe using the interpreter already present (no curl needed).
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD ["python", "-c", "import urllib.request,sys; sys.exit(0) if urllib.request.urlopen('http://127.0.0.1:8000/health').status==200 else sys.exit(1)"]

# Serve with gunicorn (production WSGI server) instead of the dev server.
CMD ["gunicorn", "--bind", "0.0.0.0:8000", "--workers", "2", "app:app"]
