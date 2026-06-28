# API Reference

The full interactive API is available via Swagger UI at `http://localhost:8080/swagger-ui.html` when the backend is running. The OpenAPI JSON is at `http://localhost:8080/v3/api-docs`.

This document provides a high-level overview of each endpoint group.

All endpoints are prefixed with `/api/v1/`.

## Authentication

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/oauth2/authorization/google` | — | Start Google OAuth2 flow |
| POST | `/api/v1/auth/refresh` | Cookie | Refresh JWT access token |
| POST | `/api/v1/auth/logout` | Cookie | Revoke refresh token |

### JWT

Pass the access token in the `Authorization` header:
```
Authorization: Bearer <access_token>
```

The refresh token is automatically sent via the `HttpOnly` cookie on calls to `/api/v1/auth`.

## Users

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/v1/users/me` | JWT | Get current user profile |
| PATCH | `/api/v1/users/me` | JWT | Update display name, preferred currency, number format |
| GET | `/api/v1/users/search?email=` | JWT | Search user by email |

## Contacts

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/v1/contacts` | JWT | List contacts (paginated) |
| POST | `/api/v1/contacts` | JWT | Create contact |
| GET | `/api/v1/contacts/{id}` | JWT | Get contact |
| PATCH | `/api/v1/contacts/{id}` | JWT | Update contact |
| DELETE | `/api/v1/contacts/{id}` | JWT | Delete contact |
| POST | `/api/v1/contacts/{id}/invite` | JWT | Invite contact to platform |
| GET | `/api/v1/contacts/{id}/debts` | JWT | List debts for a contact |
| GET | `/api/v1/contacts/balances` | JWT | Get aggregated balances per contact |

## Debts

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/v1/debts` | JWT | List debts (paginated, filterable) |
| POST | `/api/v1/debts` | JWT | Create debt |
| GET | `/api/v1/debts/stats` | JWT | Get debt statistics |
| GET | `/api/v1/debts/{id}` | JWT | Get debt detail (with balance + interest) |
| PATCH | `/api/v1/debts/{id}` | JWT | Update debt (partial) |
| PATCH | `/api/v1/debts/{id}/archive` | JWT | Archive debt |
| DELETE | `/api/v1/debts/{id}` | JWT | Soft-delete debt (archives it) |
| GET | `/api/v1/debts/{id}/installments` | JWT | List installments for a parent debt |
| POST | `/api/v1/debts/bulk-payments` | JWT | Bulk-pay multiple debts |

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
| GET | `/api/v1/debts/{debtId}/payments` | JWT | List payments for a debt |
| POST | `/api/v1/debts/{debtId}/payments` | JWT | Record a payment |
| GET | `/api/v1/payments/{id}` | JWT | Get a single payment |

Payments are immutable — no update or delete endpoints.

## Invitations

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/v1/invitations/sent` | JWT | List sent invitations (paginated) |
| GET | `/api/v1/invitations/received` | JWT | List received invitations (paginated) |
| POST | `/api/v1/invitations` | JWT | Send an invitation |
| DELETE | `/api/v1/invitations/{id}` | JWT | Cancel a sent invitation |
| GET | `/api/v1/invitations/preview/{token}` | — | Preview invitation (public) |
| POST | `/api/v1/invitations/{token}/accept` | JWT | Accept an invitation |
| POST | `/api/v1/invitations/{token}/decline` | JWT | Decline an invitation |

## Attachments

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/v1/debts/{debtId}/attachments` | JWT | List attachments for a debt |
| POST | `/api/v1/debts/{debtId}/attachments/uploads` | JWT | Initiate upload (returns presigned URL) |
| GET | `/api/v1/payments/{paymentId}/attachments` | JWT | List attachments for a payment |
| POST | `/api/v1/payments/{paymentId}/attachments/uploads` | JWT | Initiate upload for payment attachment |
| GET | `/api/v1/attachments/{id}/download` | JWT | Get presigned download URL |
| DELETE | `/api/v1/attachments/{id}` | JWT | Delete attachment |

Attachments require MinIO to be enabled (`app.minio.enabled=true`).

## Audit

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/v1/audit` | JWT | Query audit log by entity type and ID |

### Audit query params

| Param | Description |
|---|---|
| `entityType` | e.g., `DEBT`, `PAYMENT`, `CONTACT` |
| `entityId` | UUID of the entity |
| `page`, `size` | Pagination |

## Error responses

All errors follow a consistent shape:

```json
{
  "status": 404,
  "error": "Not Found",
  "message": "Deuda no encontrada",
  "path": "/api/v1/debts/123e4567-e89b-12d3-a456-426614174000",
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
