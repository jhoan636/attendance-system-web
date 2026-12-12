/**
 * Cliente tipado de la API de asistencia. Solo llama a rutas que existen en el
 * contrato (`CLAUDE.md` de la carpeta raíz):
 *
 *   GET  /api/users/find/{nationalId}  → UserResponse | 404
 *   POST /api/users                    → 201 UserResponse
 *   POST /api/attendance               → 201 AttendanceResponse
 *
 * Los catálogos están en `catalogs.ts`.
 */
import type { Attendance, AttendanceRequest, CreateUserRequest, User } from '@/types';
import { ApiError, getJson, isRecord, postJson, type RequestOptions } from '@/lib/http';
import { parseRole } from '@/lib/roles';

function invalidResponse(): ApiError {
  return new ApiError('invalid-response', 'Respuesta inesperada del servidor');
}

/**
 * Resultado de un POST que la API aceptó (2xx): el objeto de la respuesta, o
 * null si el cuerpo llegó vacío o no es el JSON esperado (por ejemplo, si un
 * intermediario lo alteró). En ese caso el registro SÍ quedó guardado, así que
 * no se trata como un fallo: repetir el envío lo duplicaría.
 */
async function postAccepted(
  path: string,
  body: unknown,
  options: RequestOptions,
): Promise<Record<string, unknown> | null> {
  try {
    const raw = await postJson(path, body, options);
    return isRecord(raw) ? raw : null;
  } catch (error) {
    // `invalid-response` solo se produce con una respuesta 2xx que no es JSON
    if (error instanceof ApiError && error.kind === 'invalid-response') return null;
    throw error;
  }
}

function textOrNull(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

function numberOrNull(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

/**
 * Único mapeo de `UserResponse` al modelo `User`. Tolera `campus`,
 * `academicProgram`, `semester` y `createdAt` nulos o ausentes, y traduce el
 * rol en mayúsculas al tipo `Role`.
 */
export function mapUser(raw: unknown, fallbackNationalId = ''): User {
  if (!isRecord(raw)) throw invalidResponse();
  return {
    nationalId: textOrNull(raw.nationalId) ?? fallbackNationalId,
    fullName: textOrNull(raw.fullName) ?? '',
    email: textOrNull(raw.email) ?? '',
    phone: textOrNull(raw.phone) ?? '',
    campus: textOrNull(raw.campus),
    academicProgram: textOrNull(raw.academicProgram),
    semester: numberOrNull(raw.semester),
    role: parseRole(raw.role),
    createdAt: textOrNull(raw.createdAt),
  };
}

/** `createdAt` llega como ISO-8601; se acepta también un instante numérico (segundos o milisegundos). */
function instantOrNull(value: unknown): string | null {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    const millis = value < 1e11 ? value * 1000 : value;
    return new Date(millis).toISOString();
  }
  return textOrNull(value);
}

/**
 * Mapeo de `AttendanceResponse`. El campo `user` de la respuesta se ignora
 * (la API actual devuelve ahí la entidad completa). El código que ve el
 * usuario es `sessionCode`; si no llega queda en null y nunca se inventa.
 */
export function mapAttendance(raw: unknown): Attendance {
  if (!isRecord(raw)) throw invalidResponse();
  return {
    sessionCode: textOrNull(raw.sessionCode),
    serviceType: textOrNull(raw.serviceType),
    accompanimentCourse: textOrNull(raw.accompanimentCourse),
    estimatedHours: numberOrNull(raw.estimatedHours),
    comments: textOrNull(raw.comments),
    createdAt: instantOrNull(raw.createdAt),
  };
}

/**
 * Busca un usuario por documento. Devuelve null si la API responde que no
 * existe. Un 404 que no viene de la API (por ejemplo de un proxy mientras el
 * servicio no está disponible) se propaga como error, para no mandar a
 * registrarse a alguien que ya tiene perfil.
 */
export async function findUser(
  nationalId: string,
  options: RequestOptions = {},
): Promise<User | null> {
  try {
    const raw = await getJson(`/api/users/find/${encodeURIComponent(nationalId)}`, options);
    return mapUser(raw, nationalId);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404 && error.fromApi) return null;
    throw error;
  }
}

/**
 * Registra un usuario y devuelve el que resuelve la API (con el rol asignado
 * por el servidor). Si la API lo aceptó pero la respuesta no se pudo leer, el
 * usuario ya existe: se consulta por su documento para seguir el flujo.
 */
export async function createUser(
  request: CreateUserRequest,
  options: RequestOptions = {},
): Promise<User> {
  const raw = await postAccepted('/api/users', request, options);
  if (raw) return mapUser(raw, request.nationalId);

  const created = await findUser(request.nationalId, options);
  if (!created) throw invalidResponse();
  return created;
}

/**
 * Registra una asistencia. Si la API la aceptó pero la respuesta no se pudo
 * leer, devuelve la asistencia sin datos (la confirmación muestra "-" en el
 * código, la fecha y la hora) en vez de un error.
 */
export async function createAttendance(
  request: AttendanceRequest,
  options: RequestOptions = {},
): Promise<Attendance> {
  const raw = await postAccepted('/api/attendance', request, options);
  return mapAttendance(raw ?? {});
}
