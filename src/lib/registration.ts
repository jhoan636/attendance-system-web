/**
 * Lógica del formulario de registro, sin React: validación, normalización y
 * construcción del cuerpo de `POST /api/users`.
 */
import type { CreateUserRequest, Role } from '@/types';

export interface RegistrationForm {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  campusId: string;
  academicProgramId: string;
  semester: string;
  roleAccessCode: string;
}

export type RegistrationField = keyof RegistrationForm;
export type RegistrationErrors = Partial<Record<RegistrationField, string>>;

export const EMPTY_REGISTRATION_FORM: RegistrationForm = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  campusId: '',
  academicProgramId: '',
  semester: '',
  roleAccessCode: '',
};

/**
 * Longitudes máximas de los campos de texto: los límites de las columnas de la
 * API, salvo la cédula, que en el kiosko son 12 dígitos como máximo.
 */
export const FIELD_MAX_LENGTH = {
  nationalId: 12,
  firstName: 100,
  lastName: 100,
  email: 150,
  phone: 20,
  roleAccessCode: 50,
  comments: 1000,
} as const;

/** Código de acceso con el que se registran los invitados. */
const GUEST_ACCESS_CODE = 'INV-2026';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\d{10,15}$/;
const NATIONAL_ID_PATTERN = /^\d{6,12}$/;

/** Cédula válida: solo números, de 6 a 12 dígitos. */
export function isValidNationalId(value: string): boolean {
  return NATIONAL_ID_PATTERN.test(value);
}

/** Deja solo los dígitos del teléfono: es lo que se valida y lo que se envía. */
export function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, '');
}

export function requiresAcademicProgram(role: Role): boolean {
  return role === 'ESTUDIANTE' || role === 'MONITOR' || role === 'PROFESOR';
}

export function requiresSemester(role: Role): boolean {
  return role === 'ESTUDIANTE' || role === 'MONITOR';
}

export function requiresAccessCode(role: Role): boolean {
  return role === 'PROFESOR' || role === 'MONITOR';
}

/** Valida el formulario para el rol elegido. Devuelve un objeto vacío si todo es válido. */
export function validateRegistration(form: RegistrationForm, role: Role): RegistrationErrors {
  const errors: RegistrationErrors = {};

  if (!form.firstName.trim()) errors.firstName = 'El nombre es requerido';
  if (!form.lastName.trim()) errors.lastName = 'El apellido es requerido';

  if (!form.email.trim()) {
    errors.email = 'El correo es requerido';
  } else if (!EMAIL_PATTERN.test(form.email.trim())) {
    errors.email = 'Formato de correo inválido';
  }

  if (!form.phone.trim()) {
    errors.phone = 'El teléfono es requerido';
  } else if (!PHONE_PATTERN.test(normalizePhone(form.phone))) {
    errors.phone = 'Número de teléfono inválido (10-15 dígitos)';
  }

  if (!form.campusId.trim()) errors.campusId = 'La sede es requerida';

  if (requiresAcademicProgram(role) && !form.academicProgramId.trim()) {
    errors.academicProgramId = 'La carrera/programa es requerida';
  }

  if (requiresSemester(role)) {
    const semester = form.semester.trim();
    if (!semester) {
      errors.semester = 'El semestre es requerido';
    } else if (!/^\d+$/.test(semester)) {
      errors.semester = 'El semestre debe ser un número entero';
    } else if (Number(semester) < 1 || Number(semester) > 10) {
      errors.semester = 'El semestre debe estar entre 1 y 10';
    }
  }

  if (requiresAccessCode(role) && !form.roleAccessCode.trim()) {
    errors.roleAccessCode = 'El código de acceso es requerido';
  }

  return errors;
}

/**
 * Cuerpo de `POST /api/users` a partir de un formulario ya validado.
 * El rol no se envía: la API lo resuelve a partir del código de acceso
 * (sin código asigna estudiante).
 */
export function buildCreateUserRequest(
  nationalId: string,
  role: Role,
  form: RegistrationForm,
): CreateUserRequest {
  const request: CreateUserRequest = {
    nationalId,
    firstName: form.firstName.trim(),
    lastName: form.lastName.trim(),
    email: form.email.trim(),
    phone: normalizePhone(form.phone),
  };

  if (form.campusId) request.campusId = Number(form.campusId);
  if (form.academicProgramId) request.academicProgramId = Number(form.academicProgramId);
  if (requiresSemester(role) && form.semester.trim()) {
    request.semester = Number(form.semester.trim());
  }

  if (role === 'INVITADO') {
    request.roleAccessCode = GUEST_ACCESS_CODE;
  } else if (requiresAccessCode(role) && form.roleAccessCode.trim()) {
    request.roleAccessCode = form.roleAccessCode.trim();
  }

  return request;
}

const FORM_FIELDS: ReadonlySet<string> = new Set(Object.keys(EMPTY_REGISTRATION_FORM));

function isFormField(field: string): field is RegistrationField {
  return FORM_FIELDS.has(field);
}

/** El formulario muestra ese campo para el rol elegido. */
function isVisibleField(field: RegistrationField, role: Role): boolean {
  if (field === 'semester') return requiresSemester(role);
  if (field === 'roleAccessCode') return requiresAccessCode(role);
  return true;
}

export const MSG_FIX_FORM_ERRORS = 'Por favor corrige los errores en el formulario';

/** Nombre, para el aviso general, de los campos que pueden no estar en el formulario. */
const HIDDEN_FIELD_LABELS: Readonly<Record<string, string>> = {
  nationalId: 'Cédula',
  semester: 'Semestre',
  roleAccessCode: 'Código de Acceso',
};

/**
 * Lleva los `fieldErrors` de la API a los campos que el formulario muestra
 * para ese rol. Los demás (por ejemplo `nationalId`) no se pueden marcar en
 * ningún campo: van en el aviso general (`describeServerFieldErrors`).
 */
export function mapServerFieldErrors(
  fieldErrors: Readonly<Record<string, string>>,
  role: Role,
): RegistrationErrors {
  const errors: RegistrationErrors = {};
  for (const [field, message] of Object.entries(fieldErrors)) {
    if (isFormField(field) && isVisibleField(field, role)) errors[field] = message;
  }
  return errors;
}

/**
 * Texto del aviso general tras una validación rechazada por la API: pide
 * corregir los campos marcados y añade los mensajes de los campos que no se
 * pudieron marcar, para que el aviso nunca quede sin explicación.
 */
export function describeServerFieldErrors(
  fieldErrors: Readonly<Record<string, string>>,
  visibleErrors: RegistrationErrors,
): string {
  const hidden = Object.entries(fieldErrors)
    .filter(([field, message]) => !(field in visibleErrors) && message.trim() !== '')
    .map(([field, message]) => {
      const label = HIDDEN_FIELD_LABELS[field];
      return label ? `${label}: ${message.trim()}` : message.trim();
    });
  const hasVisible = Object.keys(visibleErrors).length > 0;

  if (hidden.length === 0) return MSG_FIX_FORM_ERRORS;
  const details = hidden.join('. ');
  return hasVisible ? `${MSG_FIX_FORM_ERRORS}. ${details}` : details;
}
