FROM node:24-alpine AS base
WORKDIR /app
COPY package*.json ./

# Dev: all dependencies, sources mounted by compose, hot reload.
FROM base AS dev
RUN npm ci
COPY . .
RUN mkdir -p /app/dist && chown -R node:node /app
USER node
EXPOSE 3000
CMD ["npm", "run", "start:dev"]

# Build: compiles TypeScript into dist/.
FROM base AS build
RUN npm ci
COPY . .
RUN npm run build

# Prod: production dependencies and compiled code only.
FROM base AS prod
ENV NODE_ENV=production
RUN npm ci --omit=dev
COPY --from=build /app/dist ./dist
USER node
EXPOSE 3000
CMD ["node", "dist/main"]
