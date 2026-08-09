# ---- Build stage ----
FROM node:20-alpine AS build
WORKDIR /app

# Install dependencies (cached unless lockfile changes).
COPY package.json package-lock.json* ./
RUN npm install

# Build the static bundle. VITE_API_BASE is baked in at build time; leave empty
# to use same-origin requests proxied by nginx.
ARG VITE_API_BASE=""
ENV VITE_API_BASE=${VITE_API_BASE}
COPY . .
RUN npm run build

# ---- Runtime stage ----
FROM nginx:1.27-alpine AS runtime

# Backend upstream is templated at container start from ANNET_OIL_UPSTREAM.
ENV ANNET_OIL_UPSTREAM=http://annet-oil:8080
COPY nginx.conf /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
