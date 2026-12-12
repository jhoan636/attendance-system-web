import { describe, expect, it } from 'vitest';
import {
  formatLongDate,
  formatTime,
  groupSessionCode,
  MISSING_VALUE,
  parseApiDate,
  spellOutSessionCode,
} from '@/lib/format';
import { ApiError } from '@/lib/http';
import { describeError, MSG_NO_CONNECTION, MSG_TOO_MANY_ATTEMPTS } from '@/lib/messages';
import { requiresAccessCode } from '@/lib/registration';
import { parseRole, roleLabel, ROLES } from '@/lib/roles';

describe('roles', () => {
  it('traduce el rol de la API a la etiqueta que ve el usuario', () => {
    expect(roleLabel('PROFESOR')).toBe('Profesor');
    expect(roleLabel('MONITOR')).toBe('Monitor');
    expect(roleLabel('ESTUDIANTE')).toBe('Estudiante');
    expect(roleLabel('INVITADO')).toBe('Invitado');
  });

  it('ofrece los roles empezando por el más frecuente', () => {
    expect(ROLES).toEqual(['ESTUDIANTE', 'MONITOR', 'PROFESOR', 'INVITADO']);
  });

  it('monitor y profesor son los roles que piden código de acceso', () => {
    expect(ROLES.filter(requiresAccessCode)).toEqual(['MONITOR', 'PROFESOR']);
  });

  it('reconoce el rol en mayúsculas y también con otra capitalización', () => {
    expect(parseRole('PROFESOR')).toBe('PROFESOR');
    expect(parseRole('Monitor')).toBe('MONITOR');
    expect(parseRole(' estudiante ')).toBe('ESTUDIANTE');
  });

  it('trata un rol desconocido o ausente como invitado', () => {
    expect(parseRole('ADMIN')).toBe('INVITADO');
    expect(parseRole(undefined)).toBe('INVITADO');
    expect(parseRole(null)).toBe('INVITADO');
    expect(parseRole(3)).toBe('INVITADO');
  });
});

describe('formato de fecha y hora', () => {
  // 11 de diciembre de 2026 a las 20:05 UTC = 15:05 en Colombia (UTC-5)
  const createdAt = '2026-12-11T20:05:09.123456Z';
  const bogota = 'America/Bogota';

  it('escribe la fecha en español', () => {
    expect(formatLongDate(createdAt, bogota)).toBe('viernes, 11 de diciembre de 2026');
  });

  it('convierte el instante UTC a la hora local', () => {
    expect(formatTime(createdAt, bogota)).toMatch(/^0?3:05\sp\.\sm\.$/);
    // De madrugada en UTC todavía es el día anterior en Colombia
    expect(formatLongDate('2026-12-12T03:30:00Z', bogota)).toBe('viernes, 11 de diciembre de 2026');
  });

  it('da el mismo formato a la hora del equipo (pantalla de sesión) que a la de la API', () => {
    const now = new Date(createdAt);

    expect(formatLongDate(now, bogota)).toBe(formatLongDate(createdAt, bogota));
    expect(formatTime(now, bogota)).toBe(formatTime(createdAt, bogota));
    expect(formatTime(new Date(Number.NaN))).toBe(MISSING_VALUE);
  });

  it('muestra un guion si la API no envió la fecha o no es válida', () => {
    expect(formatLongDate(null)).toBe(MISSING_VALUE);
    expect(formatTime(undefined)).toBe(MISSING_VALUE);
    expect(formatLongDate('no es una fecha')).toBe(MISSING_VALUE);
    expect(parseApiDate('')).toBeNull();
  });

  it('recorta las fracciones de segundo más finas que el milisegundo', () => {
    const withNanos = parseApiDate('2026-12-11T20:05:09.123456789Z');

    expect(withNanos?.toISOString()).toBe('2026-12-11T20:05:09.123Z');
    expect(parseApiDate('2026-12-11T20:05:09Z')?.toISOString()).toBe('2026-12-11T20:05:09.000Z');
  });

  it('acepta la fecha sin zona de UserResponse (LocalDateTime)', () => {
    expect(parseApiDate('2026-02-03T09:15:00.123456')).toBeInstanceOf(Date);
    // Sin zona se interpreta como UTC, igual que la guarda la API
    expect(parseApiDate('2026-12-12T03:21:00.123456')?.toISOString()).toBe('2026-12-12T03:21:00.123Z');
    expect(formatLongDate('2026-12-12T03:21:00', 'America/Bogota')).toContain('11 de diciembre');
    expect(parseApiDate('2026-12-12T03:21:00-05:00')?.toISOString()).toBe('2026-12-12T08:21:00.000Z');
  });
});

describe('código de asistencia', () => {
  it('agrupa los 12 caracteres de a cuatro sin cambiarlos', () => {
    expect(groupSessionCode('01A5661F4FDD')).toEqual(['01A5', '661F', '4FDD']);
    expect(groupSessionCode('01A5661F4FDD').join('')).toBe('01A5661F4FDD');
  });

  it('conserva mayúsculas y minúsculas tal como llegan de la API', () => {
    expect(groupSessionCode('a1B2c3D4e5F6')).toEqual(['a1B2', 'c3D4', 'e5F6']);
  });

  it('si el código no tiene 12 caracteres, el último grupo queda más corto', () => {
    expect(groupSessionCode('ABCDEFGHIJ')).toEqual(['ABCD', 'EFGH', 'IJ']);
    expect(groupSessionCode('ABC')).toEqual(['ABC']);
    expect(groupSessionCode('')).toEqual([]);
  });

  it('ignora los espacios que pudiera traer el código', () => {
    expect(groupSessionCode(' 01A5 661F4FDD ')).toEqual(['01A5', '661F', '4FDD']);
  });

  it('para lectores de pantalla lo deletrea carácter a carácter, con pausa entre grupos', () => {
    expect(spellOutSessionCode('01A5661F4FDD')).toBe('0 1 A 5, 6 6 1 F, 4 F D D');
    expect(spellOutSessionCode('')).toBe('');
  });
});

describe('describeError', () => {
  const fallback = 'Mensaje genérico';
  const apiError = (status: number, message = 'Mensaje de la API') =>
    new ApiError('http', message, { status, fromApi: true });

  it('explica el 429 como demasiados intentos', () => {
    const message = describeError(apiError(429), { fallback, showServerMessage: true });

    expect(message).toBe(MSG_TOO_MANY_ATTEMPTS);
  });

  it.each([502, 503, 504])('explica el %i como falta de conexión', (status) => {
    const error = new ApiError('http', 'Error', { status });

    expect(describeError(error, { fallback })).toBe(MSG_NO_CONNECTION);
  });

  it('explica los errores de red y de tiempo agotado como falta de conexión', () => {
    expect(describeError(new ApiError('network', 'x'), { fallback })).toBe(MSG_NO_CONNECTION);
    expect(describeError(new ApiError('timeout', 'x'), { fallback })).toBe(MSG_NO_CONNECTION);
  });

  it('en un envío sin respuesta avisa de que no se sabe si quedó guardado', () => {
    const options = { fallback, unconfirmedWrite: 'No se pudo confirmar' };

    expect(describeError(new ApiError('network', 'x'), options)).toBe('No se pudo confirmar');
    expect(describeError(new ApiError('timeout', 'x'), options)).toBe('No se pudo confirmar');
    // Un 504 puede llegar con la petición ya procesada
    expect(describeError(new ApiError('http', 'x', { status: 504 }), options)).toBe(
      'No se pudo confirmar',
    );
    // Un 502 o un 503 sí garantizan que la petición no llegó a la API
    expect(describeError(new ApiError('http', 'x', { status: 502 }), options)).toBe(MSG_NO_CONNECTION);
    expect(describeError(new ApiError('http', 'x', { status: 503 }), options)).toBe(MSG_NO_CONNECTION);
  });

  it('una respuesta 2xx ilegible se explica con el mensaje genérico', () => {
    const error = new ApiError('invalid-response', 'Respuesta inesperada del servidor', {
      status: 200,
    });

    expect(describeError(error, { fallback, showServerMessage: true })).toBe(fallback);
  });

  it('muestra el mensaje de la API en los 4xx solo si se pide', () => {
    const duplicate = apiError(409, 'El usuario ya existe');

    expect(describeError(duplicate, { fallback, showServerMessage: true })).toBe('El usuario ya existe');
    expect(describeError(duplicate, { fallback })).toBe(fallback);
  });

  it('nunca muestra el mensaje de un 5xx ni el de un error que no viene de la API', () => {
    const internal = apiError(500, 'NullPointerException en UserResponse');
    const proxy = new ApiError('http', 'Application not found', { status: 404 });

    expect(describeError(internal, { fallback, showServerMessage: true })).toBe(fallback);
    expect(describeError(proxy, { fallback, showServerMessage: true })).toBe(fallback);
  });

  it('usa el mensaje genérico para cualquier otro error', () => {
    expect(describeError(new Error('boom'), { fallback })).toBe(fallback);
    expect(describeError('texto', { fallback })).toBe(fallback);
  });
});
