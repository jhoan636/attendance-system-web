import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';

interface BackButtonProps {
  onClick: () => void;
  children: ReactNode;
}

/**
 * Botón para volver atrás sin recargar («Cambiar documento», «Cambiar rol»).
 * Mide al menos 44 px de alto para poder tocarlo con el dedo.
 */
export function BackButton({ onClick, children }: BackButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center justify-center gap-2 min-h-11 px-4 py-2 bg-white border border-green-700 rounded-xl text-green-700 shadow-sm transition-colors hover:bg-green-50 hover:border-green-800 hover:text-green-800"
    >
      <ArrowLeft className="w-5 h-5" aria-hidden="true" />
      {children}
    </button>
  );
}
