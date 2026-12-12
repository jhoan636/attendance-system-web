# Sistema de Asistencia · Aula Taller (web)

Frontend tipo kiosko para registrar la asistencia al Aula Taller de Ciencias Básicas. Es una aplicación de una sola página (React 18 + Vite 6 + Tailwind 4) que consume la API REST de `attendance-system-api`.

## Flujo

1. **Documento**: la persona escribe su cédula (6 a 12 dígitos).
2. **Perfil** si ya está registrada, o **registro** si es nueva (elige rol y completa sus datos).
3. **Sesión**: tipo de servicio, asignatura de acompañamiento (opcional), horas estimadas y comentarios.
4. **Confirmación**: muestra el código de sesión que devuelve la API (`sessionCode`, 12 caracteres) y la fecha y hora del registro (`createdAt`).

Si pasan 2 minutos sin interacción, el kiosko vuelve a la pantalla de documento y borra los datos en pantalla. En la pantalla inicial el temporizador solo corre mientras haya una cédula escrita; en reposo no queda ningún temporizador ni petición.

## Requisitos

- Node.js 22
- pnpm 10

## Variables de entorno

| Variable | Descripción |
| --- | --- |
| `VITE_API_BASE_URL` | URL base de la API, sin barra final (por ejemplo `http://localhost:8080`). Se lee **al construir**: si cambia hay que volver a desplegar. |

Para desarrollo local, copia `.env.example` a `.env.local` y ajusta el valor.

## Cómo correr

```bash
pnpm install --frozen-lockfile
pnpm dev          # servidor de desarrollo
pnpm typecheck    # tsc --noEmit (modo estricto)
pnpm test         # pruebas unitarias (Vitest)
pnpm build        # genera dist/
pnpm preview      # sirve dist/ en local
```

## Estructura

```
src/
  main.tsx                    arranque
  app/App.tsx                 flujo entre pantallas, errores y reinicio por inactividad
  app/components/             pantallas (documento, perfil, registro, sesión, confirmación, carga)
  app/components/ui/          diálogo de alerta (shadcn/ui)
  app/hooks/                  useCatalog, useIdleReset
  lib/http.ts                 peticiones JSON: tiempo máximo, reintentos y errores tipados
  lib/database.ts             cliente de la API (usuarios y asistencia) y mapeo de respuestas
  lib/catalogs.ts             catálogos con caché en memoria y precalentamiento
  lib/registration.ts         validación y cuerpo del registro (funciones puras)
  lib/session.ts              validación y cuerpo de la asistencia (funciones puras)
  lib/roles.ts                traducción del rol de la API a su etiqueta
  lib/format.ts, messages.ts  fechas en español y mensajes de error
  lib/idle.ts                 temporizador de inactividad
  types/                      modelos (User, Attendance, peticiones)
tests/                        pruebas unitarias con fetch simulado
vercel.json                   cabeceras de caché y de seguridad
```

## Contrato con la API

| Endpoint | Uso |
| --- | --- |
| `GET /api/users/find/{nationalId}` | Busca a la persona; 404 significa que es nueva. |
| `POST /api/users` | Registro. La API resuelve el rol a partir del código de acceso; el frontend usa el usuario que devuelve. |
| `POST /api/attendance` | Registra la asistencia y devuelve `sessionCode` y `createdAt`. |
| `GET /api/campuses`, `/api/academic-programs`, `/api/service-types`, `/api/accompaniment-courses` | Catálogos `[{ id, name }]`. |

- El rol llega en mayúsculas (`PROFESOR`, `MONITOR`, `ESTUDIANTE`, `INVITADO`) y se traduce a etiqueta en `lib/roles.ts`.
- `campus`, `academicProgram` y `semester` pueden ser nulos.
- El código de sesión nunca se genera en el navegador: si la respuesta no trae `sessionCode` se muestra un guion.
- Errores: `{ timestamp, status, error, message, path, fieldErrors? }`.

## API dormida (Railway Serverless)

La API puede dormirse tras un rato sin uso; la primera petición puede tardar varios segundos o responder 502/503/504 mientras despierta. Para que el kiosko lo tolere:

- **Precalentamiento**: al cargar la pantalla de documento (y al teclear, si la caché ya venció) se piden los cuatro catálogos en paralelo y se guardan en memoria durante 5 minutos. Eso despierta la API mientras la persona escribe, y las pantallas de registro y sesión no vuelven a pedirlos.
- **Reintentos** con espera creciente (1, 2, 3, 4, 5, 5… segundos) durante unos 30 segundos, con el mensaje "Conectando con el servidor…":
  - `GET`: ante error de red, tiempo agotado y 502/503/504.
  - `POST`: solo ante 502 y 503 (la petición no llegó a la API). Un error de red, un tiempo agotado o un 504 en un `POST` no se reintentan, para no duplicar registros: se avisa de que no se pudo confirmar el envío.
- Un 429 se muestra como "Demasiados intentos. Espere un momento e intente de nuevo."

## Despliegue en Vercel

El proyecto se despliega en Vercel como proyecto Vite (detección automática, sin comandos personalizados): instala con pnpm, ejecuta `pnpm build` y publica `dist/`. Cada push a `main` despliega a producción.

- Definir `VITE_API_BASE_URL` en las variables de entorno del proyecto de Vercel.
- `vercel.json` añade `Cache-Control: public, max-age=31536000, immutable` a `/assets/*` (archivos con hash en el nombre; el HTML no se cachea) y las cabeceras `X-Content-Type-Options`, `X-Frame-Options` y `Referrer-Policy` a todas las rutas.
- El origen del sitio en Vercel debe estar permitido en el CORS de la API.

## Recomendaciones para el equipo del kiosko

Navegador en modo quiosco, sin acceso a las herramientas de desarrollo ni al historial, y con el guardado de contraseñas y el autocompletado desactivados.

---

© 2026 Jhoan Londoño Escobar. Todos los derechos reservados.
