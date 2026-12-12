/**
 * Catálogos de la API con caché en memoria.
 *
 * `prewarmCatalogs()` se llama desde la pantalla de documento: pide los cuatro
 * catálogos en paralelo y en segundo plano. Así la API (que puede estar
 * dormida) despierta mientras la persona teclea, y las pantallas de registro y
 * de sesión reutilizan la caché en lugar de volver a pedirlos.
 */
import type { CatalogItem } from '@/types';
import { ApiError, getJson, isRecord } from '@/lib/http';

export type CatalogKey = 'campuses' | 'academicPrograms' | 'serviceTypes' | 'accompanimentCourses';

const CATALOG_PATHS: Record<CatalogKey, string> = {
  campuses: '/api/campuses',
  academicPrograms: '/api/academic-programs',
  serviceTypes: '/api/service-types',
  accompanimentCourses: '/api/accompaniment-courses',
};

const CATALOG_KEYS = Object.keys(CATALOG_PATHS) as CatalogKey[];

/** Pasado este tiempo la caché se sigue usando, pero se refresca en segundo plano. */
export const CATALOG_TTL_MS = 5 * 60_000;
/** Tras un fallo, el precalentamiento no vuelve a intentarlo hasta pasado este tiempo. */
export const PREWARM_COOLDOWN_MS = 10_000;

interface CacheEntry {
  data: CatalogItem[] | null;
  fetchedAt: number;
  failedAt: number | null;
  pending: Promise<CatalogItem[]> | null;
}

const cache = new Map<CatalogKey, CacheEntry>();

function entryFor(key: CatalogKey): CacheEntry {
  let entry = cache.get(key);
  if (!entry) {
    entry = { data: null, fetchedAt: 0, failedAt: null, pending: null };
    cache.set(key, entry);
  }
  return entry;
}

function parseCatalog(raw: unknown): CatalogItem[] {
  if (!Array.isArray(raw)) {
    throw new ApiError('invalid-response', 'Respuesta inesperada del servidor');
  }
  const items: CatalogItem[] = [];
  for (const item of raw as unknown[]) {
    if (isRecord(item) && typeof item.id === 'number' && typeof item.name === 'string') {
      items.push({ id: item.id, name: item.name });
    }
  }
  return items;
}

/** Pide el catálogo a la API; las llamadas simultáneas comparten la misma petición. */
function fetchCatalog(key: CatalogKey): Promise<CatalogItem[]> {
  const entry = entryFor(key);
  if (entry.pending) return entry.pending;

  const pending = getJson(CATALOG_PATHS[key])
    .then(parseCatalog)
    .then(
      (items) => {
        entry.data = items;
        entry.fetchedAt = Date.now();
        entry.failedAt = null;
        return items;
      },
      (error: unknown) => {
        entry.failedAt = Date.now();
        throw error;
      },
    )
    .finally(() => {
      entry.pending = null;
    });

  entry.pending = pending;
  return pending;
}

function isStale(entry: CacheEntry): boolean {
  return Date.now() - entry.fetchedAt > CATALOG_TTL_MS;
}

function ignoreFailure(): void {
  // Petición en segundo plano: quien necesite el catálogo verá el error al pedirlo.
}

/** Catálogo en caché (aunque esté vencido), o null si todavía no se ha cargado. */
export function getCachedCatalog(key: CatalogKey): CatalogItem[] | null {
  return cache.get(key)?.data ?? null;
}

/**
 * Devuelve el catálogo desde la caché si existe (refrescándolo en segundo
 * plano cuando está vencido); si no, espera a la petición.
 */
export function getCatalog(key: CatalogKey): Promise<CatalogItem[]> {
  const entry = entryFor(key);
  if (entry.data) {
    if (isStale(entry)) fetchCatalog(key).catch(ignoreFailure);
    return Promise.resolve(entry.data);
  }
  return fetchCatalog(key);
}

/**
 * Pide en segundo plano y en paralelo los catálogos que falten o estén
 * vencidos. No hace nada si la caché está vigente, así que puede llamarse en
 * cada pulsación de tecla.
 */
export function prewarmCatalogs(): void {
  const now = Date.now();
  for (const key of CATALOG_KEYS) {
    const entry = entryFor(key);
    if (entry.pending) continue;
    if (entry.data && !isStale(entry)) continue;
    if (entry.failedAt !== null && now - entry.failedAt < PREWARM_COOLDOWN_MS) continue;
    fetchCatalog(key).catch(ignoreFailure);
  }
}

/** Vacía la caché (para las pruebas). */
export function clearCatalogCache(): void {
  cache.clear();
}
