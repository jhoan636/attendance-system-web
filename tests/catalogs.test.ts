import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CATALOG_TTL_MS,
  clearCatalogCache,
  getCachedCatalog,
  getCatalog,
  PREWARM_COOLDOWN_MS,
  prewarmCatalogs,
} from '@/lib/catalogs';
import { apiErrorBody, jsonResponse, mockFetch } from './helpers';

const CAMPUSES = [{ id: 1, name: 'Poblado' }];
const PROGRAMS = [{ id: 2, name: 'Ingeniería Informática' }];
const SERVICE_TYPES = [{ id: 3, name: 'Asesoría' }];
const COURSES = [{ id: 4, name: 'Cálculo Diferencial' }];

const CATALOGS: Record<string, { id: number; name: string }[]> = {
  '/api/campuses': CAMPUSES,
  '/api/academic-programs': PROGRAMS,
  '/api/service-types': SERVICE_TYPES,
  '/api/accompaniment-courses': COURSES,
};

let fetchMock: ReturnType<typeof mockFetch>;

function serveCatalogs() {
  fetchMock.mockImplementation((url) => Promise.resolve(jsonResponse(CATALOGS[url] ?? [])));
}

function serveError() {
  fetchMock.mockImplementation(() =>
    Promise.resolve(jsonResponse(apiErrorBody(500, 'Error inesperado'), 500)),
  );
}

function requestedPaths(): string[] {
  return fetchMock.mock.calls.map(([url]) => url).sort();
}

beforeEach(() => {
  vi.useFakeTimers();
  clearCatalogCache();
  fetchMock = mockFetch();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('prewarmCatalogs', () => {
  it('pide los cuatro catálogos en paralelo', async () => {
    serveCatalogs();

    prewarmCatalogs();

    // Las cuatro peticiones salen a la vez, sin esperar la respuesta de la anterior
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(requestedPaths()).toEqual(Object.keys(CATALOGS).sort());
    await vi.runAllTimersAsync();
  });

  it('deja la caché lista: las pantallas no vuelven a pedir nada', async () => {
    serveCatalogs();
    prewarmCatalogs();
    await vi.runAllTimersAsync();

    await expect(getCatalog('campuses')).resolves.toEqual(CAMPUSES);
    await expect(getCatalog('academicPrograms')).resolves.toEqual(PROGRAMS);
    await expect(getCatalog('serviceTypes')).resolves.toEqual(SERVICE_TYPES);
    await expect(getCatalog('accompanimentCourses')).resolves.toEqual(COURSES);
    expect(getCachedCatalog('campuses')).toEqual(CAMPUSES);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('no repite peticiones si se llama muchas veces (una por tecla)', async () => {
    serveCatalogs();

    for (let i = 0; i < 10; i++) prewarmCatalogs();
    await vi.runAllTimersAsync();
    for (let i = 0; i < 10; i++) prewarmCatalogs();
    await vi.runAllTimersAsync();

    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('vuelve a pedirlos cuando la caché vence (despierta la API tras un rato sin uso)', async () => {
    serveCatalogs();
    prewarmCatalogs();
    await vi.runAllTimersAsync();

    await vi.advanceTimersByTimeAsync(CATALOG_TTL_MS + 1);
    prewarmCatalogs();
    await vi.runAllTimersAsync();

    expect(fetchMock).toHaveBeenCalledTimes(8);
  });

  it('tras un fallo espera antes de volver a intentarlo', async () => {
    serveError();

    prewarmCatalogs();
    await vi.runAllTimersAsync();
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(getCachedCatalog('campuses')).toBeNull();

    prewarmCatalogs();
    expect(fetchMock).toHaveBeenCalledTimes(4);

    await vi.advanceTimersByTimeAsync(PREWARM_COOLDOWN_MS);
    prewarmCatalogs();
    expect(fetchMock).toHaveBeenCalledTimes(8);
    await vi.runAllTimersAsync();
  });
});

describe('getCatalog', () => {
  it('comparte la petición en curso del precalentamiento', async () => {
    serveCatalogs();
    prewarmCatalogs();

    const campuses = getCatalog('campuses');
    await vi.runAllTimersAsync();

    await expect(campuses).resolves.toEqual(CAMPUSES);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('pide el catálogo si no está en caché y lo guarda', async () => {
    serveCatalogs();

    await expect(getCatalog('serviceTypes')).resolves.toEqual(SERVICE_TYPES);
    await expect(getCatalog('serviceTypes')).resolves.toEqual(SERVICE_TYPES);

    expect(requestedPaths()).toEqual(['/api/service-types']);
  });

  it('no guarda un fallo: la siguiente llamada vuelve a pedirlo', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(apiErrorBody(500, 'Error inesperado'), 500))
      .mockResolvedValueOnce(jsonResponse(CAMPUSES));

    await expect(getCatalog('campuses')).rejects.toMatchObject({ status: 500 });
    await expect(getCatalog('campuses')).resolves.toEqual(CAMPUSES);
  });

  it('con la caché vencida responde al instante y refresca en segundo plano', async () => {
    serveCatalogs();
    await getCatalog('campuses');
    await vi.advanceTimersByTimeAsync(CATALOG_TTL_MS + 1);
    const updated = [...CAMPUSES, { id: 9, name: 'Bello' }];
    fetchMock.mockImplementation(() => Promise.resolve(jsonResponse(updated)));

    await expect(getCatalog('campuses')).resolves.toEqual(CAMPUSES);
    await vi.runAllTimersAsync();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    await expect(getCatalog('campuses')).resolves.toEqual(updated);
  });

  it('si el refresco falla conserva los datos que tenía', async () => {
    serveCatalogs();
    await getCatalog('campuses');
    await vi.advanceTimersByTimeAsync(CATALOG_TTL_MS + 1);
    serveError();

    await expect(getCatalog('campuses')).resolves.toEqual(CAMPUSES);
    await vi.runAllTimersAsync();

    expect(getCachedCatalog('campuses')).toEqual(CAMPUSES);
  });

  it('descarta elementos mal formados y rechaza una respuesta que no es una lista', async () => {
    const mixed = [{ id: 1, name: 'Poblado' }, { id: 'x' }, null, { name: 'Sin id' }];
    fetchMock
      .mockResolvedValueOnce(jsonResponse(mixed))
      .mockResolvedValueOnce(jsonResponse({ content: [] }));

    await expect(getCatalog('campuses')).resolves.toEqual(CAMPUSES);
    await expect(getCatalog('serviceTypes')).rejects.toMatchObject({ kind: 'invalid-response' });
  });
});
