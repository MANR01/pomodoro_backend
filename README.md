# Pomodoro Backend

API REST para gestionar usuarios, autenticación, skills, sesiones Pomodoro,
jardines de plantas y estadísticas. Está construida con NestJS, TypeScript,
TypeORM y PostgreSQL.

## Requisitos

- Node.js y npm
- Docker Compose para levantar PostgreSQL y pgAdmin localmente

## Configuración local

1. Instala dependencias:

   ```bash
   npm install
   ```

2. Copia `.env.example` a `.env` y configura, como mínimo:
   - `NODE_ENV=development`
   - `POSTGRES_PASSWORD` y las credenciales de pgAdmin
   - `JWT_ACCESS_SECRET` con al menos 32 bytes aleatorios
   - Los valores `BOOTSTRAP_USER_*` si quieres crear el usuario inicial

   No reutilices las contraseñas de ejemplo fuera del entorno local y no
   compartas ni subas `.env` al repositorio.

3. Inicia los servicios de base de datos:

   ```bash
   docker compose up -d
   ```

   PostgreSQL queda disponible en `localhost:${POSTGRES_PORT}` (por defecto,
   `localhost:5432`) y pgAdmin en <http://localhost:5050>. Para registrar la
   conexión en pgAdmin, usa `postgres` como host, `5432` como puerto y las
   credenciales `POSTGRES_*` de `.env`.

4. Aplica las migraciones y arranca la API:

   ```bash
   npm run migrate:show
   npm run migrate:run
   npm run start:dev
   ```

La configuración de base de datos acepta `DB_HOST`, `DB_PORT`, `DB_USERNAME`,
`DB_PASSWORD` y `DB_DATABASE`; si no se definen, usa los valores `POSTGRES_*`.
El bootstrap de usuario solo se permite cuando `NODE_ENV=development` y
`BOOTSTRAP_USER_ENABLED=true`. Requiere nombre, email y contraseña de al menos
12 caracteres.

## API

La API usa el prefijo `/api`. En un entorno distinto de producción, Swagger está
disponible en <http://localhost:3000/api/docs>.

Los endpoints autenticados se encuentran bajo `/api/skills`, `/api/pomodoro`,
`/api/garden` y `/api/stats`; requieren un token Bearer. Obtén los tokens con
`POST /api/auth/login`, envía `accessToken` como `Authorization: Bearer <token>`
y usa `POST /api/auth/refresh` para rotar el refresh token. La sesión actual se
consulta con `GET /api/auth/me` y se cierra con `POST /api/auth/logout`.

También existen endpoints `/api/dev/...` protegidos para desarrollo y pruebas.
No están habilitados fuera de `NODE_ENV=development`.

## Comandos

```bash
# Servidor de desarrollo y compilación
npm run start:dev
npm run build
npm run start:prod

# Calidad y pruebas
npm run lint
npm run lint:fix
npm run format
npm test -- --runInBand
npm run test:e2e
npm run test:cov -- --runInBand

# Migraciones de base de datos
npm run migrate:show
npm run migrate:run
npm run migrate:revert
```

`npm run lint` solo reporta problemas y no modifica archivos. Usa
`npm run lint:fix` para aplicar las correcciones automáticas de ESLint.

## Estructura principal

- `src/modules/auth`: login, refresh/logout, JWT y usuario autenticado
- `src/modules/users`: gestión de usuarios y bootstrap local
- `src/modules/skills`: skills del usuario
- `src/modules/pomodoro`: sesiones, pausas y temporizador
- `src/modules/garden`: plantas y especies
- `src/modules/stats`: resúmenes y actividad
- `src/database`: entidades, configuración y migraciones TypeORM

## Seguridad

Configura un secreto JWT único, fuerte y de al menos 32 bytes. No uses
`BOOTSTRAP_USER_ENABLED=true` fuera de desarrollo, no publiques credenciales y
no expongas endpoints de desarrollo en producción. En producción, configura
`NODE_ENV=production` y credenciales de base de datos seguras.
