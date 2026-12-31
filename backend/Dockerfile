# Build from the repository root so both npm projects are available.
FROM node:24-alpine AS ui
WORKDIR /frontend
COPY frontend/package*.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/index.html frontend/vite.config.js ./
COPY frontend/public ./public
COPY frontend/src ./src
RUN npm run build

FROM node:24-alpine
WORKDIR /backend
COPY backend/package*.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY backend/src ./src
COPY --from=ui /frontend/dist /frontend/dist
USER node
CMD ["node","src/server.js"]
