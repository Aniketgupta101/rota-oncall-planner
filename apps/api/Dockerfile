# Render has no native Bun runtime, so the API ships as a container.
FROM oven/bun:1.5.0-slim AS base
WORKDIR /app

# Workspace manifests first: dependencies only reinstall when they change.
COPY package.json bun.lock ./
COPY apps/api/package.json ./apps/api/
COPY packages/db/package.json ./packages/db/
COPY packages/rota-engine/package.json ./packages/rota-engine/
COPY packages/shared/package.json ./packages/shared/

RUN bun install --frozen-lockfile --production

COPY packages ./packages
COPY apps/api ./apps/api

ENV NODE_ENV=production
EXPOSE 3001

# Migrations run at boot. The database is managed and the schema is small, so
# this is simpler than a separate release step and keeps the two in step.
CMD ["bun", "apps/api/src/index.ts"]
