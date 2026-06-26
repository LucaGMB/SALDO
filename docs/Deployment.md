# Deployment

## Local development

### Prerequisites

- Java 17+
- Node.js 20+ and pnpm
- Docker and Docker Compose
- Google OAuth2 credentials (Client ID + Secret)

### 1. Start infrastructure

Create a `docker-compose.yml` at the project root:

```yaml
version: '3.9'
services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: saldo
      POSTGRES_USER: saldo
      POSTGRES_PASSWORD: saldo
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data

  minio:
    image: minio/minio
    command: server /data --console-address ":9001"
    environment:
      MINIO_ROOT_USER: minioadmin
      MINIO_ROOT_PASSWORD: minioadmin
    ports:
      - "9000:9000"
      - "9001:9001"
    volumes:
      - minio_data:/data

volumes:
  postgres_data:
  minio_data:
```

```bash
docker compose up -d
```

### 2. Configure environment

Create `.env` (never commit this file):

```
DATABASE_URL=jdbc:postgresql://localhost:5432/saldo
DATABASE_USERNAME=saldo
DATABASE_PASSWORD=saldo

GOOGLE_CLIENT_ID=<your-google-client-id>
GOOGLE_CLIENT_SECRET=<your-google-client-secret>

JWT_SECRET=<min-32-byte-base64-encoded-secret>

FRONTEND_URL=http://localhost:5173
CORS_ALLOWED_ORIGINS=http://localhost:5173

MINIO_ENABLED=false
```

### 3. Start backend

```bash
cd backend
# Export env vars or set in IDE run config
export $(cat ../.env | xargs)
./mvnw spring-boot:run
```

### 4. Start frontend

```bash
cd frontend
pnpm install
pnpm dev
```

## Production deployment

### Environment variables

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | Yes | JDBC URL for PostgreSQL |
| `DATABASE_USERNAME` | Yes | DB username |
| `DATABASE_PASSWORD` | Yes | DB password |
| `GOOGLE_CLIENT_ID` | Yes | Google OAuth2 client ID |
| `GOOGLE_CLIENT_SECRET` | Yes | Google OAuth2 client secret |
| `JWT_SECRET` | Yes | Min 256-bit base64-encoded secret |
| `JWT_EXPIRATION_MS` | No | Access token TTL (default 900000 = 15 min) |
| `REFRESH_TOKEN_EXPIRATION_DAYS` | No | Refresh token TTL (default 30 days) |
| `FRONTEND_URL` | Yes | Frontend URL for OAuth2 redirects |
| `CORS_ALLOWED_ORIGINS` | Yes | Comma-separated frontend origins |
| `JPA_DDL_AUTO` | No | Hibernate DDL mode (default `update`, use `validate` in prod) |
| `MINIO_ENABLED` | No | Enable file attachments (default `false`) |
| `MINIO_ENDPOINT` | Cond. | MinIO endpoint if enabled |
| `MINIO_ACCESS_KEY` | Cond. | MinIO access key if enabled |
| `MINIO_SECRET_KEY` | Cond. | MinIO secret key if enabled |
| `MINIO_BUCKET` | Cond. | MinIO bucket name if enabled |

### Google OAuth2 setup

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create an OAuth 2.0 client (Web application)
3. Add authorized redirect URI: `https://yourdomain.com/login/oauth2/code/google`
4. Copy Client ID and Client Secret to your environment variables

### Frontend build

```bash
cd frontend
pnpm build
# Output is in frontend/dist/ — serve with nginx or any static host
```

### Vite proxy (development only)

The Vite dev config proxies `/api`, `/oauth2`, and `/login` to the backend. In production, the frontend and backend should either:
- Run behind the same nginx/reverse proxy, or
- The frontend is configured with the backend base URL via an environment variable
