# SALDO

> **SALDO** — **S**aldo **A**dministra **L**iquidaciones, **D**eudas y **O**bligaciones

Aplicacion web para registrar, gestionar y liquidar deudas entre personas. Soporta multi-moneda, interes simple/compuesto, cuotas recurrentes, invitaciones a deudas compartidas y un historial de auditoria completo.

---

## Caracteristicas

- **Registro de deudas** con monto, moneda, vencimiento y participantes (acreedor/deudor)
- **Multi-moneda** — ARS, USD, EUR, BRL, UYU, USDT con tipo de cambio manual o estimado
- **Interes** — simple o compuesto, con frecuencia de acumulacion configurable
- **Deudas recurrentes** — generacion automatica de cuotas semanales, mensuales o anuales
- **Pagos parciales** — saldo pendiente calculado dinamicamente en cada consulta
- **Invitaciones** — invita a otros usuarios por email para sincronizar una deuda compartida
- **Adjuntos** — subida de archivos por deuda via MinIO (S3-compatible)
- **Historial de auditoria** — registro inmutable de cada cambio de estado o valor
- **Panel de control** — resumen de deudas activas, vencidas y actividad reciente
- **Bilingue** — interfaz en espanol (por defecto) e ingles
- **Temas** — modo claro, oscuro o segun el sistema
- **Seguridad** — Google OAuth2 + JWT (15 min) + refresh token rotativo (30 dias, HttpOnly cookie)

## Stack

| Capa | Tecnologia |
|---|---|
| Backend | Java 17 · Spring Boot 3.3 · Spring Security 6 · Spring Data JPA |
| Base de datos | PostgreSQL 16 |
| Almacenamiento | MinIO (S3-compatible) |
| Frontend | React 18 · TypeScript · Vite · TailwindCSS v3 · shadcn/ui |
| Estado | TanStack Query · Zustand |
| Formularios | react-hook-form · zod |
| i18n | i18next · react-i18next |
| Auth | Google OAuth2 · JWT (JJWT 0.12) |

## Arquitectura

```
Browser (React) ──REST/JSON──► Spring Boot API ──JPA──► PostgreSQL
                                                └──MinIO SDK──► MinIO
```

Ver [docs/Architecture.md](docs/Architecture.md) para el diagrama completo y el flujo de autenticacion.

## Estructura del proyecto

```
saldo/
├── backend/          Spring Boot API
│   └── src/main/java/com/saldo/
│       ├── auth/     JWT, OAuth2, refresh tokens
│       ├── debt/     Dominio principal
│       ├── payment/  Pagos e historial
│       ├── invitation/ Invitaciones por email
│       ├── contact/  Libreta de contactos
│       ├── attachment/ Archivos adjuntos (MinIO)
│       ├── audit/    Historial de cambios
│       ├── user/     Perfil y preferencias
│       └── common/   Configuracion, excepciones, paginacion
├── frontend/         React + TypeScript
│   └── src/
│       ├── api/      Llamadas HTTP por dominio
│       ├── pages/    Vistas de cada ruta
│       ├── components/ Componentes UI reutilizables
│       ├── store/    Estado global (Zustand)
│       ├── i18n/     Traducciones ES + EN
│       └── types/    Tipos TypeScript compartidos
├── docs/             Documentacion tecnica
└── infra/            Configuracion de infraestructura
```

## Requisitos

- Java 17+
- Node.js 20+ y pnpm
- Docker
- Credenciales de Google OAuth2

## Desarrollo local

### 1. Infraestructura

```bash
docker run -d --name saldo-postgres \
  -e POSTGRES_DB=saldo -e POSTGRES_USER=saldo -e POSTGRES_PASSWORD=saldo \
  -p 5432:5432 postgres:16-alpine
```

### 2. Backend

```bash
cd backend
# Copiar y completar variables de entorno
cp .env.example .env   # completar con tus valores
export $(cat .env | xargs)
./mvnw spring-boot:run
```

API disponible en `http://localhost:8080`. Swagger UI en `http://localhost:8080/swagger-ui.html`.

### 3. Frontend

```bash
cd frontend
pnpm install
pnpm dev
```

App disponible en `http://localhost:5173`.

### Variables de entorno requeridas

| Variable | Descripcion |
|---|---|
| `DATABASE_URL` | JDBC URL de PostgreSQL |
| `DATABASE_USERNAME` | Usuario de la DB |
| `DATABASE_PASSWORD` | Contrasena de la DB |
| `GOOGLE_CLIENT_ID` | Client ID de Google OAuth2 |
| `GOOGLE_CLIENT_SECRET` | Client Secret de Google OAuth2 |
| `JWT_SECRET` | Secreto base64 (minimo 256 bits) |
| `FRONTEND_URL` | URL del frontend (ej: `http://localhost:5173`) |
| `CORS_ALLOWED_ORIGINS` | Origins permitidos por CORS |

Generar un secreto JWT:
```bash
openssl rand -base64 64
```

### Google OAuth2

Registrar el siguiente URI de redireccion en Google Cloud Console:
```
http://localhost:8080/login/oauth2/code/google
```

Ver [docs/Deployment.md](docs/Deployment.md) para guia completa de produccion.

## Documentacion

| Documento | Descripcion |
|---|---|
| [Architecture.md](docs/Architecture.md) | Diagrama de arquitectura y flujo de auth |
| [Backend.md](docs/Backend.md) | Guia del backend: dominio, seguridad, scheduler |
| [Frontend.md](docs/Frontend.md) | Guia del frontend: stack, estructura, convenciones |
| [API.md](docs/API.md) | Referencia de endpoints REST |
| [Deployment.md](docs/Deployment.md) | Configuracion local y produccion |
| [Contributing.md](docs/Contributing.md) | Guia de contribucion |
| [Decisions.md](docs/Decisions.md) | Decisiones de arquitectura (ADRs) |

## Roadmap

- [ ] Notificaciones por email (vencimientos, invitaciones)
- [ ] Tipos de cambio automaticos via API externa
- [ ] App movil (React Native)
- [ ] Exportacion a PDF/Excel
- [ ] Reportes y graficos por periodo
- [ ] Soporte para grupos (deuda entre multiples personas)

## Licencia

MIT. Ver [LICENSE](LICENSE).
