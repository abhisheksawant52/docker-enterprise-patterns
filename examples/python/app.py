"""Minimal Flask application demonstrating a container health endpoint.

The app exposes two routes:

* ``/``       — a trivial JSON greeting.
* ``/health`` — a liveness/readiness probe consumed by the Docker HEALTHCHECK
                and by orchestrators such as Kubernetes.

It intentionally has a single third-party dependency (Flask) so the multi-stage
build in the accompanying ``Dockerfile`` stays easy to follow.
"""

from __future__ import annotations

import os

from flask import Flask, jsonify

app = Flask(__name__)

# Bind configuration is read from the environment so the same image can be run
# with different settings without a rebuild (12-factor style).
HOST = os.environ.get("APP_HOST", "0.0.0.0")  # noqa: S104 - container needs 0.0.0.0
PORT = int(os.environ.get("APP_PORT", "8000"))


@app.get("/")
def index() -> tuple:
    """Return a small greeting payload."""
    return jsonify(service="python-example", message="Hello from a distroless-friendly image")


@app.get("/health")
def health() -> tuple:
    """Return service health for probes and the Docker HEALTHCHECK."""
    return jsonify(status="ok"), 200


if __name__ == "__main__":
    app.run(host=HOST, port=PORT)
