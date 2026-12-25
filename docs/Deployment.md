# Deployment

## Local development

### Prerequisites

- Java 17+
- Node.js 20+ and pnpm
- Docker

### 1. Start infrastructure

```bash
docker run -d \
  --name saldo-postgres \
  -e POSTGRES_DB=saldo \
  -e POSTGRES_USER=saldo \
  -e POSTGRES_PASSWORD=saldo \
  -p 5432:5432 \
  postgres:16-alpine
```

### 2. Configure environment

Copy and fill `backend/.env.example`:

```bash
cp backend/.env.example backend/.env
# Edit backend/.env with your values
```

Required values:

| Variable | Description |
|---|---|
| `DATABASE_URL` | `jdbc:postgresql://localhost:5432/saldo` |
| `JWT_SECRET` | `openssl rand -base64 64` |
| `FRONTEND_URL` | `http://localhost:5173` |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:5173` |

### 3. Start backend

```bash
cd backend
export $(grep -v '^#' .env | xargs)
./mvnw spring-boot:run
```

### 4. Start frontend

```bash
cd frontend
pnpm install
pnpm dev
```

App: `http://localhost:5173` — Backend API + Swagger: `http://localhost:8080`

---

## Dokploy deployment

SALDO runs as two independent services on Dokploy, each built from their own Dockerfile.

### Architecture

```
Internet
   │
   ├──► Dokploy Traefik (443/HTTPS)
   │         │
   │         ├──► saldo-frontend (nginx, port 80)
   │         │         │ proxy /api/
   │         │         ▼
   │         │    saldo-backend (Spring Boot, port 8080)
   │         │         │
   │         └──► saldo-backend (direct access for API)
   │
   └──► PostgreSQL (managed or self-hosted)
```

### Required services

| Service | Image / Source | Port | Notes |
|---|---|---|---|
| `saldo-backend` | `./backend/Dockerfile` | 8080 | Spring Boot API |
| `saldo-frontend` | `./frontend/Dockerfile` | 80 | nginx SPA |
| `postgres` | `postgres:16-alpine` | 5432 | Managed DB recommended |
| `minio` | `minio/minio` | 9000 | Optional, only if `MINIO_ENABLED=true` |

### Deployment order

1. **PostgreSQL** — must be running before the backend starts
2. **saldo-backend** — depends on PostgreSQL; expose with a public domain (e.g., `api.saldo.example.com`)
3. **saldo-frontend** — depends on backend being reachable; expose with the main domain (e.g., `saldo.example.com`)

### Backend environment variables

Set these in the Dokploy service environment tab.
See `backend/.env.example` for the full list with descriptions.

| Variable | Required | Example |
|---|---|---|
| `DATABASE_URL` | Yes | `jdbc:postgresql://postgres:5432/saldo` |
| `DATABASE_USERNAME` | Yes | `saldo` |
| `DATABASE_PASSWORD` | Yes | strong random value |
| `JWT_SECRET` | Yes | `openssl rand -base64 64` |
| `FRONTEND_URL` | Yes | `https://saldo.example.com` |
| `CORS_ALLOWED_ORIGINS` | Yes | `https://saldo.example.com` |
| `JPA_DDL_AUTO` | No | `update` (dev) or `validate` (prod) |
| `JWT_EXPIRATION_MS` | No | `900000` (15 min) |
| `REFRESH_TOKEN_EXPIRATION_DAYS` | No | `30` |
| `ALLOW_REGISTRATION` | No | `false`; accounts beyond the first need `true` |
| `COOKIE_SECURE` | Behind HTTPS | `true` |
| `TZ` | No | decides what day "today" is, e.g. `America/Argentina/Buenos_Aires` |
| `MINIO_ENABLED` | No | `false` |

### Frontend environment variables

| Variable | Required | Example |
|---|---|---|
| `BACKEND_URL` | Yes | `http://saldo-backend:8080` |

`BACKEND_URL` is the **internal Docker network address** of the backend container. nginx uses it to proxy `/api/` at runtime. It is substituted into the nginx config by `docker-entrypoint.sh` when the container starts — no image rebuild required when it changes.

### Ports exposed per service

| Service | Container port | Dokploy exposes |
|---|---|---|
| `saldo-backend` | `8080` | Dokploy assigns HTTPS via Traefik |
| `saldo-frontend` | `80` | Dokploy assigns HTTPS via Traefik |
| `postgres` | `5432` | Internal only (no public exposure) |

### Health checks

Both containers declare Docker `HEALTHCHECK` directives.

| Service | Endpoint | Interval | Start period |
|---|---|---|---|
| Backend | `GET /actuator/health` | 30s | 90s (JVM startup) |
| Frontend | `GET /index.html` | 30s | 10s |

Dokploy will wait for health checks to pass before marking a deployment as healthy.

### Vite proxy (development only)

The Vite dev server proxies `/api` to `SALDO_API_URL` (`http://localhost:8080` by default). nginx handles routing in production.

---

## Upgrading an installation from before expenses

1. Make a backup (below).
2. The compose file no longer ships a database password or a JWT secret. Set both in `.env`. `DATABASE_PASSWORD` must be the one the existing volume was created with: the old default is in the git history of `docker-compose.yml`. Change it later with `ALTER USER`.
3. `docker compose up -d --build`. Migration `V18` runs on start. Existing accounts, debts, payments and movements stay as they are.

## Backup and restore

The export under Settings only covers contacts, cards, debts and payments. A full backup is a copy of the database:

```bash
docker exec saldo-postgres pg_dump -U saldo -d saldo -Fc > saldo-$(date +%F).dump
```

To restore, stop the backend and load the file into an empty database:

```bash
docker compose stop backend
docker exec saldo-postgres dropdb -U saldo saldo
docker exec saldo-postgres createdb -U saldo saldo
docker exec -i saldo-postgres pg_restore -U saldo -d saldo --no-owner < saldo-2026-01-31.dump
docker compose start backend
```

The file holds everything you recorded, unencrypted. Keep it as private as the database.

## What leaves the server

Every 10 minutes the backend asks `dolarapi.com` and `criptoya.com` for public exchange rates. The requests carry no personal data. Nothing else is sent anywhere, unless you start a remote import from Settings.
