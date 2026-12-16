# syntax=docker/dockerfile:1
# Production image: one image, two processes started by Kamal roles.
#   web:    migrations, then `next start` on :3100 (default CMD)
#   collab: Hocuspocus server on :3101 (`node_modules/.bin/tsx collab/server.ts`)

FROM node:22-bookworm-slim AS base
ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    NEXT_TELEMETRY_DISABLED=1 \
    HUSKY=0
RUN corepack enable
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile

FROM deps AS build
COPY . .
# Inlined into the client bundle at build time.
ARG NEXT_PUBLIC_COLLAB_URL
ENV NEXT_PUBLIC_COLLAB_URL=$NEXT_PUBLIC_COLLAB_URL
# Server modules are imported while collecting page data: give them
# build-only placeholders (never used to connect, not kept in the image).
RUN BETTER_AUTH_SECRET=build-only-placeholder \
    DATABASE_URL=postgres://build:build@localhost:5432/build \
    pnpm build

FROM base AS runtime
ENV NODE_ENV=production
COPY --from=build --chown=node:node /app /app
# Uploaded files live here: mount a persistent volume on /app/uploads.
RUN mkdir -p /app/uploads && chown node:node /app/uploads
USER node
EXPOSE 3100 3101
CMD ["sh", "-c", "node_modules/.bin/drizzle-kit migrate && exec node_modules/.bin/next start -p 3100"]
