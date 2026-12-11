FROM		node:22.23.3-slim AS base

WORKDIR		/app/backend

# openssl is required by Prisma
RUN			apt-get update && apt-get install -y \
			openssl --no-install-recommends \
			&& rm -rf /var/lib/apt/lists/*

# ---- dev: all deps, hot reload (bind mount + compose target: dev) ----
FROM		base AS dev

COPY		package*.json ./
COPY		prisma ./prisma
COPY		prisma.config.ts ./

RUN			npm ci
RUN			npx prisma generate

COPY		tsconfig.json ./
COPY		src ./src
COPY		scripts/provision-db-role.js ./scripts/provision-db-role.js
COPY		scripts/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh

RUN			chmod +x /usr/local/bin/docker-entrypoint.sh

EXPOSE		3000

ENTRYPOINT	["/usr/local/bin/docker-entrypoint.sh"]
CMD			["npm", "run", "dev"]

# ---- build: compile TypeScript ----
FROM		base AS build

COPY		package*.json ./
COPY		prisma ./prisma
COPY		prisma.config.ts ./

RUN			npm ci
RUN			npx prisma generate

COPY		tsconfig.json ./
COPY		src ./src

RUN			npm run build

# ---- prod: production deps only, non-root ----
FROM		base AS prod

ENV			NODE_ENV=production

COPY		package*.json ./
RUN			npm ci --omit=dev

COPY		prisma ./prisma
COPY		prisma.config.ts ./
# prisma-client-js generates into node_modules/.prisma (+ @prisma/client)
RUN			node_modules/.bin/prisma generate

COPY --from=build /app/backend/dist ./dist
COPY		scripts/provision-db-role.js ./scripts/provision-db-role.js
COPY		scripts/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh

RUN			chmod +x /usr/local/bin/docker-entrypoint.sh \
			&& mkdir -p /app/uploads && chown node:node /app/uploads

USER		node

EXPOSE		3000

ENTRYPOINT	["/usr/local/bin/docker-entrypoint.sh"]
CMD			["node", "dist/index.js"]
