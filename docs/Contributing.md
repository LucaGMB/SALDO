# Contributing

## Prerequisites

- Java 17+
- Node.js 20+ and pnpm
- Docker and Docker Compose
- An IDE with Lombok support (IntelliJ IDEA recommended)

## Setting up the dev environment

Follow the steps in [Deployment.md](Deployment.md#local-development).

## Branch convention

```
main          – stable, always deployable
feat/<name>   – new feature
fix/<name>    – bug fix
refactor/<name>
docs/<name>
```

Open a Pull Request against `main`. Squash-merge is preferred for feature branches.

## Commit messages

Follow [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<optional-scope>): <short description in English>
```

Valid types: `feat`, `fix`, `docs`, `refactor`, `style`, `test`, `chore`, `perf`, `ci`, `build`.

Examples:
```
feat(debt): add installment generation for recurring debts
fix(auth): revoke refresh token on logout
docs: add deployment guide
```

## Backend conventions

- Entities use `@GeneratedValue(strategy = GenerationType.UUID)`
- Soft-delete via `deleted = true`; never hard-delete user data
- All list endpoints return `PageResponse<T>`
- Validation via `@Valid` on request bodies and record components
- Audit all state changes via `AuditService.log()`
- Use `@Slf4j` + SLF4J for logging; no `System.out.println`
- New service methods need `@Transactional` or `@Transactional(readOnly = true)`

## Frontend conventions

- No TypeScript enums — use string literal union types
- All type-only imports must use `import type`
- No hardcoded user-visible strings — use `t('key')` from `react-i18next`
- Number inputs: use `z.number()` (not `z.coerce.number()`) and bind manually with `e.target.valueAsNumber`
- New query keys follow `['resource', 'qualifier', id]`

## Before opening a PR

```bash
# Backend
cd backend
./mvnw verify

# Frontend
cd frontend
pnpm typecheck   # tsc --noEmit
pnpm build       # must succeed with zero errors
```

Fix all lint and type errors before requesting review.
