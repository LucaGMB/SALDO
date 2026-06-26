# Deployment

## Local development

### Prerequisites

- Java 17+
- Node.js 20+ and pnpm
- Docker and Docker Compose
- Google OAuth2 credentials (Client ID + Secret)

### 1. Start infrastructure

```bash
# Minimal docker-compose for local dev (postgres only)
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
| `GOOGLE_CLIENT_ID` | From Google Cloud Console |
| `GOOGLE_CLIENT_SECRET` | From Google Cloud Console |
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
   │         │         │ proxy /api/, /oauth2/, /login/
   │         │         ▼
   │         │    saldo-backend (Spring Boot, port 8080)
   │         │         │
   │         └──► saldo-backend (direct access for API / OAuth2 callback)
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
| `GOOGLE_CLIENT_ID` | Yes | from Google Cloud Console |
| `GOOGLE_CLIENT_SECRET` | Yes | from Google Cloud Console |
| `JWT_SECRET` | Yes | `openssl rand -base64 64` |
| `FRONTEND_URL` | Yes | `https://saldo.example.com` |
| `CORS_ALLOWED_ORIGINS` | Yes | `https://saldo.example.com` |
| `JPA_DDL_AUTO` | No | `update` (dev) or `validate` (prod) |
| `JWT_EXPIRATION_MS` | No | `900000` (15 min) |
| `REFRESH_TOKEN_EXPIRATION_DAYS` | No | `30` |
| `MINIO_ENABLED` | No | `false` |

### Frontend environment variables

| Variable | Required | Example |
|---|---|---|
| `BACKEND_URL` | Yes | `http://saldo-backend:8080` |

`BACKEND_URL` is the **internal Docker network address** of the backend container. nginx uses it to proxy `/api/`, `/oauth2/`, and `/login/` at runtime. It is substituted into the nginx config by `docker-entrypoint.sh` when the container starts — no image rebuild required when it changes.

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

### Google OAuth2 configuration

In Google Cloud Console → APIs & Services → Credentials:

- **Authorized JavaScript origins**: `https://saldo.example.com`
- **Authorized redirect URIs**: `https://api.saldo.example.com/login/oauth2/code/google`

The OAuth2 flow:
1. User clicks "Continue with Google" on the frontend
2. Browser `GET /oauth2/authorization/google` → nginx proxies to backend
3. Backend issues a 302 redirect to Google's auth page (browser follows directly)
4. Google calls `https://api.saldo.example.com/login/oauth2/code/google` directly (backend handles callback)
5. Backend generates JWT and redirects to `https://saldo.example.com/auth/callback?token=...`

### Vite proxy (development only)

The Vite dev server proxies `/api`, `/oauth2`, and `/login` to `localhost:8080`. This proxy is removed in the production build — nginx handles routing in production.
