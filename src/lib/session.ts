/**
 * Lógica del formulario de sesión, sin React: validación y construcción del
 * cuerpo de `POST /api/attendance`.
 */
import type { AttendanceRequest } from '@/types';

export interface SessionForm {
  serviceTypeId: string;
  accompanimentCourseId: string;
  estimatedHours: string;
  authorization: boolean;
  comments: string;
}

export type SessionErrors = Partial<Record<'serviceTypeId' | 'estimatedHours', string>>;

export const EMPTY_SESSION_FORM: SessionForm = {
  serviceTypeId: '',
  accompanimentCourseId: '',
  estimatedHours: '',
  authorization: true,
  comments: '',
};

/** Valida el formulario. Devuelve un objeto vacío si todo es válido. */
export function validateSession(form: SessionForm): SessionErrors {
  const errors: SessionErrors = {};

  if (!form.serviceTypeId.trim()) {
    errors.serviceTypeId = 'El tipo de servicio es requerido';
  }

  const hours = parseFloat(form.estimatedHours);
  if (!form.estimatedHours) {
    errors.estimatedHours = 'Las horas estimadas son requeridas';
  } else if (Number.isNaN(hours) || hours <= 0 || hours > 24) {
    errors.estimatedHours = 'Ingrese un número mayor que 0 y máximo 24';
  }

  return errors;
}

/** Cuerpo de `POST /api/attendance` a partir de un formulario ya validado. */
export function buildAttendanceRequest(nationalId: string, form: SessionForm): AttendanceRequest {
  const request: AttendanceRequest = {
    nationalId,
    serviceTypeId: Number(form.serviceTypeId),
    estimatedHours: parseFloat(form.estimatedHours),
    authorization: form.authorization,
  };
  if (form.accompanimentCourseId) {
    request.accompanimentCourseId = Number(form.accompanimentCourseId);
  }
  const comments = form.comments.trim();
  if (comments) request.comments = comments;
  return request;
}

/**
 * Duraciones que se ofrecen como fichas. `hours` es exactamente el texto que
 * queda en `estimatedHours`, como si la persona lo hubiera escrito.
 */
export const DURATION_PRESETS = [
  { hours: '0.5', label: '30 min' },
  { hours: '1', label: '1 h' },
  { hours: '1.5', label: '1 h 30' },
  { hours: '2', label: '2 h' },
  { hours: '3', label: '3 h' },
] as const;

/** Valor de la ficha «Otro», que muestra el campo de horas para escribirlas. */
export const DURATION_OTHER = 'other';

/** Con más opciones que estas, el tipo de servicio se elige en una lista desplegable. */
export const MAX_SERVICE_TYPE_CHIPS = 6;

function isPresetHours(value: string): boolean {
  return DURATION_PRESETS.some((preset) => preset.hours === value);
}

/** La persona eligió «Otro»: se muestra el campo de horas. */
export function isOtherDuration(choice: string): boolean {
  return choice === DURATION_OTHER;
}

/**
 * Valor de `estimatedHours` al tocar una ficha de duración: una ficha con
 * horas las rellena; «Otro» conserva lo ya escrito a mano y borra el valor de
 * una ficha anterior, para que el campo quede listo para escribir.
 */
export function hoursForDurationChoice(choice: string, currentHours: string): string {
  if (isPresetHours(choice)) return choice;
  return isPresetHours(currentHours) ? '' : currentHours;
}

/**
 * Ficha de duración marcada: la que coincide con `estimatedHours`, «Otro» si
 * la persona lo eligió, o ninguna (texto vacío) si aún no ha elegido.
 */
export function selectedDurationChoice(estimatedHours: string, otherChosen: boolean): string {
  if (otherChosen) return DURATION_OTHER;
  return isPresetHours(estimatedHours) ? estimatedHours : '';
}
