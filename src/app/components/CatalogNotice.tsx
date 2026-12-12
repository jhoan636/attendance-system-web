import { AlertCircle } from 'lucide-react';
import type { CatalogState } from '@/app/hooks/useCatalog';
import { MSG_CATALOGS_FAILED, MSG_CONNECTING } from '@/lib/messages';

interface CatalogNoticeProps {
  /** Catálogos de los que dependen las listas del formulario. */
  catalogs: CatalogState[];
}

/**
 * Aviso bajo las listas desplegables mientras sus opciones no han llegado
 * (la API puede estar despertando) o si no se pudieron cargar. Con los
 * catálogos ya en caché no pinta nada.
 */
export function CatalogNotice({ catalogs }: CatalogNoticeProps) {
  const failed = catalogs.filter((catalog) => catalog.status === 'error');

  if (failed.length > 0) {
    return (
      <p className="text-red-600 text-xs mt-2 flex items-center gap-1" role="alert">
        <AlertCircle className="w-3 h-3" /> {MSG_CATALOGS_FAILED}
        <button
          type="button"
          onClick={() => failed.forEach((catalog) => catalog.retry())}
          className="text-xs underline"
        >
          Reintentar
        </button>
      </p>
    );
  }

  if (catalogs.some((catalog) => catalog.status === 'loading')) {
    return (
      <p className="text-slate-500 text-xs mt-2" role="status">
        {MSG_CONNECTING}
      </p>
    );
  }

  return null;
}
