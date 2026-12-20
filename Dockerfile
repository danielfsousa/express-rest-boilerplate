# syntax=docker/dockerfile:1.7

# Versions below are derived from mise.toml (source of truth) by `pnpm bp sync:versions`.
ARG NODE_VERSION=26.15.1
ARG NODE_MAJOR=26
ARG BUN_VERSION=1.5.0

FROM node:${NODE_VERSION}-slim AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
WORKDIR /app
COPY package.json ./
RUN npm install --global "$(node -p 'require("./package.json").packageManager')"

FROM base AS deps
COPY pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/package.json
COPY apps/worker/package.json apps/worker/package.json
COPY packages/contracts/package.json packages/contracts/package.json
COPY packages/db/package.json packages/db/package.json
COPY packages/email/package.json packages/email/package.json
COPY packages/i18n/package.json packages/i18n/package.json
COPY packages/jobs/package.json packages/jobs/package.json
COPY packages/runtime/package.json packages/runtime/package.json
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile --ignore-scripts

FROM deps AS deploy-api
COPY apps/api apps/api
COPY packages packages
RUN pnpm --filter @starter/i18n build
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm --filter @starter/api --prod deploy --legacy /prod/api

FROM deps AS deploy-worker
COPY apps/worker apps/worker
COPY packages packages
RUN pnpm --filter @starter/i18n build
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm --filter @starter/worker --prod deploy --legacy /prod/worker

FROM platformatic/node-caged:${NODE_MAJOR}-slim AS api
WORKDIR /app/apps/api
ENV APP_ENV=prod
ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=3001
COPY --chown=node:node .env.schema .env.prod /app/
COPY --chown=node:node apps/api/.env.schema apps/api/.env.prod /app/apps/api/
COPY --from=deploy-api --chown=node:node /prod/api /app/apps/api
USER node
EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3001/health/live').then((r)=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node", "src/index.ts"]

FROM platformatic/node-caged:${NODE_MAJOR}-slim AS worker
WORKDIR /app/apps/worker
ENV APP_ENV=prod
ENV NODE_ENV=production
COPY --chown=node:node .env.schema .env.prod /app/
COPY --chown=node:node apps/worker/.env.schema /app/apps/worker/
COPY --from=deploy-worker --chown=node:node /prod/worker /app/apps/worker
USER node
CMD ["node", "src/index.ts"]

# ---------------------------------------------------------------------------
# Bun AOT targets: experimental single-binary builds (see docs/guides/bun-aot.md).
# `--no-compile-function-source` is required because Zod compiles validators with
# `new Function()`; the runtime image needs no Node.js, Bun, or node_modules.
# ---------------------------------------------------------------------------
FROM oven/bun:${BUN_VERSION} AS aot-api
WORKDIR /app/apps/api
COPY --from=deploy-api /prod/api /app/apps/api
RUN bun build --compile --aot --no-compile-function-source src/index.ts --outfile /out/api

FROM oven/bun:${BUN_VERSION} AS aot-worker
WORKDIR /app/apps/worker
COPY --from=deploy-worker /prod/worker /app/apps/worker
RUN bun build --compile --aot --no-compile-function-source src/index.ts --outfile /out/worker

FROM gcr.io/distroless/cc-debian12:nonroot AS api-bun-aot
WORKDIR /app/apps/api
ENV APP_ENV=prod
ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=3001
COPY --chown=nonroot:nonroot .env.schema .env.prod /app/
COPY --chown=nonroot:nonroot apps/api/.env.schema apps/api/.env.prod /app/apps/api/
COPY --from=aot-api --chown=nonroot:nonroot /out/api /app/apps/api/api
USER nonroot
EXPOSE 3001
ENTRYPOINT ["/app/apps/api/api"]

FROM gcr.io/distroless/cc-debian12:nonroot AS worker-bun-aot
WORKDIR /app/apps/worker
ENV APP_ENV=prod
ENV NODE_ENV=production
COPY --chown=nonroot:nonroot .env.schema .env.prod /app/
COPY --chown=nonroot:nonroot apps/worker/.env.schema /app/apps/worker/
COPY --from=aot-worker --chown=nonroot:nonroot /out/worker /app/apps/worker/worker
USER nonroot
ENTRYPOINT ["/app/apps/worker/worker"]
