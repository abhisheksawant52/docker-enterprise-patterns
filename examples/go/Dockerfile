# syntax=docker/dockerfile:1

# ---------------------------------------------------------------------------
# Stage 1 — builder: compile a fully static binary (CGO disabled) so it can run
# on a scratch/distroless base with no libc.
# ---------------------------------------------------------------------------
FROM golang:1.26-bookworm AS builder

ENV CGO_ENABLED=0 \
    GOOS=linux

WORKDIR /src

# Copy the module definition first for dependency-layer caching. This example
# has no third-party modules, so `go mod download` is a fast no-op that stays
# valid if dependencies are added later.
COPY go.mod ./
RUN go mod download

COPY main.go ./

# -trimpath and -ldflags "-s -w" strip paths and debug info for a smaller,
# reproducible binary.
RUN go build -trimpath -ldflags="-s -w" -o /out/go-example .

# ---------------------------------------------------------------------------
# Stage 2 — runtime: distroless static image, already runs as the nonroot user.
# ---------------------------------------------------------------------------
FROM gcr.io/distroless/static:nonroot AS runtime

ENV APP_HOST=0.0.0.0 \
    APP_PORT=8080

WORKDIR /app

COPY --from=builder /out/go-example /app/go-example

# distroless/static:nonroot defines the nonroot user (uid 65532).
USER nonroot:nonroot

EXPOSE 8080

# The binary probes its own /health endpoint when run with -healthcheck.
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD ["/app/go-example", "-healthcheck"]

ENTRYPOINT ["/app/go-example"]
