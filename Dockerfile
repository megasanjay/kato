# Multi-stage container image for building and serving the Nuxt application.
# Keep NODE_VERSION / PNPM_VERSION in sync with mise.toml and package.json "engines".
ARG NODE_VERSION=24
ARG PNPM_VERSION=12

# Build stage
FROM node:${NODE_VERSION}-alpine AS builder

ARG PNPM_VERSION

# openssl is required by Prisma
RUN apk add --no-cache openssl

# Enable corepack and install pnpm
RUN corepack enable && corepack prepare pnpm@${PNPM_VERSION} --activate

WORKDIR /app

# Prisma 7 loads prisma.config.ts, which reads DATABASE_URL. Generating the
# client doesn't connect to the database, so any well-formed URL works here.
ARG DATABASE_URL=postgresql://build:build@localhost:5432/build
ENV DATABASE_URL=${DATABASE_URL}

# Copy only the files needed to install dependencies (better layer caching)
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY prisma ./prisma/
COPY prisma.config.ts ./

RUN pnpm install --frozen-lockfile \
  && pnpm prisma:generate \
  && pnpm store prune

# Copy source files and build
COPY . .
RUN pnpm run build

# Production stage
FROM node:${NODE_VERSION}-alpine

LABEL maintainer="Sanjay Soundarajan <hello@sjy.so>" \
  description="Kato is a productivity app focused on a calm landing experience."

# openssl is required by Prisma; busybox-extras provides netcat for waiting on Postgres
RUN apk add --no-cache openssl busybox-extras

WORKDIR /app

# Prisma CLI for the optional `prisma db push` in start.sh. The version is read
# from package.json so it always matches the client bundled into the build.
COPY package.json /tmp/package.json
RUN PRISMA_VERSION=$(node -p "require('/tmp/package.json').devDependencies.prisma") \
  && DOTENV_VERSION=$(node -p "require('/tmp/package.json').devDependencies.dotenv") \
  && npm install --no-save --no-package-lock --no-audit --no-fund \
    "prisma@${PRISMA_VERSION}" "dotenv@${DOTENV_VERSION}" \
  && npm cache clean --force \
  && rm /tmp/package.json

# Built Nuxt server (self-contained, includes its own server/node_modules)
COPY --from=builder /app/.output ./

# Prisma schema + config so `prisma db push` can run at startup
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/prisma.config.ts ./prisma.config.ts

# Copy our startup script and make it executable
COPY scripts/start.sh /app/scripts/start.sh
RUN chmod +x /app/scripts/start.sh

# HOST is intentionally left unset: Node then listens on `::` (IPv4 + IPv6).
# Pinning HOST=0.0.0.0 makes it IPv4-only, and Alpine resolves `localhost` to
# ::1, which breaks in-container healthchecks like `wget http://localhost:3000/`.
ENV NODE_ENV=production \
  PORT=3000

EXPOSE 3000

# Drop root with the unprivileged user the node image ships. /app stays owned by
# root on purpose, so a compromised server can't rewrite its own code. Anything
# that needs to write at runtime must get its own directory owned by `node`.
USER node

# Run startup script that (optionally) syncs the schema before starting the app
CMD ["/app/scripts/start.sh"]
