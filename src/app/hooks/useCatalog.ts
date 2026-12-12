import { useCallback, useEffect, useState } from 'react';
import type { CatalogItem } from '@/types';
import { getCachedCatalog, getCatalog, type CatalogKey } from '@/lib/catalogs';

export type CatalogStatus = 'loading' | 'ready' | 'error';

export interface CatalogState {
  items: CatalogItem[];
  status: CatalogStatus;
  /** Vuelve a pedir el catálogo tras un error. */
  retry: () => void;
}

/**
 * Catálogo listo para un `<select>`. Si ya está en la caché (lo normal: se
 * precalienta en la pantalla de documento) está disponible desde el primer
 * render, sin petición.
 */
export function useCatalog(key: CatalogKey): CatalogState {
  const [state, setState] = useState<{ items: CatalogItem[]; status: CatalogStatus }>(() => {
    const cached = getCachedCatalog(key);
    return cached ? { items: cached, status: 'ready' } : { items: [], status: 'loading' };
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    getCatalog(key).then(
      (items) => {
        if (active) setState({ items, status: 'ready' });
      },
      () => {
        if (active) setState({ items: [], status: 'error' });
      },
    );
    return () => {
      active = false;
    };
  }, [key, attempt]);

  const retry = useCallback(() => {
    setState({ items: [], status: 'loading' });
    setAttempt((current) => current + 1);
  }, []);

  return { ...state, retry };
}
