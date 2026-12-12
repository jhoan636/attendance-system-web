import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, getJson, postJson, RETRY_WINDOW_MS, WAITING_NOTICE_MS } from '@/lib/http';
import { apiErrorBody, hangingFetch, jsonResponse, mockFetch, networkError } from './helpers';

let fetchMock: ReturnType<typeof mockFetch>;

beforeEach(() => {
  vi.useFakeTimers();
  fetchMock = mockFetch();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Avanza el reloj hasta que la petición termina y devuelve el error con el que falló. */
async function rejection(promise: Promise<unknown>): Promise<ApiError> {
  const settled = promise.then(
    () => {
      throw new Error('La petición debía fallar');
    },
    (error: unknown) => error,
  );
  await vi.runAllTimersAsync();
  const error = await settled;
  expect(error).toBeInstanceOf(ApiError);
  return error as ApiError;
}

describe('getJson', () => {
  it('devuelve el JSON de la respuesta y pide una sola vez', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse([{ id: 1, name: 'Sede Central' }]));

    await expect(getJson('/api/campuses')).resolves.toEqual([{ id: 1, name: 'Sede Central' }]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('/api/campuses');
    expect(init?.method).toBe('GET');
    expect(init?.body).toBeUndefined();
  });

  it('reintenta ante un error de red y avisa una sola vez de que está conectando', async () => {
    fetchMock
      .mockRejectedValueOnce(networkError())
      .mockRejectedValueOnce(networkError())
      .mockResolvedValueOnce(jsonResponse({ ok: true }));
    const onWaiting = vi.fn();

    const promise = getJson('/api/campuses', { onWaiting });
    await vi.runAllTimersAsync();

    await expect(promise).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(onWaiting).toHaveBeenCalledTimes(1);
  });

  it.each([502, 503, 504])('reintenta ante un %i mientras la API despierta', async (status) => {
    fetchMock
      .mockResolvedValueOnce(new Response('Bad Gateway', { status }))
      .mockResolvedValueOnce(jsonResponse({ ok: true }));

    const promise = getJson('/api/campuses');
    await vi.runAllTimersAsync();

    await expect(promise).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('espera cada vez más entre reintentos: 1 s, 2 s, 3 s…', async () => {
    fetchMock.mockRejectedValue(networkError());
    const promise = getJson('/api/campuses');
    promise.catch(() => undefined);

    await vi.advanceTimersByTimeAsync(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(999);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(fetchMock).toHaveBeenCalledTimes(2); // t = 1 s
    await vi.advanceTimersByTimeAsync(1_999);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(fetchMock).toHaveBeenCalledTimes(3); // t = 3 s
    await vi.advanceTimersByTimeAsync(3_000);
    expect(fetchMock).toHaveBeenCalledTimes(4); // t = 6 s

    await vi.runAllTimersAsync();
  });

  it('deja de reintentar al agotar la ventana de ~30 s y falla como error de conexión', async () => {
    fetchMock.mockRejectedValue(networkError());
    const startedAt = Date.now();

    const error = await rejection(getJson('/api/campuses'));

    expect(error.kind).toBe('network');
    expect(error.isConnectionFailure).toBe(true);
    // Intentos en t = 0, 1, 3, 6, 10, 15, 20, 25 y 30 s
    expect(fetchMock).toHaveBeenCalledTimes(9);
    expect(Date.now() - startedAt).toBe(RETRY_WINDOW_MS);
  });

  it.each([400, 404, 429, 500])('no reintenta ante un %i', async (status) => {
    fetchMock.mockResolvedValue(jsonResponse(apiErrorBody(status, 'Mensaje de la API'), status));

    const error = await rejection(getJson('/api/users/find/123456'));

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(error.kind).toBe('http');
    expect(error.status).toBe(status);
    expect(error.message).toBe('Mensaje de la API');
    expect(error.fromApi).toBe(true);
    expect(error.isConnectionFailure).toBe(false);
  });

  it('aborta un intento que no responde y lo reintenta', async () => {
    fetchMock.mockImplementationOnce(hangingFetch).mockResolvedValueOnce(jsonResponse({ ok: true }));
    const onWaiting = vi.fn();

    const promise = getJson('/api/campuses', { onWaiting });
    await vi.advanceTimersByTimeAsync(WAITING_NOTICE_MS);
    expect(onWaiting).toHaveBeenCalledTimes(1); // respuesta lenta: avisa antes de reintentar
    await vi.runAllTimersAsync();

    await expect(promise).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0]![1]?.signal?.aborted).toBe(true);
    expect(onWaiting).toHaveBeenCalledTimes(1);
  });

  it('no avisa de espera si la respuesta llega rápido', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ ok: true }));
    const onWaiting = vi.fn();

    await getJson('/api/campuses', { onWaiting });
    await vi.runAllTimersAsync();

    expect(onWaiting).not.toHaveBeenCalled();
  });

  it('marca como respuesta inválida un 200 que no es JSON', async () => {
    fetchMock.mockResolvedValue(new Response('<!doctype html><html></html>', { status: 200 }));

    const error = await rejection(getJson('/api/campuses'));

    expect(error.kind).toBe('invalid-response');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('un error que no viene de la API (proxy) no se marca como de la API', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ status: 'error', code: 404, message: 'Application not found' }, 404),
    );

    const error = await rejection(getJson('/api/users/find/123456'));

    expect(error.status).toBe(404);
    expect(error.fromApi).toBe(false);
  });
});

describe('postJson', () => {
  const body = { nationalId: '123456', serviceTypeId: 1 };

  it('envía el cuerpo como JSON', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ sessionCode: 'A1B2C3D4E5F6' }, 201));

    await expect(postJson('/api/attendance', body)).resolves.toEqual({
      sessionCode: 'A1B2C3D4E5F6',
    });

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('/api/attendance');
    expect(init?.method).toBe('POST');
    expect(init?.headers).toEqual({ 'Content-Type': 'application/json' });
    expect(JSON.parse(String(init?.body))).toEqual(body);
  });

  it('NO reintenta ante un error de red, para no duplicar el registro', async () => {
    fetchMock.mockRejectedValue(networkError());

    const error = await rejection(postJson('/api/attendance', body));

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(error.kind).toBe('network');
    expect(error.isConnectionFailure).toBe(true);
    expect(error.mayHaveBeenProcessed).toBe(true);
  });

  it('NO reintenta si se agota el tiempo de espera', async () => {
    fetchMock.mockImplementation(hangingFetch);

    const error = await rejection(postJson('/api/attendance', body));

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(error.kind).toBe('timeout');
  });

  it.each([502, 503])('reintenta ante un %i (la petición no llegó a la API)', async (status) => {
    fetchMock
      .mockResolvedValueOnce(new Response('', { status }))
      .mockResolvedValueOnce(new Response('', { status }))
      .mockResolvedValueOnce(jsonResponse({ sessionCode: 'A1B2C3D4E5F6' }, 201));
    const onWaiting = vi.fn();

    const promise = postJson('/api/attendance', body, { onWaiting });
    await vi.runAllTimersAsync();

    await expect(promise).resolves.toEqual({ sessionCode: 'A1B2C3D4E5F6' });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(onWaiting).toHaveBeenCalledTimes(1);
  });

  it('NO reintenta ante un 504: la petición pudo haberse procesado', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(new Response('', { status: 504 })));
    const onWaiting = vi.fn();

    const error = await rejection(postJson('/api/attendance', body, { onWaiting }));

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(error.status).toBe(504);
    expect(error.isConnectionFailure).toBe(true);
    expect(error.mayHaveBeenProcessed).toBe(true);
    expect(onWaiting).not.toHaveBeenCalled();
  });

  it('un 502 o un 503 garantizan que la petición no se procesó', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(new Response('', { status: 503 })));

    const error = await rejection(postJson('/api/attendance', body));

    expect(error.mayHaveBeenProcessed).toBe(false);
  });

  it('si el 503 no cede, falla como error de conexión al agotar la ventana', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(new Response('', { status: 503 })));

    const error = await rejection(postJson('/api/attendance', body));

    expect(error.status).toBe(503);
    expect(error.isConnectionFailure).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(9);
  });

  it('entrega los errores por campo de una validación fallida, sin reintentar', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(apiErrorBody(400, 'La validación falló', { email: 'Correo inválido' }), 400),
    );

    const error = await rejection(postJson('/api/users', {}));

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(error.status).toBe(400);
    expect(error.message).toBe('La validación falló');
    expect(error.fieldErrors).toEqual({ email: 'Correo inválido' });
  });

  it('no reintenta ante un 429', async () => {
    fetchMock.mockResolvedValue(jsonResponse(apiErrorBody(429, 'Demasiadas peticiones'), 429));

    const error = await rejection(postJson('/api/users', {}));

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(error.status).toBe(429);
  });
});
