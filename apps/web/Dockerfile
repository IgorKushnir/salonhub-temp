# syntax=docker/dockerfile:1
# Build context is the repository root:
#   docker build -f apps/web/Dockerfile -t salonhub-web \
#     --build-arg NEXT_PUBLIC_API_URL=http://localhost:4000 \
#     --build-arg NEXT_PUBLIC_SITE_URL=http://localhost:3000 .

FROM node:22-bookworm-slim AS base
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
ENV NEXT_TELEMETRY_DISABLED=1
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

FROM manifests AS build
# `--prod=false`: building needs devDependencies even if the platform sets NODE_ENV=production.
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
  pnpm install --frozen-lockfile --prod=false --filter "@salonhub/web..."
COPY packages packages
COPY apps/web apps/web

# Next.js writes these into the browser bundle: changing one needs a rebuild, not a restart.
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_MEDIA_URL
ARG NEXT_PUBLIC_MAP_TILE_URL
ARG NEXT_PUBLIC_MAP_ATTRIBUTION
ARG NEXT_PUBLIC_GOOGLE_CLIENT_ID
ARG NEXT_PUBLIC_APPLE_CLIENT_ID
ARG NEXT_PUBLIC_APPLE_REDIRECT_URI
# Without them the build would silently use localhost.
RUN test -n "$NEXT_PUBLIC_API_URL" || { echo "NEXT_PUBLIC_API_URL is not set at build time" >&2; exit 1; }
RUN test -n "$NEXT_PUBLIC_SITE_URL" || { echo "NEXT_PUBLIC_SITE_URL is not set at build time" >&2; exit 1; }
RUN pnpm --filter "@salonhub/web..." run build && rm -rf apps/web/.next/cache

# Keeps all dependencies, because `next start` also loads next.config.ts and its plugin.
FROM base AS runtime
ENV NODE_ENV=production
ENV PORT=3000
COPY --from=build --chown=node:node /repo ./
WORKDIR /repo/apps/web
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=5 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/en').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node_modules/.bin/next", "start"]
