/**
 * Capa HTTP del cliente de la API: peticiones JSON con tiempo máximo, reintentos
 * con espera creciente y errores tipados.
 *
 * La API puede estar dormida (Railway Serverless): la primera petición tras un
 * rato de inactividad puede tardar varios segundos o responder 502/503/504
 * mientras despierta. Por eso:
 *  - GET se reintenta ante error de red, tiempo agotado y 502/503/504.
 *  - POST se reintenta solo ante 502 y 503 (la petición no llegó a la API).
 *    Un error de red, un tiempo agotado o un 504 en un POST no se reintentan:
 *    la petición pudo haberse procesado y repetirla duplicaría el registro.
 */

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');

/** Ventana total durante la que se siguen lanzando reintentos. */
export const RETRY_WINDOW_MS = 30_000;
/** Espera antes de cada reintento; la última se repite hasta agotar la ventana. */
export const RETRY_DELAYS_MS: readonly number[] = [1_000, 2_000, 3_000, 4_000, 5_000];
/** Tiempo sin respuesta a partir del cual se avisa de que se está conectando. */
export const WAITING_NOTICE_MS = 3_000;

/** Respuestas de la pasarela mientras la API no está disponible. */
const GATEWAY_STATUSES: ReadonlySet<number> = new Set([502, 503, 504]);
/** De esas, las que garantizan que la petición no llegó a procesarse. */
const NOT_PROCESSED_STATUSES: ReadonlySet<number> = new Set([502, 503]);

/** Tiempo máximo por intento (se acorta al acercarse el final de la ventana). */
const ATTEMPT_TIMEOUT_MS = {
  GET: { min: 5_000, max: 15_000 },
  POST: { min: 10_000, max: 30_000 },
} as const;

type Method = keyof typeof ATTEMPT_TIMEOUT_MS;

export type ApiErrorKind =
  /** La petición no obtuvo respuesta (sin red, DNS, CORS, servidor caído). */
  | 'network'
  /** Se agotó el tiempo máximo del intento. */
  | 'timeout'
  /** El servidor respondió con un código de error. */
  | 'http'
  /** La respuesta fue 2xx pero no es el JSON esperado. */
  | 'invalid-response';

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  /** Código HTTP, o null si no hubo respuesta. */
  readonly status: number | null;
  /** Errores por campo de una validación fallida (`fieldErrors` del contrato). */
  readonly fieldErrors: Readonly<Record<string, string>> | null;
  /** true si el cuerpo tiene el formato de error de la API (y no el de un proxy intermedio). */
  readonly fromApi: boolean;

  constructor(
    kind: ApiErrorKind,
    message: string,
    details: {
      status?: number | null;
      fieldErrors?: Record<string, string> | null;
      fromApi?: boolean;
    } = {},
  ) {
    super(message);
    this.name = 'ApiError';
    this.kind = kind;
    this.status = details.status ?? null;
    this.fieldErrors = details.fieldErrors ?? null;
    this.fromApi = details.fromApi ?? false;
  }

  /** No se pudo hablar con la API: sin respuesta, o 502/503/504 de la pasarela. */
  get isConnectionFailure(): boolean {
    return (
      this.kind === 'network' ||
      this.kind === 'timeout' ||
      (this.status !== null && GATEWAY_STATUSES.has(this.status))
    );
  }

  /**
   * La petición pudo haberse procesado aunque no se recibió la respuesta
   * (sin respuesta, tiempo agotado o 504). En un POST significa que no se sabe
   * si el registro quedó guardado.
   */
  get mayHaveBeenProcessed(): boolean {
    return this.kind === 'network' || this.kind === 'timeout' || this.status === 504;
  }
}

export interface RequestOptions {
  /**
   * Se llama como mucho una vez por petición, cuando la respuesta se demora
   * (más de `WAITING_NOTICE_MS`) o cuando se va a reintentar. Sirve para
   * mostrar "Conectando con el servidor…".
   */
  onWaiting?: () => void;
}

type AttemptResult = { ok: true; data: unknown } | { ok: false; error: ApiError };

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseJson(text: string): { valid: true; value: unknown } | { valid: false } {
  try {
    const value: unknown = JSON.parse(text);
    return { valid: true, value };
  } catch {
    return { valid: false };
  }
}

function parseFieldErrors(value: unknown): Record<string, string> | null {
  if (!isRecord(value)) return null;
  const result: Record<string, string> = {};
  for (const [field, message] of Object.entries(value)) {
    if (typeof message === 'string') result[field] = message;
  }
  return Object.keys(result).length > 0 ? result : null;
}

/** Construye el error a partir de una respuesta no 2xx (`ApiError` del contrato si lo es). */
function httpError(status: number, text: string): ApiError {
  const parsed = parseJson(text);
  if (parsed.valid && isRecord(parsed.value)) {
    const body = parsed.value;
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    return new ApiError('http', message || `Error ${status}`, {
      status,
      fieldErrors: parseFieldErrors(body.fieldErrors),
      fromApi: body.status === status,
    });
  }
  return new ApiError('http', `Error ${status}`, { status });
}

async function attemptOnce(
  method: Method,
  path: string,
  body: unknown,
  timeoutMs: number,
): Promise<AttemptResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const init: RequestInit = { method, signal: controller.signal };
    if (body !== undefined) {
      init.headers = { 'Content-Type': 'application/json' };
      init.body = JSON.stringify(body);
    }
    const response = await fetch(`${API_BASE}${path}`, init);
    const text = await response.text();

    if (!response.ok) {
      return { ok: false, error: httpError(response.status, text) };
    }
    if (text.trim() === '') {
      return { ok: true, data: null };
    }
    const parsed = parseJson(text);
    if (!parsed.valid) {
      return {
        ok: false,
        error: new ApiError('invalid-response', 'Respuesta inesperada del servidor', {
          status: response.status,
        }),
      };
    }
    return { ok: true, data: parsed.value };
  } catch {
    return {
      ok: false,
      error: controller.signal.aborted
        ? new ApiError('timeout', 'El servidor no respondió a tiempo')
        : new ApiError('network', 'No se pudo conectar con el servidor'),
    };
  } finally {
    clearTimeout(timer);
  }
}

function isRetryable(method: Method, error: ApiError): boolean {
  // Repetir un GET no tiene efectos: se reintenta ante cualquier fallo de conexión
  if (method === 'GET') return error.isConnectionFailure;
  return error.status !== null && NOT_PROCESSED_STATUSES.has(error.status);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function request(
  method: Method,
  path: string,
  body: unknown,
  options: RequestOptions,
): Promise<unknown> {
  const startedAt = Date.now();
  const limits = ATTEMPT_TIMEOUT_MS[method];

  let notified = false;
  const notifyWaiting = () => {
    if (notified) return;
    notified = true;
    options.onWaiting?.();
  };
  const slowTimer = setTimeout(notifyWaiting, WAITING_NOTICE_MS);

  try {
    for (let attempt = 0; ; attempt++) {
      const remaining = RETRY_WINDOW_MS - (Date.now() - startedAt);
      const timeoutMs = Math.max(limits.min, Math.min(limits.max, remaining));

      const result = await attemptOnce(method, path, body, timeoutMs);
      if (result.ok) return result.data;
      if (!isRetryable(method, result.error)) throw result.error;

      const delay = RETRY_DELAYS_MS[Math.min(attempt, RETRY_DELAYS_MS.length - 1)] ?? 0;
      if (Date.now() - startedAt + delay > RETRY_WINDOW_MS) throw result.error;

      notifyWaiting();
      await sleep(delay);
    }
  } finally {
    clearTimeout(slowTimer);
  }
}

/** GET que devuelve el JSON de la respuesta (sin validar su forma). */
export function getJson(path: string, options: RequestOptions = {}): Promise<unknown> {
  return request('GET', path, undefined, options);
}

/** POST con cuerpo JSON que devuelve el JSON de la respuesta (sin validar su forma). */
export function postJson(
  path: string,
  body: unknown,
  options: RequestOptions = {},
): Promise<unknown> {
  return request('POST', path, body, options);
}
