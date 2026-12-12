/** Formato de fecha y hora del kiosko (sesión y confirmación), en español de Colombia. */
const LOCALE = 'es-CO';

/** Fecha de la API (texto ISO-8601) o del propio equipo (`Date`). */
type DateInput = string | Date | null | undefined;

/** Texto que se muestra cuando la API no envió el dato. */
export const MISSING_VALUE = '-';

/**
 * Convierte una fecha ISO-8601 en `Date`; null si falta o no es válida.
 * La API envía hasta nanosegundos; se recortan a milisegundos, que es lo que
 * garantizan entender todos los navegadores.
 */
export function parseApiDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const trimmed = value.replace(/(\.\d{3})\d+/, '$1');
  // Las fechas de usuario llegan sin zona y la API las guarda en UTC: sin esto
  // el navegador las tomaría como hora local y podría mostrar otro día.
  const hasZone = /(Z|[+-]\d{2}:?\d{2})$/i.test(trimmed);
  const date = new Date(hasZone || !trimmed.includes('T') ? trimmed : `${trimmed}Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function toDate(value: DateInput): Date | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  return parseApiDate(value);
}

/**
 * Fecha larga, por ejemplo "viernes, 11 de diciembre de 2026".
 * `timeZone` solo se usa en las pruebas; en el kiosko se usa la zona del equipo.
 */
export function formatLongDate(value: DateInput, timeZone?: string): string {
  const date = toDate(value);
  if (!date) return MISSING_VALUE;
  return date.toLocaleDateString(LOCALE, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone,
  });
}

/** Hora y minutos, por ejemplo "3:05 p. m.". */
export function formatTime(value: DateInput, timeZone?: string): string {
  const date = toDate(value);
  if (!date) return MISSING_VALUE;
  return date.toLocaleTimeString(LOCALE, {
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
  });
}

/**
 * Parte el código de asistencia en grupos (de a cuatro) para que sea más fácil
 * leerlo, fotografiarlo o copiarlo. No cambia ni reordena caracteres: solo
 * quita los espacios que pudiera traer.
 */
export function groupSessionCode(code: string, groupSize = 4): string[] {
  const compact = code.replace(/\s+/g, '');
  const groups: string[] = [];
  for (let start = 0; start < compact.length; start += groupSize) {
    groups.push(compact.slice(start, start + groupSize));
  }
  return groups;
}

/**
 * Código para lectores de pantalla: carácter a carácter y con una pausa entre
 * grupos, para que no intenten pronunciarlo como una palabra o un número.
 */
export function spellOutSessionCode(code: string, groupSize = 4): string {
  return groupSessionCode(code, groupSize)
    .map((group) => group.split('').join(' '))
    .join(', ');
}
