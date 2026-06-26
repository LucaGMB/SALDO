# SALDO

Debt and obligation tracking system with synchronization between users.

> **SALDO** stands for **Saldo Administra Liquidaciones, Deudas y Obligaciones**.

---

## Stack

- **Backend**: Java 17 + Spring Boot 3 + Spring Security (OAuth2 Google + JWT)
- **Database**: PostgreSQL
- **Storage**: MinIO (S3 compatible)
- **Frontend**: React + TypeScript + Vite + TailwindCSS *(in progress)*

## Getting started

Copy the example environment file and fill in the required values:

```bash
cp backend/.env.example backend/.env
```

Required variables:

| Variable | Description |
|---|---|
| `DATABASE_URL` | PostgreSQL JDBC URL |
| `DATABASE_USERNAME` | DB username |
| `DATABASE_PASSWORD` | DB password |
| `GOOGLE_CLIENT_ID` | Google OAuth2 client ID |
| `GOOGLE_CLIENT_SECRET` | Google OAuth2 client secret |
| `JWT_SECRET` | Base64-encoded secret (min 256 bits) |

Generate a JWT secret:

```bash
openssl rand -base64 64
```

Run the backend:

```bash
cd backend
set -a && source .env && set +a
mvn spring-boot:run
```

The API will be available at `http://localhost:8080`.

## OAuth2 redirect URI

Register the following URI in your Google Cloud Console credentials:

```
http://localhost:8080/login/oauth2/code/google
```
