# Multi-target root Dockerfile for Event Ticket Booking System
# Build targets:
#   - frontend         : Nginx (non-root) serving React + Vite SPA on port 8080
#   - backend-migrate  : Prisma CLI image for database migrations
#   - backend          : Production Node.js Express + Prisma API on port 4000 (default)

FROM node:22-bookworm-slim AS node-base

# ------------------------------------------------------------------------------
# Frontend build & runtime
# ------------------------------------------------------------------------------
FROM node-base AS frontend-deps
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM frontend-deps AS frontend-build
ARG VITE_API_BASE_URL=http://localhost:4000/api
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}
COPY frontend/index.html frontend/tsconfig.json frontend/tsconfig.node.json frontend/vite.config.ts frontend/vitest.config.ts frontend/postcss.config.js frontend/tailwind.config.js ./
COPY frontend/src ./src
RUN npm run build

FROM nginx:1.27-alpine AS frontend
RUN sed -i '/^user[[:space:]]/d' /etc/nginx/nginx.conf \
  && rm -f /etc/nginx/conf.d/default.conf \
  && touch /var/run/nginx.pid \
  && chown -R nginx:nginx /var/cache/nginx /var/log/nginx /etc/nginx/conf.d /usr/share/nginx/html /var/run/nginx.pid
COPY --chown=nginx:nginx frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=frontend-build --chown=nginx:nginx /app/frontend/dist /usr/share/nginx/html
USER nginx
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
CMD ["nginx", "-g", "daemon off;"]

# ------------------------------------------------------------------------------
# Backend build, migrations & production runtime
# ------------------------------------------------------------------------------
FROM node-base AS backend-base
ENV CHECKPOINT_DISABLE=1
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

FROM backend-base AS backend-deps
WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --no-audit --no-fund || (rm -f package-lock.json && npm install --no-audit --no-fund)
COPY backend/prisma ./prisma
RUN ./node_modules/.bin/prisma generate

FROM backend-deps AS backend-migrate
USER node
CMD ["./node_modules/.bin/prisma", "migrate", "deploy"]

FROM backend-deps AS backend-build
COPY backend/tsconfig.json backend/tsconfig.typecheck.json ./
COPY backend/src ./src
RUN npm run build

FROM backend-deps AS backend-prod-deps
RUN npm prune --omit=dev && npm cache clean --force

FROM backend-base AS backend
ENV NODE_ENV=production
ENV PORT=4000
WORKDIR /app/backend
RUN mkdir -p prisma && chown -R node:node /app/backend
COPY --from=backend-prod-deps --chown=node:node /app/backend/node_modules ./node_modules
COPY --from=backend-deps --chown=node:node /app/backend/node_modules/.prisma ./node_modules/.prisma
COPY --from=backend-build --chown=node:node /app/backend/dist ./dist
COPY --chown=node:node backend/package.json ./package.json
COPY --chown=node:node backend/prisma/schema.prisma ./prisma/schema.prisma
USER node
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 4000) + '/api/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"
CMD ["node", "dist/server.js"]
