import type { Role } from '@/types';

/** Roles en el orden en que se ofrecen en el registro: primero el más frecuente. */
export const ROLES: readonly Role[] = ['ESTUDIANTE', 'MONITOR', 'PROFESOR', 'INVITADO'];

/** Único lugar donde el rol de la API se traduce a la etiqueta que ve el usuario. */
const ROLE_LABELS: Record<Role, string> = {
  PROFESOR: 'Profesor',
  MONITOR: 'Monitor',
  ESTUDIANTE: 'Estudiante',
  INVITADO: 'Invitado',
};

export function roleLabel(role: Role): string {
  return ROLE_LABELS[role];
}

/**
 * Convierte el valor de `role` de una respuesta en un `Role`.
 * Acepta cualquier combinación de mayúsculas; un valor desconocido o ausente
 * se trata como invitado (el rol con menos campos).
 */
export function parseRole(value: unknown): Role {
  if (typeof value === 'string') {
    const normalized = value.trim().toUpperCase();
    const match = ROLES.find((role) => role === normalized);
    if (match) return match;
  }
  return 'INVITADO';
}
