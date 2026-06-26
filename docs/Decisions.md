# Architecture Decision Records

## ADR-001: JWT in localStorage + HttpOnly cookie for refresh token

**Decision:** Store the JWT access token in `localStorage` and the refresh token in an `HttpOnly SameSite=Lax` cookie.

**Rationale:** The access token needs to be read by JavaScript (to inject into API calls). The refresh token must be protected from JS access to reduce XSS exposure; an `HttpOnly` cookie is the standard solution. `SameSite=Lax` prevents CSRF on same-site navigations while still allowing cross-site redirects (needed for OAuth2 callback).

**Trade-off:** `localStorage` is still XSS-readable. The 15-minute access token TTL limits the damage window.

---

## ADR-002: Soft-delete for debts

**Decision:** Debts are never hard-deleted. Deletion sets `deleted = true`; all queries filter `WHERE deleted = false`.

**Rationale:** Financial records should be auditable. A user might delete a debt by mistake and expect recovery. Also, payment history and audit logs reference the debt by ID.

---

## ADR-003: Immutable payments

**Decision:** `Payment` has no setters. Once recorded, a payment cannot be modified.

**Rationale:** Financial records must be tamper-proof. If a payment was recorded incorrectly, the correct action is to record a correction entry, preserving the original audit trail.

---

## ADR-004: Interest calculated dynamically, not stored

**Decision:** `accruedInterest` and `balance` in `DebtDto` are computed at query time from the `InterestConfig` and payment history. The stored `originalAmount` is never modified.

**Rationale:** The original amount is an immutable fact. Interest calculation parameters (rate, frequency, start date) can change, and computing dynamically ensures the displayed balance always reflects current configuration.

---

## ADR-005: `DebtSummaryDto` vs `DebtDto`

**Decision:** List endpoints return `DebtSummaryDto` (no balance/interest computation). Detail endpoints return `DebtDto` (with computed balance and interest).

**Rationale:** Computing balance requires loading all payments per debt, which causes N+1 queries on list pages. A lightweight summary DTO avoids this while still showing enough information for a list view.

---

## ADR-006: TailwindCSS v3 (not v4)

**Decision:** Use TailwindCSS v3 despite v4 being available.

**Rationale:** shadcn/ui components are not yet compatible with TailwindCSS v4's new CSS-variable approach. Since the project uses shadcn/ui extensively, v3 is required for compatibility.

---

## ADR-007: No TypeScript enums

**Decision:** Use string literal union types (`type DebtStatus = 'ACTIVA' | 'VENCIDA' | ...`) instead of TypeScript enums.

**Rationale:** TypeScript's `erasableSyntaxOnly` compiler option (required to support `verbatimModuleSyntax`) forbids enums because they emit runtime JavaScript. String literal unions have the same type safety with zero runtime cost.

---

## ADR-008: Manual exchange rate always wins

**Decision:** When both `estimatedExchangeRate` and `manualExchangeRate` are set, `manualExchangeRate` is used for balance calculation.

**Rationale:** The system may populate an estimated rate from an external source, but the user's manually entered rate reflects the actual transaction rate they negotiated. Manual data is always more accurate for their specific situation.

---

## ADR-009: Last-write-wins for shared debt conflicts

**Decision:** When two users update a synchronized debt concurrently, the last write wins at the field level.

**Rationale:** For a debt-tracking application, the frequency of true concurrent conflicting edits is low. The complexity of optimistic locking + conflict resolution UI is not justified at this stage. The audit log preserves all changes for dispute resolution.

---

## ADR-010: Audit log with `REQUIRES_NEW` propagation

**Decision:** `AuditService.log()` runs in a separate transaction (`Propagation.REQUIRES_NEW`).

**Rationale:** If the parent business transaction rolls back due to an error, the audit entry should still be persisted. This ensures the audit trail captures even failed operations.
