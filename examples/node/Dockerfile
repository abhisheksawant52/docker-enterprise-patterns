# syntax=docker/dockerfile:1

# ---------------------------------------------------------------------------
# Stage 1 — builder: install production dependencies with a reproducible
# `npm ci` against the committed lockfile. Build tooling stays out of runtime.
# ---------------------------------------------------------------------------
FROM node:20-bookworm-slim AS builder

ENV NODE_ENV=production
WORKDIR /app

# Copy manifests first so the dependency layer is cached until they change.
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# ---------------------------------------------------------------------------
# Stage 2 — runtime: slim base, drop to the built-in non-root `node` user,
# and copy only node_modules + source.
# ---------------------------------------------------------------------------
FROM node:20-bookworm-slim AS runtime

ENV NODE_ENV=production \
    APP_HOST=0.0.0.0 \
    APP_PORT=3000

WORKDIR /app

COPY --from=builder --chown=node:node /app/node_modules ./node_modules
COPY --chown=node:node package.json server.js healthcheck.js ./

# The official Node images ship an unprivileged `node` user (uid 1000).
USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD ["node", "healthcheck.js"]

CMD ["node", "server.js"]
