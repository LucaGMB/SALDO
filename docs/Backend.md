# Backend

## Stack

| Layer | Technology |
|---|---|
| Language | Java 17 |
| Framework | Spring Boot 3.3.4 |
| Security | Spring Security 6 + OAuth2 Client |
| Persistence | Spring Data JPA + Hibernate 6 |
| Database | PostgreSQL 16 |
| File storage | MinIO (S3-compatible) |
| JWT | JJWT 0.12.6 |
| API docs | springdoc-openapi 2.6.0 |
| Scheduler | Spring `@EnableScheduling` |

## Running locally

```bash
# Start PostgreSQL
docker run -d --name saldo-postgres \
  -e POSTGRES_DB=saldo -e POSTGRES_USER=saldo -e POSTGRES_PASSWORD=saldo \
  -p 5432:5432 postgres:16-alpine

# Run the application
./mvnw spring-boot:run
# or via IDE with the application.yml environment
```

API is available at `http://localhost:8080`. Swagger UI is at `http://localhost:8080/swagger-ui.html`.

## Configuration

Key properties in `application.yml`:

```yaml
app:
  jwt:
    secret: <min-256-bit-base64-secret>
    access-expiration-ms: 900000      # 15 minutes
    refresh-expiration-days: 30
  cors:
    allowed-origins: http://localhost:5173
  minio:
    enabled: false                    # set true to enable attachments
    url: http://localhost:9000
    access-key: minioadmin
    secret-key: minioadmin
    bucket: saldo-attachments
```

## Domain model

### Debt

Central entity. Key fields:
- `originalAmount` / `originalCurrency` – immutable after creation
- `settlementCurrency` – currency debts are settled in
- `estimatedExchangeRate` / `manualExchangeRate` – manual always wins
- `interestConfig` (`@Embedded`) – simple or compound interest
- `recurringConfig` (`@Embedded`) – installment generation
- `status` – `BORRADOR | PENDIENTE | PENDIENTE_CONFIRMACION | ACTIVA | PARCIALMENTE_PAGADA | PAGADA | VENCIDA | ARCHIVADA`
- `archived` (boolean) – soft-archive flag set together with `ARCHIVADA` status
- `deleted` (boolean) – soft-delete, never hard-deletes

### Payment

Immutable once created (no setters). Records a single payment against a debt.

### Invitation

Token-based email invitation for debt sharing. Expires after 7 days. Status: `PENDIENTE | ACEPTADA | RECHAZADA | CANCELADA | EXPIRADA`.

### AuditLog

Append-only. Written with `Propagation.REQUIRES_NEW` to survive parent transaction rollbacks.

## Security

- JWT access token: 15 min, stored in localStorage by the frontend
- Refresh token: 30 days, SHA-256 hash stored in DB, sent via `HttpOnly SameSite=Lax` cookie
- Refresh token rotation: each use revokes the old token and issues a new one
- `SessionCreationPolicy.IF_REQUIRED` (needed for OAuth2 state parameter management)
- CORS: configured in `CorsConfig`, `allowCredentials = true`, `Cookie` in allowed headers

## Scheduled jobs

`DebtStatusScheduler` runs daily at 01:00 AM and marks all `ACTIVA` and `PARCIALMENTE_PAGADA` debts whose `dueDate <= today` as `VENCIDA`.

## Pagination

All list endpoints return `PageResponse<T>`:
```json
{
  "content": [...],
  "page": 0,
  "size": 20,
  "totalElements": 42,
  "totalPages": 3,
  "last": false
}
```

Debt list parameters: `page`, `size`, `sortBy` (default `createdAt`), `sortDir` (default `desc`), `status` (optional), `showArchived` (default `false`).

## Database indexes

All major query columns are indexed: user foreign keys, status fields, email fields, `createdAt`/`updatedAt`, refresh token hash.
