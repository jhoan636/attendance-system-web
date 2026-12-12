import { ApiError } from '@/lib/http';

export const MSG_CONNECTING = 'Conectando con el servidor…';
export const MSG_SEARCHING_DOCUMENT = 'Buscando tu documento…';
export const MSG_SAVING_ATTENDANCE = 'Registrando tu asistencia…';
export const MSG_TOO_MANY_ATTEMPTS = 'Demasiados intentos. Espere un momento e intente de nuevo.';
export const MSG_NO_CONNECTION =
  'No se pudo conectar con el servidor. Verifique la conexión e intente de nuevo.';
export const MSG_CATALOGS_FAILED = 'No se pudieron cargar las opciones del formulario.';

interface DescribeOptions {
  /** Mensaje genérico cuando no hay nada más preciso que decir. */
  fallback: string;
  /**
   * Mostrar el mensaje de la API en los errores 4xx (validación, duplicados).
   * Los 5xx nunca se muestran: pueden traer detalles internos.
   */
  showServerMessage?: boolean;
  /**
   * Mensaje para un envío que se quedó sin respuesta (error de red, tiempo
   * agotado o 504) y del que no se sabe si llegó a guardarse.
   */
  unconfirmedWrite?: string;
}

/** Traduce un error del cliente de API al mensaje que se le muestra a la persona. */
export function describeError(error: unknown, options: DescribeOptions): string {
  if (!(error instanceof ApiError)) return options.fallback;

  if (error.status === 429) return MSG_TOO_MANY_ATTEMPTS;

  if (error.isConnectionFailure) {
    return error.mayHaveBeenProcessed && options.unconfirmedWrite
      ? options.unconfirmedWrite
      : MSG_NO_CONNECTION;
  }

  const isClientError = error.status !== null && error.status >= 400 && error.status < 500;
  if (options.showServerMessage && isClientError && error.fromApi && error.message) {
    return error.message;
  }

  return options.fallback;
}
