# Architecture

SALDO follows a standard three-tier web architecture with a clear separation between frontend, backend API, and data/storage layer.

## High-level overview

```
┌──────────────────────────────────────────────────────────┐
│                     Browser / Client                     │
│          React 19 + TypeScript + TailwindCSS             │
│   TanStack Query · Zustand · react-hook-form · zod       │
└──────────────────────┬───────────────────────────────────┘
                       │ HTTPS / REST JSON
                       │ JWT Bearer token (in memory)  
                       │ HttpOnly refresh-token cookie
┌──────────────────────▼───────────────────────────────────┐
│              Spring Boot 3.3 REST API                    │
│           Spring Security 6 · Spring Data JPA            │
│   Email + password · JWT · OpenAPI / Swagger             │
└───────────┬───────────────────────────┬──────────────────┘
            │ JPA / JPQL                │ MinIO Java SDK
┌───────────▼──────────────┐  ┌────────▼─────────────────┐
│       PostgreSQL 16       │  │   MinIO (S3-compatible)  │
│  Relational data + UUIDs  │  │  Attachment file storage │
└──────────────────────────┘  └──────────────────────────┘
```

## Authentication flow

1. `LoginPage` posts email and password to `/api/v1/auth/login`. The first account is created there too; after it, registration is closed unless `ALLOW_REGISTRATION=true`
2. The backend answers with a JWT access token (15 min), kept only in memory, and sets a 30-day refresh token as an `HttpOnly SameSite=Lax` cookie
3. API calls include `Authorization: Bearer <token>`
4. On page load, on a 401 and shortly before expiry, `refreshSession()` in `axios.ts` calls `POST /api/v1/auth/refresh`. The refresh token works once, so simultaneous callers share one request
5. If the refresh fails the user goes back to `/login`

## Module structure (backend)

```
com.saldo
├── auth        – JWT, refresh tokens
├── expense     – expenses, installments, card statements, fixed expenses
├── planning    – free until payday, savings and goals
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
