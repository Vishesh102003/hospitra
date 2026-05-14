# ─────────────────────────────────────────────────────────────────────────
# Frontend build — Vite static assets served by nginx.
# Default target. Build with:  docker build -t hospitra/web .
# ─────────────────────────────────────────────────────────────────────────
FROM node:20-alpine AS web-build
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
# VITE_* env vars must be present at build time to be inlined into the bundle.
ARG VITE_GOOGLE_MAPS_API_KEY
ARG VITE_API_URL
ENV VITE_GOOGLE_MAPS_API_KEY=$VITE_GOOGLE_MAPS_API_KEY
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

FROM nginx:stable-alpine AS web
COPY --from=web-build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
HEALTHCHECK CMD wget -q --spider http://127.0.0.1/healthz || exit 1
CMD ["nginx", "-g", "daemon off;"]

# ─────────────────────────────────────────────────────────────────────────
# API server — Node 20 LTS, production deps only.
# Build with:  docker build --target api -t hospitra/api .
# ─────────────────────────────────────────────────────────────────────────
FROM node:20-alpine AS api
WORKDIR /app
COPY server/package*.json ./server/
RUN cd server && npm ci --omit=dev
COPY server ./server
COPY public ./public
# uploads/ is public provider media; private_uploads/ is for KYC documents.
RUN mkdir -p ./uploads ./private_uploads
ENV NODE_ENV=production
EXPOSE 3001
HEALTHCHECK CMD wget -q --spider http://127.0.0.1:3001/api/health || exit 1
CMD ["node", "server/index.js"]
