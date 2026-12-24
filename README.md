# SALDO

Finanzas personales que se instalan en tu propia maquina. Responde primero una pregunta: **cuanto te queda libre hasta cobrar**.

Saldo solo registra y calcula. No se conecta a bancos y no puede transferir, pagar, comprar ni vender: no existe codigo que lo haga.

---

## Que hace

- **Libre hasta cobrar**: lo que hay en tus cuentas, menos lo que vence antes del proximo sueldo, menos el ahorro
- **Gastos** en una frase, con cuenta, efectivo o tarjeta, y el efecto a la vista antes de guardar
- **Cuotas**: el mes cuenta solo la cuota; la compra muestra total, pagado y lo que falta
- **Gastos compartidos**: tu parte es tu gasto, el resto es deuda; con devoluciones parciales
- **Resumenes de tarjeta y gastos fijos**, con lo que ya esta comprometido del proximo sueldo
- **Ahorro** como porcentaje de lo que entra, con objetivos en orden de prioridad
- **Deudas y prestamos** con interes, cuotas, varias monedas, compensacion, invitaciones e historial
- **Inversiones**: registro de lo que tenes y cuanto vale

Las reglas de calculo estan en [docs/Decisions.md](docs/Decisions.md) (ADR-011) y en la pagina "Como funciona" de la app.

## Probarlo con datos inventados

Necesita Docker, Java 17+, Maven, Node.js 20+ y pnpm. Usa una base propia, separada de cualquier instalacion.

```bash
demo/demo.sh
```

Abre `http://localhost:5180`. El usuario y la clave de la demo estan en la primera linea de `demo/seed.mjs`. `Ctrl+C` la apaga y `demo/demo.sh reset` empieza de cero.

## Instalarlo

```bash
cat > .env <<EOF
DATABASE_PASSWORD=$(openssl rand -hex 24)
JWT_SECRET=$(openssl rand -base64 64 | tr -d '\n')
EOF
docker compose up -d --build
```

Abre `http://localhost:1509` y crea tu cuenta: despues de la primera, el registro queda cerrado. Guarda el `.env`, no se sube a git. Con HTTPS agrega `COOKIE_SECURE=true` y `FRONTEND_URL`.

Ver [docs/Deployment.md](docs/Deployment.md) para el resto de las variables, las copias de seguridad y como actualizar una instalacion anterior.

## Stack

| Capa | Tecnologia |
|---|---|
| Backend | Java 17 · Spring Boot 3.3 · Spring Security 6 · Spring Data JPA |
| Base de datos | PostgreSQL 16 |
| Almacenamiento | MinIO (S3-compatible) |
| Frontend | React 19 · TypeScript · Vite · TailwindCSS v3 · shadcn/ui |
| Estado | TanStack Query · Zustand |
| Formularios | react-hook-form · zod |
| i18n | i18next · react-i18next |
| Auth | Correo y clave · JWT (JJWT 0.12) |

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
│       ├── auth/     JWT y refresh tokens
│       ├── expense/  Gastos, cuotas, resumenes y gastos fijos
│       ├── planning/ Libre hasta cobrar, ahorro y objetivos
│       ├── debt/     Deudas y prestamos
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
├── demo/             Arranque local con datos inventados
├── docs/             Documentacion tecnica
└── infra/            Configuracion de infraestructura
```

## Requisitos

- Java 17+
- Node.js 20+ y pnpm
- Docker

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
| `JWT_SECRET` | Secreto base64 (minimo 256 bits) |
| `FRONTEND_URL` | URL del frontend (ej: `http://localhost:5173`) |
| `CORS_ALLOWED_ORIGINS` | Origins permitidos por CORS |

Generar un secreto JWT:
```bash
openssl rand -base64 64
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

## Pendiente

- [ ] Leer avisos de compras desde el correo
- [ ] Cargar gastos por mensaje
- [ ] Pago parcial del resumen de la tarjeta

## Licencia

MIT. Ver [LICENSE](LICENSE).
