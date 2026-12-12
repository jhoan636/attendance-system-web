import type { ReactNode } from 'react';
import { AlertCircle } from 'lucide-react';
import { errorId } from '@/lib/forms';

/**
 * Clases de un campo de formulario (input, select, textarea), con o sin error.
 * El contorno de foco es el general de `theme.css` (`:focus-visible`).
 */
export function fieldClass(hasError: boolean): string {
  return `w-full px-4 py-3 bg-slate-50 border-2 rounded-lg transition-colors ${
    hasError ? 'border-red-600' : 'border-slate-500 focus:border-green-700'
  }`;
}

/**
 * Atributos que enlazan un campo con su mensaje de error para los lectores de
 * pantalla. Sin mensaje no añade nada.
 */
export function fieldErrorProps(fieldId: string, message: string | undefined) {
  return message ? { 'aria-invalid': true, 'aria-describedby': errorId(fieldId) } : {};
}

/**
 * Lleva el foco a un campo con error y lo deja a media pantalla, para que se
 * vean el campo y su mensaje (abajo puede estar la franja del botón principal).
 */
export function focusInvalidField(fieldId: string) {
  const field = document.getElementById(fieldId);
  if (!field) return;
  field.focus({ preventScroll: true });
  field.scrollIntoView({ block: 'center' });
}

/** Botón principal de cada pantalla: verde, alto y a todo el ancho. */
export const primaryButtonClass =
  'w-full bg-green-700 hover:bg-green-800 text-white py-4 rounded-xl transition-all duration-200 flex items-center justify-center gap-2 shadow-lg shadow-green-700/20 hover:shadow-xl hover:shadow-green-700/30';

/**
 * Franja que mantiene el botón principal pegado al borde inferior de la
 * ventana mientras el resto de la tarjeta no cabe en pantalla. Va como último
 * hijo de una tarjeta con relleno `p-6 md:p-8`.
 */
export const stickyActionClass =
  'sticky bottom-0 z-10 -mx-6 -mb-6 px-6 py-3 md:-mx-8 md:-mb-8 md:px-8 md:py-4 bg-white border-t border-slate-200 rounded-b-2xl';

interface FieldLabelProps {
  htmlFor: string;
  required?: boolean;
  children: ReactNode;
}

export function FieldLabel({ htmlFor, required = false, children }: FieldLabelProps) {
  return (
    <label htmlFor={htmlFor} className="block text-sm text-slate-700 mb-2">
      {children} {required && <span className="text-red-600">*</span>}
    </label>
  );
}

interface FieldErrorProps {
  /** Identificador del campo al que pertenece el mensaje. */
  fieldId: string;
  message: string | undefined;
}

/** Mensaje de error bajo un campo; no pinta nada si no hay mensaje. */
export function FieldError({ fieldId, message }: FieldErrorProps) {
  if (!message) return null;
  return (
    <p id={errorId(fieldId)} role="alert" className="text-red-600 text-base mt-2 flex items-start gap-2">
      <AlertCircle className="w-5 h-5 mt-0.5 flex-shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </p>
  );
}
