# ---- Build stage ----
FROM node:20-alpine AS build
WORKDIR /app

# Enable pnpm via corepack (matches version from package.json engines field)
RUN corepack enable

# Install dependencies first for layer caching
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

# Copy source and build
COPY . .
RUN pnpm build

# ---- Serve stage ----
FROM nginx:1.27-alpine AS runtime

# Remove the default nginx config
RUN rm /etc/nginx/conf.d/default.conf

# Copy the nginx config as a template (BACKEND_URL will be substituted at runtime)
COPY nginx.conf /etc/nginx/conf.d/default.conf.template

# Copy the built SPA assets
COPY --from=build /app/dist /usr/share/nginx/html

# Copy and set up the entrypoint that runs envsubst before nginx starts
COPY docker-entrypoint.sh /docker-entrypoint.sh
RUN chmod +x /docker-entrypoint.sh

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://localhost/index.html || exit 1

ENTRYPOINT ["/docker-entrypoint.sh"]
