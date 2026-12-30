# Jardín Pomodoro — Backend

API REST para **Jardín Pomodoro**. Permite administrar cuentas, habilidades (*skills*), sesiones de concentración, crecimiento de plantas y estadísticas. Desarrollada con **NestJS 11, TypeScript, TypeORM y PostgreSQL**.

**Estado:** backend del MVP validado en entorno local para una demo controlada. Las pruebas de integración/concurrencia, la recuperación de contraseña y la verificación de correo electrónico siguen pendientes para una publicación abierta al público.

## Requisitos

- Node.js y npm compatibles con las dependencias del proyecto.
- Docker y Docker Compose, para PostgreSQL y pgAdmin en local.
- Un archivo `.env` con credenciales propias. **No subirlo a Git.**

## Instalación en desarrollo

1. Instalar dependencias:

   ```cmd
   npm install
   ```

2. Crear `.env` a partir de `.env.example` y configurar las credenciales PostgreSQL, el secreto de JWT y los ajustes de seguridad. Como mínimo:

   ```dotenv
   NODE_ENV=development
   JWT_ACCESS_SECRET=REEMPLAZAR_CON_UN_SECRETO_ALEATORIO_SEGURO
   JWT_ISSUER=pomodoro-api
   JWT_AUDIENCE=pomodoro-app
   CORS_ORIGINS=http://localhost:8100,http://localhost:4200
   REGISTRATION_ENABLED=true
   AUTH_SESSION_CLEANUP_ENABLED=true
   TRUST_PROXY_HOPS=0
   ```

   También configurar las variables `POSTGRES_*` (o las equivalentes `DB_*`) y, si se necesita una cuenta inicial local, `BOOTSTRAP_USER_*`. El usuario bootstrap solo se crea en desarrollo cuando `BOOTSTRAP_USER_ENABLED=true`; su contraseña debe tener al menos 12 caracteres. El secreto JWT debe ser aleatorio, único y de al menos 32 bytes.

3. Levantar PostgreSQL y pgAdmin:

   ```cmd
   docker compose up -d
   ```

   PostgreSQL se expone normalmente en `localhost:5432` y pgAdmin en `http://localhost:5050`, según la configuración de Docker. **Desde pgAdmin, al conectarse a PostgreSQL en Docker, el host suele ser `postgres` y el puerto `5432`**, no `localhost`.

4. Comprobar y ejecutar migraciones, y arrancar NestJS:

   ```cmd
   npm run migrate:show
   npm run migrate:run
   npm run migrate:show
   npm run start:dev
   ```

   `Pending migrations: false` indica que no quedan migraciones por aplicar. Si `migrate:run` informa `Applied: []`, ya estaban aplicadas.

## URL de la API y documentación

- **Base local:** `http://localhost:3000/api` (si `PORT=3000`).
- **Variable Postman sugerida:** `api-url = http://localhost:3000/api`.
- **Base en producción:** `https://TU_DOMINIO/api`.
- **Swagger en desarrollo:** `http://localhost:3000/api/docs`, cuando esté habilitado por el entorno.

La API funcional utiliza **solo `/api/*`**. Los controladores antiguos `/dev/*` fueron retirados. No se envía `userId` en las rutas personales: el backend obtiene la identidad de `sub` en el JWT. Los parámetros `:skillId`, `:plantId` y `:sessionId` identifican recursos concretos, y el backend verifica su pertenencia.

## Autenticación

| Método | Ruta | Descripción |
| --- | --- | --- |
| POST | `/api/auth/register` | Registro público, solo con `REGISTRATION_ENABLED=true` |
| POST | `/api/auth/login` | Correo y contraseña; en modo Bearer devuelve tokens, en modo cookies establece `jp_access`/`jp_refresh` |
| POST | `/api/auth/refresh` | Renueva y rota los tokens; el refresh anterior deja de ser válido |
| POST | `/api/auth/logout` | Revoca la sesión actual (requiere Bearer o cookie de acceso) |
| GET | `/api/auth/me` | Perfil correspondiente al JWT |

Las rutas protegidas reciben `Authorization: Bearer <accessToken>` o, cuando `AUTH_COOKIE_ENABLED=true`, la cookie HttpOnly `jp_access`. El access token dura **15 minutos** y el refresh token **30 días**. El refresh token debe reemplazarse en el cliente después de cada renovación; no se debe reutilizar el anterior. Las sesiones se almacenan en PostgreSQL y se revocan al cerrar sesión.

Con cookies activadas, login/refresh establecen `jp_access`, `jp_refresh` y la cookie legible `jp_csrf`. Las solicitudes mutativas con cookies requieren el encabezado `X-CSRF-Token` con el mismo valor de `jp_csrf`; las solicitudes Bearer quedan exentas. Login y registro quedan exentos del control CSRF porque no poseen una sesión cookie previa.

## Funciones y rutas del MVP

| Módulo | Rutas principales | Capacidades |
| --- | --- | --- |
| Users | `GET/PATCH /api/users/me` | Consultar/editar perfil; cambio de contraseña con contraseña actual y revocación de sesiones |
| Onboarding | `GET/PATCH /api/users/me/onboarding` | Consultar o resolver el recorrido introductorio propio |
| Admin | `GET/POST /api/admin/users`, `PATCH /api/admin/users/:id/status` | Listar, crear y activar/desactivar cuentas, solo administrador |
| Skills | `GET/POST /api/skills`, `GET/PATCH /api/skills/:skillId`, `PATCH /api/skills/:skillId/archive` | Crear, editar, consultar y archivar habilidades |
| Pomodoro | `POST /api/pomodoro/start`, `GET /api/pomodoro/active`, `GET /api/pomodoro/history` | Iniciar y consultar sesiones |
| Pomodoro | `POST /api/pomodoro/:sessionId/pause`, `/resume`, `/finish`, `/cancel` | Pausar, reanudar, finalizar y cancelar |
| Garden | `GET /api/garden/species`, `GET/POST /api/garden/plants`, `GET /api/garden/active`, `PATCH /api/garden/plants/:plantId/activate` | Catálogo, vinculación de plantas y selección |
| Stats | `GET /api/stats/summary`, `/skills`, `/skills/:skillId`, `/daily` | Totales, estadísticas por habilidad, detalle y actividad diaria |

`GET /api/stats/daily` admite `?from=YYYY-MM-DD&to=YYYY-MM-DD`; rellena los días sin actividad con ceros, usa `America/Mexico_City` y limita el rango a 90 días.

### Recorrido introductorio

`GET /api/users/me/onboarding` devuelve `{ userId, status }`, donde `status` puede ser `pending`, `completed` o `skipped`. `PATCH /api/users/me/onboarding` acepta:

```json
{
  "expectedUserId": "UUID_DE_LA_CUENTA_AUTENTICADA",
  "status": "completed"
}
```

`status` solo admite `completed` o `skipped`. `expectedUserId` es una precondición de cuenta: debe coincidir con el usuario autenticado y nunca se usa como selector de usuario. Si la cuenta de la interfaz cambió, la API responde `409 Conflict` para evitar escribir sobre otra cuenta.

La resolución es atómica: una vez que el estado es `completed` o `skipped`, otra resolución no modifica el estado terminal. La migración `AddUserOnboarding1796810000000` deja las cuentas preexistentes como `skipped` para no interrumpir usuarios actuales; las cuentas nuevas creadas después de la migración quedan `pending`, tanto desde registro público como desde administración/bootstrap.

Las rutas `GET/POST /api/admin/users` y `PATCH /api/admin/users/:id/status` exigen permisos administrativos; un usuario normal no puede asignarse `isAdmin` mediante el registro público. El `:id` administrativo identifica la cuenta que se va a administrar, **no** el usuario que solicita la acción.

## Primer administrador

El registro público crea usuarios normales. Para promover la **primera cuenta** administradora en un entorno controlado, comprueba su identidad y utiliza pgAdmin con acceso administrativo:

```sql
SELECT id, email, is_active, is_admin
FROM public.users
ORDER BY created_at;

-- Reemplazar el correo únicamente después de verificar la cuenta:
UPDATE public.users
SET is_admin = true
WHERE email = 'CORREO_ADMIN_VERIFICADO'
RETURNING id, email, is_admin;
```

Posteriormente esa cuenta puede iniciar sesión y acceder a `/api/admin/users` mediante Bearer JWT. La administración de cuentas no elimina el historial de los usuarios desactivados.

## Seguridad y despliegue

- Login con limitación de intentos por IP y correo; no desactivar los límites para una demo compartida.
- Registro público configurable mediante `REGISTRATION_ENABLED`; deshabilitarlo si las cuentas se crean solo por administración.
- CORS configurado con `CORS_ORIGINS` (orígenes exactos); **CORS no sustituye JWT**.
- En producción se requiere HTTPS; si existe un proxy inverso, definir `TRUST_PROXY_HOPS` solo conociendo y confiando en esa infraestructura. No exponer NestJS directamente por HTTP.
- Las sesiones de autenticación caducadas se limpian periódicamente cuando `AUTH_SESSION_CLEANUP_ENABLED=true`.
- Cambiar la contraseña revoca las sesiones previas. No publicar contraseñas, tokens, secretos ni copias de `.env`.
- Para demo local o privada, utilizar datos de prueba y separar cuentas normales de administradoras.

## Comandos disponibles

```cmd
npm run format
npm run lint
npm run lint:fix
npm run build
npm test -- --runInBand
npm run test:cov -- --runInBand
npm run test:e2e
npm run migrate:show
npm run migrate:run
npm run migrate:revert
npm run start:dev
npm run start:prod
```

Los comandos `npm run lint` y `npm run lint:fix` son diferentes: el primero solo informa errores; el segundo puede modificar archivos. Las migraciones se ejecutan mediante los scripts existentes, no con `synchronize`.

## Organización

```text
src/
  database/          # Entidades, migraciones y conexión TypeORM
  modules/
    auth/            # Registro, JWT, rotación, rate limiting, limpieza
    users/           # Perfil, administración y bootstrap local
    skills/          # Habilidades
    pomodoro/        # Cronómetro y sesiones
    garden/          # Especies y plantas
    stats/           # Estadísticas y fechas
  main.ts             # Inicio de NestJS, prefijo /api y Swagger
```

## Estado de verificación y pendientes

La validación completa realizada el 30/12/2026 registró **246 pruebas aprobadas en 32 suites**, con cobertura global de **97.71% de sentencias, 89.70% de ramas, 98.75% de funciones y 98.61% de líneas**. `lint` y `build` también terminaron correctamente. Los cambios posteriores a esa ejecución deben volver a validar pruebas, lint y build.

**Pendientes para producción pública:** verificación de correo, recuperación de contraseña, pruebas automatizadas de concurrencia/integración PostgreSQL y validación completa del despliegue HTTPS. No bloquean una demo privada con datos de prueba.
