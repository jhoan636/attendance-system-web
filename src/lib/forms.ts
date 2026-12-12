/** Utilidades comunes de los formularios del kiosko, sin React. */

/** Primer campo con error, en el orden en que los campos aparecen en pantalla. */
export function firstInvalidField<Field extends string>(
  errors: Partial<Record<Field, string>>,
  fieldOrder: readonly Field[],
): Field | null {
  return fieldOrder.find((field) => Boolean(errors[field])) ?? null;
}

/** Identificador del mensaje de error de un campo (para `aria-describedby`). */
export function errorId(fieldId: string): string {
  return `${fieldId}-error`;
}
