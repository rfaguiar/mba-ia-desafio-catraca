FROM node:24.20.0-alpine AS dependencies
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/backend/package.json apps/backend/package.json
COPY apps/web/package.json apps/web/package.json
RUN npm ci

FROM node:24.20.0-alpine AS build
WORKDIR /app
COPY --from=dependencies /app/node_modules ./node_modules
COPY package.json package-lock.json tsconfig.base.json ./
COPY apps/backend ./apps/backend
WORKDIR /app/apps/backend
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build npm run prisma:generate
RUN npm run build

FROM node:24.20.0-alpine AS runtime-dependencies
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/backend/package.json apps/backend/package.json
COPY apps/web/package.json apps/web/package.json
RUN npm ci --omit=dev

FROM node:24.20.0-alpine AS runtime
WORKDIR /app/apps/backend
ENV NODE_ENV=production
COPY --from=runtime-dependencies /app/node_modules /app/node_modules
COPY --from=build /app/apps/backend/dist ./dist
COPY --from=build /app/apps/backend/generated ./generated
COPY tests/fixtures/f02/authorization-resources.json /app/tests/fixtures/f02/authorization-resources.json
USER node
EXPOSE 4000
CMD ["node", "dist/src/main.js"]
