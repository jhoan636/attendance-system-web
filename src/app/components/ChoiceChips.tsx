import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { errorId } from '@/lib/forms';

export interface ChoiceOption {
  value: string;
  label: string;
}

interface ChoiceChipsProps {
  /** Identificador del grupo; también es el `name` de los radios. */
  id: string;
  /** Texto que nombra al grupo (lo que en un campo sería la etiqueta). */
  label: ReactNode;
  options: readonly ChoiceOption[];
  /** Opción marcada; texto vacío si no hay ninguna. */
  value: string;
  onChange: (value: string) => void;
  /** Mensaje de error del grupo, si lo hay (lo pinta quien usa el componente). */
  error?: string;
  /** Clases de la rejilla de fichas (columnas). */
  gridClassName?: string;
}

/**
 * Opciones para tocar: un grupo de radios con forma de ficha. Con teclado se
 * comporta como cualquier grupo de radios (Tab entra, las flechas cambian).
 */
export function ChoiceChips({
  id,
  label,
  options,
  value,
  onChange,
  error,
  gridClassName = 'grid grid-cols-2 sm:grid-cols-3 gap-2',
}: ChoiceChipsProps) {
  const labelId = `${id}-label`;

  return (
    <div
      role="radiogroup"
      aria-labelledby={labelId}
      aria-required="true"
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? errorId(id) : undefined}
    >
      <p id={labelId} className="block text-sm font-medium text-slate-700 mb-2">
        {label}
      </p>
      <div className={gridClassName}>
        {options.map((option, index) => {
          const checked = option.value === value;
          return (
            <label key={option.value} className="relative block cursor-pointer">
              <input
                type="radio"
                // El primero lleva el id del grupo: ahí va el foco si falta elegir
                id={index === 0 ? id : undefined}
                name={id}
                value={option.value}
                checked={checked}
                onChange={() => onChange(option.value)}
                className="peer sr-only"
              />
              <span
                className={`min-h-12 h-full px-3 py-2 flex items-center justify-center gap-1.5 text-center border-2 rounded-xl transition-colors peer-focus-visible:outline-[3px] peer-focus-visible:outline-green-700 peer-focus-visible:outline-offset-2 ${
                  checked
                    ? 'bg-green-50 border-green-700 text-green-900 font-medium'
                    : `bg-slate-50 text-slate-900 font-normal hover:border-green-700 ${error ? 'border-red-600' : 'border-slate-500'}`
                }`}
              >
                {checked && <Check className="w-4 h-4 flex-shrink-0" aria-hidden="true" />}
                {option.label}
              </span>
            </label>
          );
        })}
      </div>
    </div>
  );
}
