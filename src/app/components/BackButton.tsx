import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';

interface BackButtonProps {
  onClick: () => void;
  children: ReactNode;
}

/**
 * Botón para volver atrás sin recargar («Cambiar documento», «Cambiar rol»).
 * Se ve como un enlace discreto (sin borde ni fondo) para no competir con la
 * acción principal, pero mide al menos 44 px de alto para tocarlo con el dedo.
 */
export function BackButton({ onClick, children }: BackButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center justify-center gap-1.5 min-h-11 px-3 py-2 rounded-lg text-sm text-slate-600 transition-colors hover:bg-slate-200/60 hover:text-green-800"
    >
      <ArrowLeft className="w-4 h-4" aria-hidden="true" />
      {children}
    </button>
  );
}
