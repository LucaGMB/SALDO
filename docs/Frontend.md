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

Frontend dev server runs at `http://localhost:5173`. Proxies `/api` and `/oauth2` to `http://localhost:8080` via Vite proxy config.

## TypeScript config

- `verbatimModuleSyntax: true` — all type-only imports must use `import type`
- `noUnusedLocals: true`, `noUnusedParameters: true`
- `erasableSyntaxOnly: true` — no TypeScript enums; use string literal union types
- `baseUrl` aliased via `@/*` → `./src/*`; `ignoreDeprecations: "6.0"` silences TS5101

## Key architectural decisions

### Auth flow

1. Redirect to `/oauth2/authorization/google` (Spring handles OAuth2)
2. Spring redirects to `/auth/callback?token=<jwt>`
3. `AuthCallbackPage` stores token in localStorage → calls `GET /api/users/me` → sets Zustand state
4. `axios.ts` injects `Authorization: Bearer <token>` on every request
5. On 401, the interceptor calls `POST /api/auth/refresh` and retries all queued requests with the new token; on refresh failure, clears state and redirects to `/login`

### Data fetching

All server state lives in TanStack Query. Query keys follow the pattern `['resource', 'qualifier', id]`. Mutations call `queryClient.invalidateQueries` on success to keep data fresh.

### Stores (Zustand)

- `authStore` – current user + JWT token, bootstraps from localStorage on page load
- `themeStore` – light/dark/system preference, persisted to localStorage

### Forms

`react-hook-form` with `zodResolver`. Number inputs use `z.number()` + manual `e.target.valueAsNumber` binding (not `z.coerce.number()` due to hookform resolvers v5 incompatibility).

## Directory structure

```
src/
├── api/          – Axios request functions by domain
├── components/   – Shared UI components (shadcn/ui wrappers + app components)
│   ├── layout/   – AppLayout, PublicLayout
│   └── ui/       – shadcn/ui primitives
├── hooks/        – Custom React hooks
├── i18n/         – es.ts, en.ts translations; index.ts setup
├── lib/          – axios.ts, utils.ts
├── pages/        – Route-level components
│   ├── debts/    – CreateDebtDialog
│   └── settings/ – ProfilePage, LanguagePage, ThemePage, CurrencyPage
├── store/        – Zustand stores
└── types/        – Shared TypeScript types (api.ts)
```

## Internationalization

- Default language: Spanish (`es`)
- Supported: Spanish + English (`en`)
- Language detected from `navigator.language`, overridable via Settings
- All UI strings live in `i18n/es.ts` and `i18n/en.ts`; no hardcoded user-visible strings

## Theming

TailwindCSS dark mode via `class` strategy. Three options: Light, Dark, System. `themeStore` applies the `dark` class to `<html>` and persists the choice.
