# Architecture

SALDO follows a standard three-tier web architecture with a clear separation between frontend, backend API, and data/storage layer.

## High-level overview

```
┌──────────────────────────────────────────────────────────┐
│                     Browser / Client                     │
│          React 18 + TypeScript + TailwindCSS             │
│   TanStack Query · Zustand · react-hook-form · zod       │
└──────────────────────┬───────────────────────────────────┘
                       │ HTTPS / REST JSON
                       │ JWT Bearer token (localStorage)
                       │ HttpOnly refresh-token cookie
┌──────────────────────▼───────────────────────────────────┐
│              Spring Boot 3.3 REST API                    │
│           Spring Security 6 · Spring Data JPA            │
│   OAuth2 Google Login · JWT · OpenAPI / Swagger          │
└───────────┬───────────────────────────┬──────────────────┘
            │ JPA / JPQL                │ MinIO Java SDK
┌───────────▼──────────────┐  ┌────────▼─────────────────┐
│       PostgreSQL 16       │  │   MinIO (S3-compatible)  │
│  Relational data + UUIDs  │  │  Attachment file storage │
└──────────────────────────┘  └──────────────────────────┘
```

## Authentication flow

1. User clicks "Continue with Google" → browser navigates to `/oauth2/authorization/google`
2. Spring Security OAuth2 Client handles the Google consent screen
3. On success, `OAuth2SuccessHandler` generates a short-lived JWT access token (15 min) and a 30-day refresh token
4. Browser is redirected to `/auth/callback?token=<access_token>`; the refresh token is set as an `HttpOnly SameSite=Lax` cookie
5. `AuthCallbackPage` extracts the token, calls `GET /api/users/me`, and stores user + token in Zustand / localStorage
6. Subsequent API calls include `Authorization: Bearer <token>`
7. On 401 responses, the Axios interceptor calls `POST /api/auth/refresh` (which reads the HttpOnly cookie) and retries all queued requests with the new token

## Module structure (backend)

```
com.saldo
├── auth        – JWT, OAuth2, refresh tokens, security config
├── common      – CORS, OpenAPI, exceptions, pagination, utils
├── user        – User entity, profile, preferences
├── contact     – Personal address book
├── debt        – Core domain: Debt, interest, recurring, scheduler
├── payment     – Payment records, balance calculation
├── invitation  – Debt sharing via email token
├── attachment  – File uploads via MinIO
├── audit       – Immutable audit log
└── currency    – Supported currency enum
```

## Key design decisions

See [Decisions.md](Decisions.md) for the rationale behind each architectural choice.
