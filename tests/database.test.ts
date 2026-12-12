import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAttendance, createUser, findUser, mapAttendance, mapUser } from '@/lib/database';
import { ApiError } from '@/lib/http';
import { apiErrorBody, jsonResponse, mockFetch } from './helpers';

/** `UserResponse` tal como lo devuelve la API. */
const userResponse = {
  nationalId: '1037123456',
  fullName: 'Ana María Gómez Ríos',
  email: 'ana@elpoli.edu.co',
  phone: '3001234567',
  campus: 'Poblado',
  academicProgram: 'Ingeniería Informática',
  semester: 4,
  role: 'ESTUDIANTE',
  active: true,
  createdAt: '2026-02-03T09:15:00.123456',
};

/** `AttendanceResponse` de la API que está hoy en producción (incluye la entidad `user`). */
const productionAttendanceResponse = {
  sessionCode: 'A1B2C3D4E5F6',
  user: {
    id: 7,
    nationalId: '1037123456',
    firstName: 'Ana María',
    lastName: 'Gómez Ríos',
    email: 'ana@elpoli.edu.co',
    role: 'ESTUDIANTE',
  },
  serviceType: 'Asesoría',
  accompanimentCourse: 'Cálculo Diferencial',
  estimatedHours: 1.5,
  comments: 'Taller de derivadas',
  createdAt: '2026-12-11T20:05:09.123456Z',
};

describe('mapUser', () => {
  it('mapea UserResponse al modelo User con el rol en mayúsculas', () => {
    expect(mapUser(userResponse)).toEqual({
      nationalId: '1037123456',
      fullName: 'Ana María Gómez Ríos',
      email: 'ana@elpoli.edu.co',
      phone: '3001234567',
      campus: 'Poblado',
      academicProgram: 'Ingeniería Informática',
      semester: 4,
      role: 'ESTUDIANTE',
      createdAt: '2026-02-03T09:15:00.123456',
    });
  });

  it.each(['PROFESOR', 'MONITOR', 'ESTUDIANTE', 'INVITADO'])('reconoce el rol %s', (role) => {
    expect(mapUser({ ...userResponse, role }).role).toBe(role);
  });

  it('tolera campus, programa y semestre nulos (invitado sin programa)', () => {
    const user = mapUser({
      ...userResponse,
      role: 'INVITADO',
      campus: null,
      academicProgram: null,
      semester: null,
    });

    expect(user.campus).toBeNull();
    expect(user.academicProgram).toBeNull();
    expect(user.semester).toBeNull();
    expect(user.role).toBe('INVITADO');
  });

  it('tolera campos ausentes y usa el documento consultado si la respuesta no lo trae', () => {
    expect(mapUser({ fullName: 'Luis Pérez' }, '987654')).toEqual({
      nationalId: '987654',
      fullName: 'Luis Pérez',
      email: '',
      phone: '',
      campus: null,
      academicProgram: null,
      semester: null,
      role: 'INVITADO',
      createdAt: null,
    });
  });

  it('rechaza una respuesta que no es un objeto', () => {
    expect(() => mapUser(null)).toThrow(ApiError);
    expect(() => mapUser([userResponse])).toThrow(ApiError);
    expect(() => mapUser('texto')).toThrow(ApiError);
  });
});

describe('mapAttendance', () => {
  it('toma sessionCode y createdAt de la respuesta e ignora la entidad user', () => {
    const attendance = mapAttendance(productionAttendanceResponse);

    expect(attendance).toEqual({
      sessionCode: 'A1B2C3D4E5F6',
      serviceType: 'Asesoría',
      accompanimentCourse: 'Cálculo Diferencial',
      estimatedHours: 1.5,
      comments: 'Taller de derivadas',
      createdAt: '2026-12-11T20:05:09.123456Z',
    });
    expect(attendance).not.toHaveProperty('user');
    expect(attendance).not.toHaveProperty('id');
  });

  it('conserva el código completo de 12 caracteres', () => {
    expect(mapAttendance(productionAttendanceResponse).sessionCode).toHaveLength(12);
  });

  it('acepta la respuesta nueva, con user resumido o sin user', () => {
    const { user: _user, ...withoutUser } = productionAttendanceResponse;
    const summarized = {
      ...withoutUser,
      user: { nationalId: '1037123456', fullName: 'Ana María Gómez Ríos', role: 'ESTUDIANTE' },
    };

    expect(mapAttendance(withoutUser).sessionCode).toBe('A1B2C3D4E5F6');
    expect(mapAttendance(summarized).sessionCode).toBe('A1B2C3D4E5F6');
  });

  it('no inventa el código si la respuesta no trae sessionCode', () => {
    const { sessionCode: _sessionCode, ...withoutCode } = productionAttendanceResponse;
    const withId = { ...withoutCode, id: 'c0ffee00-0000-4000-8000-000000000000' };

    expect(mapAttendance(withoutCode).sessionCode).toBeNull();
    expect(mapAttendance({ ...withoutCode, sessionCode: '' }).sessionCode).toBeNull();
    expect(mapAttendance(withId).sessionCode).toBeNull();
  });

  it('tolera curso y comentarios nulos', () => {
    const attendance = mapAttendance({
      ...productionAttendanceResponse,
      accompanimentCourse: null,
      comments: null,
    });

    expect(attendance.accompanimentCourse).toBeNull();
    expect(attendance.comments).toBeNull();
  });

  it('acepta createdAt numérico (segundos o milisegundos)', () => {
    const iso = '2026-12-11T20:05:09.000Z';
    const millis = Date.parse(iso);
    const inMillis = { ...productionAttendanceResponse, createdAt: millis };
    const inSeconds = { ...productionAttendanceResponse, createdAt: millis / 1000 };

    expect(mapAttendance(inMillis).createdAt).toBe(iso);
    expect(mapAttendance(inSeconds).createdAt).toBe(iso);
  });
});

describe('llamadas a la API', () => {
  let fetchMock: ReturnType<typeof mockFetch>;

  beforeEach(() => {
    fetchMock = mockFetch();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('findUser devuelve el usuario existente', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(userResponse));

    const user = await findUser('1037123456');

    expect(fetchMock.mock.calls[0]![0]).toBe('/api/users/find/1037123456');
    expect(user?.fullName).toBe('Ana María Gómez Ríos');
    expect(user?.role).toBe('ESTUDIANTE');
  });

  it('findUser devuelve null cuando la API responde 404 (usuario nuevo)', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(apiErrorBody(404, 'Usuario no encontrado'), 404));

    await expect(findUser('123456')).resolves.toBeNull();
  });

  it('findUser no confunde un 404 de un proxy con un usuario nuevo', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ status: 'error', code: 404, message: 'Application not found' }, 404),
    );

    await expect(findUser('123456')).rejects.toMatchObject({ status: 404, fromApi: false });
  });

  it('findUser propaga un 500', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(apiErrorBody(500, 'Error inesperado'), 500));

    await expect(findUser('123456')).rejects.toMatchObject({ status: 500 });
  });

  it('createUser envía el cuerpo y devuelve el usuario que resuelve la API', async () => {
    // Se registró eligiendo "Monitor", pero el código de acceso era de profesor
    fetchMock.mockResolvedValueOnce(jsonResponse({ ...userResponse, role: 'PROFESOR' }, 201));
    const request = {
      nationalId: '1037123456',
      firstName: 'Ana María',
      lastName: 'Gómez Ríos',
      email: 'ana@elpoli.edu.co',
      phone: '3001234567',
      campusId: 1,
      academicProgramId: 2,
      roleAccessCode: 'codigo-de-prueba',
    };

    const user = await createUser(request);

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('/api/users');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual(request);
    expect(user.role).toBe('PROFESOR');
    expect(user.fullName).toBe('Ana María Gómez Ríos');
  });

  it('createUser propaga el 409 de usuario duplicado con el mensaje de la API', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(apiErrorBody(409, 'El usuario ya existe'), 409));
    const request = {
      nationalId: '123456',
      firstName: 'Ana',
      lastName: 'Gómez',
      email: 'ana@elpoli.edu.co',
      phone: '3001234567',
    };

    await expect(createUser(request)).rejects.toMatchObject({
      status: 409,
      message: 'El usuario ya existe',
      fromApi: true,
    });
  });

  it('createAttendance envía la asistencia y devuelve el código de la API', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(productionAttendanceResponse, 201));
    const request = {
      nationalId: '1037123456',
      serviceTypeId: 3,
      estimatedHours: 1.5,
      authorization: false,
    };

    const attendance = await createAttendance(request);

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('/api/attendance');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual(request);
    expect(attendance.sessionCode).toBe('A1B2C3D4E5F6');
    expect(attendance.createdAt).toBe('2026-12-11T20:05:09.123456Z');
  });

  describe('respuesta 2xx con cuerpo vacío o que no es JSON (el servidor sí guardó)', () => {
    const attendanceRequest = {
      nationalId: '1037123456',
      serviceTypeId: 3,
      estimatedHours: 1.5,
      authorization: false,
    };
    const userRequest = {
      nationalId: '1037123456',
      firstName: 'Ana María',
      lastName: 'Gómez Ríos',
      email: 'ana@elpoli.edu.co',
      phone: '3001234567',
    };
    const unreadableBodies: [string, () => Response][] = [
      ['vacío', () => new Response('', { status: 201 })],
      ['HTML', () => new Response('<!doctype html><html></html>', { status: 201 })],
      ['JSON que no es un objeto', () => jsonResponse('ok', 201)],
    ];

    it.each(unreadableBodies)(
      'createAttendance con cuerpo %s no falla: devuelve la asistencia sin código ni fecha',
      async (_name, response) => {
        fetchMock.mockResolvedValueOnce(response());

        await expect(createAttendance(attendanceRequest)).resolves.toEqual({
          sessionCode: null,
          serviceType: null,
          accompanimentCourse: null,
          estimatedHours: null,
          comments: null,
          createdAt: null,
        });
        // No se repite el envío: duplicaría la asistencia
        expect(fetchMock).toHaveBeenCalledTimes(1);
      },
    );

    it.each(unreadableBodies)(
      'createUser con cuerpo %s consulta el usuario por su documento y sigue',
      async (_name, response) => {
        fetchMock
          .mockResolvedValueOnce(response())
          .mockResolvedValueOnce(jsonResponse({ ...userResponse, role: 'MONITOR' }));

        const user = await createUser(userRequest);

        expect(fetchMock).toHaveBeenCalledTimes(2);
        expect(fetchMock.mock.calls[0]![1]?.method).toBe('POST');
        expect(fetchMock.mock.calls[1]![0]).toBe('/api/users/find/1037123456');
        expect(fetchMock.mock.calls[1]![1]?.method).toBe('GET');
        expect(user.nationalId).toBe('1037123456');
        expect(user.role).toBe('MONITOR');
      },
    );

    it('createUser falla si después la API dice que el usuario no existe', async () => {
      fetchMock
        .mockResolvedValueOnce(new Response('', { status: 201 }))
        .mockResolvedValueOnce(jsonResponse(apiErrorBody(404, 'Usuario no encontrado'), 404));

      await expect(createUser(userRequest)).rejects.toMatchObject({ kind: 'invalid-response' });
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it('createUser propaga el error si la consulta posterior falla', async () => {
      fetchMock
        .mockResolvedValueOnce(new Response('', { status: 201 }))
        .mockResolvedValueOnce(jsonResponse(apiErrorBody(500, 'Error inesperado'), 500));

      await expect(createUser(userRequest)).rejects.toMatchObject({ status: 500 });
    });

    it('un error del servidor sigue siendo un error, con o sin cuerpo', async () => {
      fetchMock.mockResolvedValueOnce(new Response('', { status: 500 }));
      await expect(createAttendance(attendanceRequest)).rejects.toMatchObject({ status: 500 });

      fetchMock.mockResolvedValueOnce(new Response('<html></html>', { status: 400 }));
      await expect(createUser(userRequest)).rejects.toMatchObject({ status: 400 });
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
  });
});
