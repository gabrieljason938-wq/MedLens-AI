# ==============================================================================
# MedLens AI — Multi-Stage Production Dockerfile
# ==============================================================================
# Stage 1: Build & Compile Client Bundle, 3D Assets, and Server
# Stage 2: Minimal, Hardened Production Runtime (Alpine Linux + Non-root User)
# ==============================================================================

# ------------------------------------------------------------------------------
# STAGE 1: Builder
# ------------------------------------------------------------------------------
FROM node:22-alpine AS builder

WORKDIR /app

# Install build dependencies
COPY package*.json ./
RUN npm ci

# Copy application source files
COPY . .

# Build Vite client bundles and compile server with esbuild
RUN npm run build

# ------------------------------------------------------------------------------
# STAGE 2: Production Runner
# ------------------------------------------------------------------------------
FROM node:22-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000

# Install runtime utilities for container healthchecks
RUN apk add --no-cache wget

# Copy package manifests and install ONLY production dependencies
COPY package*.json ./
RUN npm ci --only=production --ignore-scripts && npm cache clean --force

# Copy compiled client build, server executable, and anatomical 3D assets from builder
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/public ./public

# Create writable data directory for non-root runtime
RUN mkdir -p /app/data && chown -R node:node /app

# Switch to unprivileged system user for container security
USER node

# Expose standard container port (can be overridden by hosting provider via PORT env)
EXPOSE 3000

# Container Healthcheck targeting the application health endpoint
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://127.0.0.1:${PORT:-3000}/health || exit 1

# Start production Node.js server
CMD ["node", "dist/server.js"]
