#!/bin/sh
set -e

BACKEND_URL="${BACKEND_URL:-}"

if [ -z "$BACKEND_URL" ]; then
  echo "[entrypoint] ERROR: BACKEND_URL is not set or is empty" >&2
  echo "[entrypoint] Set BACKEND_URL=http://<backend-service>:8080 in Dokploy environment variables" >&2
  exit 1
fi

echo "[entrypoint] BACKEND_URL=$BACKEND_URL"

envsubst '${BACKEND_URL}' \
  < /etc/nginx/conf.d/default.conf.template \
  > /etc/nginx/conf.d/default.conf

nginx -t
echo "[entrypoint] nginx config generated, starting nginx..."
exec nginx -g 'daemon off;'
