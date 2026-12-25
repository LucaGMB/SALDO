# Frontend

## Stack

| Layer | Technology |
|---|---|
| Language | TypeScript 5.x |
| Framework | React 18 |
| Build tool | Vite 8 |
| Styling | TailwindCSS v3 + shadcn/ui |
| Routing | React Router v7 |
| Data fetching | TanStack Query v5 |
| Global state | Zustand v5 |
| Forms | react-hook-form v7 + zod |
| i18n | i18next + react-i18next |
| HTTP client | Axios |

## Running locally

```bash
cd frontend
pnpm install
pnpm dev
```

Frontend dev server runs at `http://localhost:5173`. Proxies `/api` to `SALDO_API_URL` (`http://localhost:8080` by default) via Vite proxy config.

## TypeScript config

- `verbatimModuleSyntax: true` — all type-only imports must use `import type`
- `noUnusedLocals: true`, `noUnusedParameters: true`
- `erasableSyntaxOnly: true` — no TypeScript enums; use string literal union types
- `baseUrl` aliased via `@/*` → `./src/*`; `ignoreDeprecations: "6.0"` silences TS5101

## Key architectural decisions

### Auth flow

1. `LoginPage` posts email and password to `/api/v1/auth/login`. The first account is created there too; after it, registration is closed unless `ALLOW_REGISTRATION=true`
2. The backend answers with a JWT access token (15 min), kept only in memory, and sets a 30-day refresh token as an `HttpOnly SameSite=Lax` cookie
3. API calls include `Authorization: Bearer <token>`
4. On page load, on a 401 and shortly before expiry, `refreshSession()` in `axios.ts` calls `POST /api/v1/auth/refresh`. The refresh token works once, so simultaneous callers share one request
5. If the refresh fails the user goes back to `/login`

### Data fetching

All server state lives in TanStack Query. Query keys follow the pattern `['resource', 'qualifier', id]`. Mutations call `queryClient.invalidateQueries` on success to keep data fresh.

### Stores (Zustand)

- `authStore` – current user
- `entryStore` – which entry sheet is open
- `themeStore` – light/dark/system preference, persisted to localStorage

### Forms

`react-hook-form` with `zodResolver`. Number inputs use `z.number()` + manual `e.target.valueAsNumber` binding (not `z.coerce.number()` due to hookform resolvers v5 incompatibility).

## Directory structure

```
src/
├── api/          – Axios request functions by domain
├── components/   – Shared UI components (shadcn/ui wrappers + app components)
│   ├── finance/  – lines, sheets and sentence fields of the money screens
│   ├── layout/   – AppLayout, PublicLayout
│   └── ui/       – shadcn/ui primitives
├── hooks/        – Custom React hooks
├── i18n/         – es.ts, en.ts translations; index.ts setup
├── lib/          – axios.ts, utils.ts
├── pages/        – Route-level components
│   ├── entry/    – load an expense, income or transfer
│   ├── debts/    – BalancesPage, CreateDebtDialog
│   └── settings/ – ProfilePage, LanguagePage, ThemePage, CurrencyPage
├── store/        – Zustand stores
└── types/        – Shared TypeScript types (api.ts)
```

## Internationalization

- Default language: Spanish (`es`)
- Supported: Spanish + English (`en`)
- Language detected from `navigator.language`, overridable via Settings
- All UI strings live in `i18n/es.ts` and `i18n/en.ts`; except the expense, planning, cards, savings and balances screens, which are Spanish only

## Theming

TailwindCSS dark mode via `class` strategy. Three options: Light, Dark (default), System. `themeStore` applies the `dark` class to `<html>` and persists the choice.
