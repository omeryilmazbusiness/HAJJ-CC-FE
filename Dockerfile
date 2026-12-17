# Build the SPA, then serve it with Caddy so that real HTTP security headers
# (HSTS, CSP, frame-ancestors, ...) are sent. Vite's header settings only
# apply to its dev server.
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Vite inlines VITE_* values at build time; Railway passes service variables
# as build arguments.
ARG VITE_API_BASE_URL
ARG VITE_TENANT_SLUG=emaar
ARG VITE_REQUIRED_PROFILE=GPM
ARG VITE_IDLE_TIMEOUT_MINUTES=30
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL \
    VITE_TENANT_SLUG=$VITE_TENANT_SLUG \
    VITE_REQUIRED_PROFILE=$VITE_REQUIRED_PROFILE \
    VITE_IDLE_TIMEOUT_MINUTES=$VITE_IDLE_TIMEOUT_MINUTES
RUN npm run build

FROM caddy:2-alpine
COPY --from=build /app/dist /srv
COPY Caddyfile /etc/caddy/Caddyfile
ENV PORT=8080
CMD ["caddy", "run", "--config", "/etc/caddy/Caddyfile", "--adapter", "caddyfile"]
