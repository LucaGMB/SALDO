#!/bin/sh
set -eu

# Substitute only ${BACKEND_URL} in the nginx config template.
# All other nginx variables ($host, $remote_addr, etc.) are left as-is.
envsubst '${BACKEND_URL}' \
  < /etc/nginx/conf.d/default.conf.template \
  > /etc/nginx/conf.d/default.conf

exec nginx -g 'daemon off;'
