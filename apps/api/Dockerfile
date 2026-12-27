# syntax=docker/dockerfile:1
# Build context is the repository root:
#   docker build -f apps/api/Dockerfile -t salonhub-api .

FROM node:22-bookworm-slim AS base
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
WORKDIR /repo

# Only the manifests, so that dependencies are reinstalled only when they change.
FROM base AS manifests
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/eslint-config/package.json packages/eslint-config/
COPY packages/internationalization/package.json packages/internationalization/
COPY packages/shared/package.json packages/shared/
COPY packages/tokens/package.json packages/tokens/
COPY packages/tsconfig/package.json packages/tsconfig/
# The pnpm version comes from `packageManager` in package.json.
RUN corepack enable && corepack install

FROM manifests AS prod-deps
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
  pnpm install --frozen-lockfile --prod --filter "@salonhub/api..."

FROM manifests AS build
# `--prod=false`: building needs devDependencies even if the platform sets NODE_ENV=production.
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
  pnpm install --frozen-lockfile --prod=false --filter "@salonhub/api..."
COPY packages packages
COPY apps/api apps/api
RUN pnpm --filter "@salonhub/api..." run build

FROM base AS runtime
# tini forwards SIGTERM, so the container stops at once instead of being killed after a timeout.
RUN apt-get update \
  && apt-get install -y --no-install-recommends tini \
  && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production
COPY --from=prod-deps /repo ./
COPY --from=build /repo/packages/shared/dist packages/shared/dist
COPY --from=build /repo/apps/api/dist apps/api/dist
# Notification texts are read from this package at runtime.
COPY packages/internationalization/messages packages/internationalization/messages
# The address in the links of `dist/admin/invite.js`.
COPY packages/internationalization/paths packages/internationalization/paths
WORKDIR /repo/apps/api
USER node
EXPOSE 4000
HEALTHCHECK --interval=15s --timeout=5s --start-period=60s --retries=5 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+(process.env.API_PORT||4000)+'/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
ENTRYPOINT ["tini", "--"]
# Applies pending migrations first; if one fails, the API does not start.
CMD ["sh", "-c", "node_modules/.bin/typeorm migration:run -d dist/database/data-source.js && exec node dist/main.js"]
