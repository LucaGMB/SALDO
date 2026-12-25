#!/usr/bin/env bash
# Runs Saldo locally with made-up data: its own database, nothing shared with a real installation.
#   demo/demo.sh          start (Ctrl+C stops it, the data stays)
#   demo/demo.sh reset    start over with fresh data
set -euo pipefail
cd "$(dirname "$0")/.."

DB=saldo-demo-db
DB_PORT=${DEMO_DB_PORT:-55439}
export SERVER_PORT=${DEMO_API_PORT:-8089}
export DATABASE_URL="jdbc:postgresql://127.0.0.1:$DB_PORT/saldo" DATABASE_USERNAME=saldo DATABASE_PASSWORD=demo
# Only signs demo sessions on this computer, a new one on every start.
JWT_SECRET=$(openssl rand -base64 64 | tr -d '\n')
export JWT_SECRET
export CORS_ALLOWED_ORIGINS="http://localhost:${DEMO_PORT:-5180},http://127.0.0.1:${DEMO_PORT:-5180}"
export SALDO_API_URL="http://127.0.0.1:$SERVER_PORT"

[ "${1:-}" = reset ] && docker rm -f "$DB" >/dev/null 2>&1 || true
if ! docker start "$DB" >/dev/null 2>&1; then
  docker run -d --name "$DB" -p "127.0.0.1:$DB_PORT:5432" \
    -e POSTGRES_DB=saldo -e POSTGRES_USER=saldo -e POSTGRES_PASSWORD=demo postgres:16-alpine >/dev/null
fi
until docker exec "$DB" pg_isready -h 127.0.0.1 -U saldo -d saldo >/dev/null 2>&1; do
  docker start "$DB" >/dev/null 2>&1 || true # a previous run may still be stopping it
  sleep 0.5
done

trap 'kill $(jobs -p) 2>/dev/null; docker stop "$DB" >/dev/null 2>&1' EXIT

(cd backend && mvn -q package -DskipTests)
java -jar backend/target/saldo-backend-*.jar > backend/target/demo-api.log 2>&1 &
API=$!
until curl -fs "$SALDO_API_URL/actuator/health" >/dev/null 2>&1; do
  kill -0 $API 2>/dev/null || { echo "The API did not start, see backend/target/demo-api.log"; exit 1; }
  sleep 1
done
node demo/seed.mjs

[ -d frontend/node_modules ] || (cd frontend && pnpm install --frozen-lockfile)
cd frontend && pnpm exec vite --host 127.0.0.1 --port "${DEMO_PORT:-5180}" --strictPort
