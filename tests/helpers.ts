import { vi } from 'vitest';

/** Respuesta JSON como las de la API. */
export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/** Cuerpo de error con el formato `ApiError` del contrato. */
export function apiErrorBody(
  status: number,
  message: string,
  fieldErrors?: Record<string, string>,
): Record<string, unknown> {
  return {
    timestamp: '2026-12-11T15:00:00Z',
    status,
    error: 'Error',
    message,
    path: '/api/prueba',
    ...(fieldErrors ? { fieldErrors } : {}),
  };
}

type FetchArgs = [input: string, init?: RequestInit];

/** Sustituye `fetch` por un simulado y lo devuelve para programar respuestas. */
export function mockFetch() {
  const mock = vi.fn<(...args: FetchArgs) => Promise<Response>>();
  vi.stubGlobal('fetch', mock);
  return mock;
}

/** Error que lanza `fetch` cuando no hay red. */
export function networkError(): TypeError {
  return new TypeError('Failed to fetch');
}

/** `fetch` que no responde nunca y solo termina cuando se aborta la petición. */
export function hangingFetch(_input: string, init?: RequestInit): Promise<Response> {
  return new Promise((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => {
      reject(new DOMException('La operación fue abortada', 'AbortError'));
    });
  });
}
