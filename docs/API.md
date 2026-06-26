# API Reference

The full interactive API is available via Swagger UI at `http://localhost:8080/swagger-ui.html` when the backend is running. The OpenAPI JSON is at `http://localhost:8080/v3/api-docs`.

This document provides a high-level overview of each endpoint group.

## Authentication

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/oauth2/authorization/google` | — | Start Google OAuth2 flow |
| POST | `/api/auth/refresh` | Cookie | Refresh JWT access token |
| POST | `/api/auth/logout` | Cookie | Revoke refresh token |

### JWT

Pass the access token in the `Authorization` header:
```
Authorization: Bearer <access_token>
```

The refresh token is automatically sent via the `HttpOnly` cookie on calls to `/api/auth`.

## Users

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/users/me` | JWT | Get current user profile |
| PATCH | `/api/users/me` | JWT | Update display name, preferred currency, avatar URL |

## Contacts

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/contacts` | JWT | List contacts (paginated) |
| POST | `/api/contacts` | JWT | Create contact |
| GET | `/api/contacts/{id}` | JWT | Get contact |
| PUT | `/api/contacts/{id}` | JWT | Update contact |
| DELETE | `/api/contacts/{id}` | JWT | Delete contact |

## Debts

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/debts` | JWT | List debts (paginated, filterable) |
| POST | `/api/debts` | JWT | Create debt |
| GET | `/api/debts/{id}` | JWT | Get debt detail (with balance + interest) |
| PATCH | `/api/debts/{id}` | JWT | Update debt |
| POST | `/api/debts/{id}/archive` | JWT | Archive debt |
| DELETE | `/api/debts/{id}` | JWT | Soft-delete debt |

### Debt list query params

| Param | Default | Description |
|---|---|---|
| `page` | `0` | Page number (0-indexed) |
| `size` | `20` | Page size |
| `sortBy` | `createdAt` | Sort field (`createdAt`, `updatedAt`, `originalAmount`, `dueDate`) |
| `sortDir` | `desc` | Sort direction: `asc` or `desc` |
| `status` | — | Filter by status enum value |
| `showArchived` | `false` | Include archived debts |

## Payments

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/debts/{id}/payments` | JWT | List payments for a debt |
| POST | `/api/debts/{id}/payments` | JWT | Record a payment |

Payments are immutable — no update or delete endpoints.

## Invitations

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/invitations/sent` | JWT | List sent invitations (paginated) |
| GET | `/api/invitations/received` | JWT | List received invitations (paginated) |
| POST | `/api/invitations` | JWT | Send an invitation |
| DELETE | `/api/invitations/{id}` | JWT | Cancel a sent invitation |
| GET | `/api/invitations/preview/{token}` | — | Preview invitation (public) |
| POST | `/api/invitations/{token}/accept` | JWT | Accept an invitation |
| POST | `/api/invitations/{token}/decline` | JWT | Decline an invitation |

## Attachments

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/debts/{id}/attachments` | JWT | List attachments |
| POST | `/api/debts/{id}/attachments` | JWT | Upload attachment (multipart) |
| GET | `/api/debts/{id}/attachments/{attachmentId}` | JWT | Download attachment |
| DELETE | `/api/debts/{id}/attachments/{attachmentId}` | JWT | Delete attachment |

Attachments require MinIO to be enabled (`app.minio.enabled=true`).

## Audit

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/audit` | JWT | Query audit log by entity type and ID |

### Audit query params

| Param | Description |
|---|---|
| `entityType` | e.g., `DEBT`, `PAYMENT` |
| `entityId` | UUID of the entity |
| `page`, `size` | Pagination |

## Error responses

All errors follow a consistent shape:

```json
{
  "status": 404,
  "error": "Not Found",
  "message": "Deuda no encontrada",
  "path": "/api/debts/123e4567-e89b-12d3-a456-426614174000",
  "timestamp": "2026-06-25T12:00:00Z"
}
```

Common status codes:
- `400` – Validation error or bad request
- `401` – Missing or expired JWT
- `403` – Action not permitted for current user
- `404` – Resource not found
- `409` – Conflict (e.g., duplicate invitation)
- `500` – Internal server error
