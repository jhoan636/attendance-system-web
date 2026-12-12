/** Rol tal como lo devuelve la API (enum en mayúsculas). */
export type Role = 'PROFESOR' | 'MONITOR' | 'ESTUDIANTE' | 'INVITADO';

/** Usuario según `UserResponse` de la API. Único modelo de usuario del frontend. */
export interface User {
  nationalId: string;
  fullName: string;
  email: string;
  phone: string;
  campus: string | null;
  academicProgram: string | null;
  semester: number | null;
  role: Role;
  /** Fecha de alta en ISO-8601, o null si la API no la envía. */
  createdAt: string | null;
}

/** Elemento de catálogo (`{ id, name }`). */
export interface CatalogItem {
  id: number;
  name: string;
}

/** Cuerpo de `POST /api/users`. */
export interface CreateUserRequest {
  nationalId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  campusId?: number;
  academicProgramId?: number;
  semester?: number;
  roleAccessCode?: string;
}

/** Cuerpo de `POST /api/attendance`. */
export interface AttendanceRequest {
  nationalId: string;
  serviceTypeId: number;
  accompanimentCourseId?: number;
  estimatedHours: number;
  authorization: boolean;
  comments?: string;
}

/** Asistencia registrada según `AttendanceResponse` de la API. */
export interface Attendance {
  /** Código de 12 caracteres generado por la API; null si la respuesta no lo trae. */
  sessionCode: string | null;
  serviceType: string | null;
  accompanimentCourse: string | null;
  estimatedHours: number | null;
  comments: string | null;
  /** Instante de registro en ISO-8601 (UTC), o null si la API no lo envía. */
  createdAt: string | null;
}
