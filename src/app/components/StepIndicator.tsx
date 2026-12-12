import { Check } from 'lucide-react';

const STEPS = ['Quién eres', 'Tu visita', 'Listo'] as const;

interface StepIndicatorProps {
  /** Paso en el que está la persona: 1 documento, perfil o registro; 2 sesión; 3 confirmación. */
  current: 1 | 2 | 3;
  /** El paso actual ya está hecho (confirmación). */
  completed?: boolean;
}

/**
 * Indicador de pasos del recorrido, encima de la cabecera de cada pantalla.
 * En pantallas angostas solo el paso actual lleva texto visible; los demás lo
 * conservan para los lectores de pantalla.
 */
export function StepIndicator({ current, completed = false }: StepIndicatorProps) {
  return (
    <ol aria-label="Pasos del registro de asistencia" className="flex items-center justify-center gap-2 mb-3 text-sm">
      {STEPS.map((label, index) => {
        const number = index + 1;
        const isCurrent = number === current;
        const isDone = number < current || (isCurrent && completed);

        let circleClass = 'bg-white border border-slate-300 text-slate-600';
        if (isCurrent) circleClass = 'bg-green-700 text-white';
        else if (isDone) circleClass = 'bg-green-100 text-green-800';

        return (
          <li key={label} aria-current={isCurrent ? 'step' : undefined} className="flex items-center gap-2">
            {index > 0 && <span aria-hidden="true" className="w-4 sm:w-8 h-px bg-slate-300" />}
            <span
              aria-hidden="true"
              className={`w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-medium ${circleClass}`}
            >
              {isDone ? <Check className="w-4 h-4" /> : number}
            </span>
            <span className={isCurrent ? 'text-slate-900 font-medium' : 'sr-only sm:not-sr-only text-slate-600'}>
              <span className="sr-only">Paso {number}: </span>
              {label}
              {isDone && <span className="sr-only"> (completado)</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
