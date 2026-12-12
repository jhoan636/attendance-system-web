import { describe, expect, it } from 'vitest';
import type { Role } from '@/types';
import {
  buildCreateUserRequest,
  describeServerFieldErrors,
  EMPTY_REGISTRATION_FORM,
  isValidNationalId,
  mapServerFieldErrors,
  MSG_FIX_FORM_ERRORS,
  normalizePhone,
  validateRegistration,
  type RegistrationForm,
} from '@/lib/registration';

const validForm: RegistrationForm = {
  firstName: 'Ana María',
  lastName: 'Gómez Ríos',
  email: 'ana@elpoli.edu.co',
  phone: '3001234567',
  campusId: '1',
  academicProgramId: '2',
  semester: '4',
  roleAccessCode: 'codigo-de-prueba',
};

function form(overrides: Partial<RegistrationForm>): RegistrationForm {
  return { ...validForm, ...overrides };
}

const ALL_ROLES: Role[] = ['PROFESOR', 'MONITOR', 'ESTUDIANTE', 'INVITADO'];
const PHONE_ERROR = 'Número de teléfono inválido (10-15 dígitos)';
const CODE_ERROR = 'El código de acceso es requerido';

describe('isValidNationalId', () => {
  it.each(['123456', '1037123456', '123456789012'])('acepta %s', (value) => {
    expect(isValidNationalId(value)).toBe(true);
  });

  it.each(['', '12345', '1234567890123', '12345a', '123 456', '123.456'])(
    'rechaza "%s"',
    (value) => {
      expect(isValidNationalId(value)).toBe(false);
    },
  );
});

describe('normalizePhone', () => {
  it('deja solo los dígitos', () => {
    expect(normalizePhone('+57 (300) 123-45-67')).toBe('573001234567');
    expect(normalizePhone('300 123 4567')).toBe('3001234567');
    expect(normalizePhone('3001234567')).toBe('3001234567');
  });
});

describe('validateRegistration', () => {
  it.each(ALL_ROLES)('acepta un formulario completo para %s', (role) => {
    expect(validateRegistration(validForm, role)).toEqual({});
  });

  it('exige los datos personales y la sede a todos los roles', () => {
    for (const role of ALL_ROLES) {
      expect(validateRegistration(EMPTY_REGISTRATION_FORM, role)).toMatchObject({
        firstName: 'El nombre es requerido',
        lastName: 'El apellido es requerido',
        email: 'El correo es requerido',
        phone: 'El teléfono es requerido',
        campusId: 'La sede es requerida',
      });
    }
  });

  it('no acepta campos con solo espacios', () => {
    const errors = validateRegistration(form({ firstName: '   ', lastName: ' ' }), 'ESTUDIANTE');

    expect(errors.firstName).toBe('El nombre es requerido');
    expect(errors.lastName).toBe('El apellido es requerido');
  });

  it.each(['ana', 'ana@', 'ana@elpoli', '@elpoli.edu.co', 'ana maria@elpoli.edu.co'])(
    'rechaza el correo "%s"',
    (email) => {
      const errors = validateRegistration(form({ email }), 'ESTUDIANTE');

      expect(errors.email).toBe('Formato de correo inválido');
    },
  );

  it('valida el teléfono por sus dígitos: de 10 a 15, con o sin separadores', () => {
    const phoneError = (phone: string) => validateRegistration(form({ phone }), 'ESTUDIANTE').phone;

    expect(phoneError('3001234567')).toBeUndefined();
    expect(phoneError('+57 300 123 4567')).toBeUndefined();
    expect(phoneError('(300) 123-45-67')).toBeUndefined();
    expect(phoneError('123456789012345')).toBeUndefined();
    expect(phoneError('300123456')).toBe(PHONE_ERROR);
    expect(phoneError('1234567890123456')).toBe(PHONE_ERROR);
    expect(phoneError('teléfono')).toBe(PHONE_ERROR);
  });

  it('exige programa a profesor, monitor y estudiante, pero no al invitado', () => {
    const withoutProgram = form({ academicProgramId: '' });
    const programError = (role: Role) => validateRegistration(withoutProgram, role).academicProgramId;

    expect(programError('PROFESOR')).toBe('La carrera/programa es requerida');
    expect(programError('MONITOR')).toBe('La carrera/programa es requerida');
    expect(programError('ESTUDIANTE')).toBe('La carrera/programa es requerida');
    expect(programError('INVITADO')).toBeUndefined();
  });

  it('exige semestre solo a estudiante y monitor', () => {
    const withoutSemester = form({ semester: '' });
    const semesterError = (role: Role) => validateRegistration(withoutSemester, role).semester;

    expect(semesterError('ESTUDIANTE')).toBe('El semestre es requerido');
    expect(semesterError('MONITOR')).toBe('El semestre es requerido');
    expect(semesterError('PROFESOR')).toBeUndefined();
    expect(semesterError('INVITADO')).toBeUndefined();
  });

  it('el semestre debe ser un entero entre 1 y 10', () => {
    const semesterError = (semester: string) =>
      validateRegistration(form({ semester }), 'ESTUDIANTE').semester;

    expect(semesterError('1')).toBeUndefined();
    expect(semesterError('10')).toBeUndefined();
    expect(semesterError('0')).toBe('El semestre debe estar entre 1 y 10');
    expect(semesterError('11')).toBe('El semestre debe estar entre 1 y 10');
    expect(semesterError('2.5')).toBe('El semestre debe ser un número entero');
    expect(semesterError('tres')).toBe('El semestre debe ser un número entero');
  });

  it('exige código de acceso a profesor y monitor, no a estudiante ni invitado', () => {
    const withoutCode = form({ roleAccessCode: '' });
    const codeError = (role: Role) => validateRegistration(withoutCode, role).roleAccessCode;

    expect(codeError('PROFESOR')).toBe(CODE_ERROR);
    expect(codeError('MONITOR')).toBe(CODE_ERROR);
    expect(codeError('ESTUDIANTE')).toBeUndefined();
    expect(codeError('INVITADO')).toBeUndefined();
  });
});

describe('buildCreateUserRequest', () => {
  it('estudiante: envía semestre y no envía código (la API asigna ESTUDIANTE)', () => {
    const request = buildCreateUserRequest('1037123456', 'ESTUDIANTE', form({ roleAccessCode: '' }));

    expect(request).toEqual({
      nationalId: '1037123456',
      firstName: 'Ana María',
      lastName: 'Gómez Ríos',
      email: 'ana@elpoli.edu.co',
      phone: '3001234567',
      campusId: 1,
      academicProgramId: 2,
      semester: 4,
    });
  });

  it('nunca envía el rol: lo resuelve la API', () => {
    for (const role of ALL_ROLES) {
      expect(buildCreateUserRequest('1037123456', role, validForm)).not.toHaveProperty('role');
    }
  });

  it('envía el teléfono normalizado, igual que se validó', () => {
    const typed = form({ phone: '+57 (300) 123-45-67' });

    expect(buildCreateUserRequest('1037123456', 'ESTUDIANTE', typed).phone).toBe('573001234567');
  });

  it('recorta los espacios de los textos', () => {
    const typed = form({
      firstName: '  Ana ',
      lastName: ' Gómez  ',
      email: ' ana@elpoli.edu.co ',
      roleAccessCode: ' codigo ',
    });

    expect(buildCreateUserRequest('1037123456', 'MONITOR', typed)).toMatchObject({
      firstName: 'Ana',
      lastName: 'Gómez',
      email: 'ana@elpoli.edu.co',
      roleAccessCode: 'codigo',
    });
  });

  it('profesor y monitor: envían el código de acceso que escribieron', () => {
    expect(buildCreateUserRequest('1', 'PROFESOR', validForm).roleAccessCode).toBe('codigo-de-prueba');
    expect(buildCreateUserRequest('1', 'MONITOR', validForm).roleAccessCode).toBe('codigo-de-prueba');
  });

  it('profesor: no envía semestre', () => {
    expect(buildCreateUserRequest('1', 'PROFESOR', validForm)).not.toHaveProperty('semester');
  });

  it('invitado: envía el código de invitado y tolera no tener programa', () => {
    const typed = form({ academicProgramId: '', semester: '', roleAccessCode: '' });

    const request = buildCreateUserRequest('1037123456', 'INVITADO', typed);

    expect(request.roleAccessCode).toBe('INV-2026');
    expect(request).not.toHaveProperty('academicProgramId');
    expect(request).not.toHaveProperty('semester');
    expect(request.campusId).toBe(1);
  });
});

describe('mapServerFieldErrors', () => {
  it('lleva los errores de la API a los campos del formulario', () => {
    const fieldErrors = { email: 'Correo inválido', campusId: 'Sede obligatoria' };

    expect(mapServerFieldErrors(fieldErrors, 'ESTUDIANTE')).toEqual(fieldErrors);
  });

  it('descarta los campos que el formulario no muestra', () => {
    const fieldErrors = { nationalId: 'Documento inválido', phone: 'Teléfono inválido' };

    expect(mapServerFieldErrors(fieldErrors, 'ESTUDIANTE')).toEqual({
      phone: 'Teléfono inválido',
    });
  });

  it('descarta los campos que no se muestran para ese rol', () => {
    const fieldErrors = { semester: 'Semestre inválido', roleAccessCode: 'Código inválido' };

    expect(mapServerFieldErrors(fieldErrors, 'MONITOR')).toEqual(fieldErrors);
    expect(mapServerFieldErrors(fieldErrors, 'PROFESOR')).toEqual({
      roleAccessCode: 'Código inválido',
    });
    expect(mapServerFieldErrors(fieldErrors, 'ESTUDIANTE')).toEqual({
      semester: 'Semestre inválido',
    });
    expect(mapServerFieldErrors(fieldErrors, 'INVITADO')).toEqual({});
  });
});

describe('describeServerFieldErrors', () => {
  it('pide corregir el formulario cuando todos los errores están marcados en un campo', () => {
    const fieldErrors = { email: 'Correo inválido' };

    expect(describeServerFieldErrors(fieldErrors, fieldErrors)).toBe(MSG_FIX_FORM_ERRORS);
  });

  it('muestra el mensaje de un campo que el formulario no tiene', () => {
    const fieldErrors = { nationalId: 'El documento debe tener entre 6 y 12 dígitos' };

    expect(describeServerFieldErrors(fieldErrors, {})).toBe(
      'Cédula: El documento debe tener entre 6 y 12 dígitos',
    );
  });

  it('combina el aviso general con los mensajes de los campos no visibles', () => {
    const fieldErrors = {
      phone: 'Teléfono inválido',
      nationalId: 'Documento inválido',
      otroCampo: 'Valor no permitido',
    };
    const visible = mapServerFieldErrors(fieldErrors, 'INVITADO');

    expect(visible).toEqual({ phone: 'Teléfono inválido' });
    expect(describeServerFieldErrors(fieldErrors, visible)).toBe(
      `${MSG_FIX_FORM_ERRORS}. Cédula: Documento inválido. Valor no permitido`,
    );
  });
});
