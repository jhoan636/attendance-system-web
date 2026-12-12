import { describe, expect, it } from 'vitest';
import { firstInvalidField } from '@/lib/forms';
import {
  buildAttendanceRequest,
  DURATION_OTHER,
  DURATION_PRESETS,
  EMPTY_SESSION_FORM,
  hoursForDurationChoice,
  isOtherDuration,
  selectedDurationChoice,
  validateSession,
  type SessionForm,
} from '@/lib/session';

const validForm: SessionForm = {
  serviceTypeId: '3',
  accompanimentCourseId: '4',
  estimatedHours: '1.5',
  authorization: true,
  comments: '  Taller de derivadas  ',
};

const HOURS_ERROR = 'Ingrese un número mayor que 0 y máximo 24';

describe('validateSession', () => {
  it('acepta un formulario completo', () => {
    expect(validateSession(validForm)).toEqual({});
  });

  it('exige tipo de servicio y horas', () => {
    expect(validateSession({ ...validForm, serviceTypeId: '', estimatedHours: '' })).toEqual({
      serviceTypeId: 'El tipo de servicio es requerido',
      estimatedHours: 'Las horas estimadas son requeridas',
    });
  });

  it('las horas deben ser mayores que 0 y como mucho 24', () => {
    const hoursError = (estimatedHours: string) =>
      validateSession({ ...validForm, estimatedHours }).estimatedHours;

    expect(hoursError('0.5')).toBeUndefined();
    expect(hoursError('24')).toBeUndefined();
    expect(hoursError('0')).toBe(HOURS_ERROR);
    expect(hoursError('-2')).toBe(HOURS_ERROR);
    expect(hoursError('24.5')).toBe(HOURS_ERROR);
    expect(hoursError('abc')).toBe(HOURS_ERROR);
  });

  it('la asignatura y los comentarios son opcionales', () => {
    expect(validateSession({ ...validForm, accompanimentCourseId: '', comments: '' })).toEqual({});
  });
});

describe('buildAttendanceRequest', () => {
  it('convierte los identificadores y las horas a número y recorta los comentarios', () => {
    expect(buildAttendanceRequest('1037123456', validForm)).toEqual({
      nationalId: '1037123456',
      serviceTypeId: 3,
      accompanimentCourseId: 4,
      estimatedHours: 1.5,
      authorization: true,
      comments: 'Taller de derivadas',
    });
  });

  it('omite la asignatura y los comentarios vacíos', () => {
    const request = buildAttendanceRequest('1037123456', {
      ...validForm,
      accompanimentCourseId: '',
      comments: '   ',
    });

    expect(request).not.toHaveProperty('accompanimentCourseId');
    expect(request).not.toHaveProperty('comments');
  });

  it('envía la autorización tal como se marcó, sin forzarla', () => {
    const declined = buildAttendanceRequest('1', { ...validForm, authorization: false });
    const accepted = buildAttendanceRequest('1', { ...validForm, authorization: true });

    expect(declined.authorization).toBe(false);
    expect(accepted.authorization).toBe(true);
  });
});

describe('fichas de duración', () => {
  it('ofrece 30 min, 1 h, 1 h 30, 2 h y 3 h', () => {
    expect(DURATION_PRESETS.map((preset) => preset.label)).toEqual([
      '30 min',
      '1 h',
      '1 h 30',
      '2 h',
      '3 h',
    ]);
  });

  it.each([
    ['30 min', '0.5', 0.5],
    ['1 h', '1', 1],
    ['1 h 30', '1.5', 1.5],
    ['2 h', '2', 2],
    ['3 h', '3', 3],
  ])('la ficha «%s» deja estimatedHours en "%s" y la API recibe %d', (label, hours, sent) => {
    const preset = DURATION_PRESETS.find((candidate) => candidate.label === label);
    expect(preset?.hours).toBe(hours);

    // Tocar la ficha equivale a escribir ese valor en el campo de horas
    const estimatedHours = hoursForDurationChoice(hours, '');
    const form: SessionForm = { ...validForm, estimatedHours };

    expect(estimatedHours).toBe(hours);
    expect(validateSession(form)).toEqual({});
    expect(buildAttendanceRequest('1037123456', form).estimatedHours).toBe(sent);
    expect(selectedDurationChoice(estimatedHours, false)).toBe(hours);
  });

  it('una ficha reemplaza a la anterior y a lo escrito a mano', () => {
    expect(hoursForDurationChoice('2', '0.5')).toBe('2');
    expect(hoursForDurationChoice('1', '7')).toBe('1');
  });

  it('«Otro» deja el campo vacío para escribir y no pasa la validación hasta que se escriba', () => {
    const estimatedHours = hoursForDurationChoice(DURATION_OTHER, '2');

    expect(isOtherDuration(DURATION_OTHER)).toBe(true);
    expect(isOtherDuration('2')).toBe(false);
    expect(estimatedHours).toBe('');
    expect(validateSession({ ...validForm, estimatedHours }).estimatedHours).toBe(
      'Las horas estimadas son requeridas',
    );
    expect(selectedDurationChoice(estimatedHours, true)).toBe(DURATION_OTHER);
  });

  it('«Otro» conserva lo que la persona ya había escrito a mano', () => {
    expect(hoursForDurationChoice(DURATION_OTHER, '4.5')).toBe('4.5');
  });

  it('con «Otro» elegido sigue marcado «Otro» aunque se escriba el valor de una ficha', () => {
    expect(selectedDurationChoice('2', true)).toBe(DURATION_OTHER);
    expect(selectedDurationChoice('4.5', true)).toBe(DURATION_OTHER);
  });

  it('al empezar no hay ninguna ficha marcada', () => {
    expect(selectedDurationChoice(EMPTY_SESSION_FORM.estimatedHours, false)).toBe('');
  });

  it('las horas escritas en «Otro» se envían tal cual, como antes', () => {
    const form: SessionForm = { ...validForm, estimatedHours: '4.5' };

    expect(validateSession(form)).toEqual({});
    expect(buildAttendanceRequest('1037123456', form).estimatedHours).toBe(4.5);
  });
});

describe('firstInvalidField', () => {
  const order = ['serviceTypeId', 'estimatedHours'] as const;

  it('devuelve el primer campo con error según el orden en pantalla', () => {
    const errors = validateSession({ ...validForm, serviceTypeId: '', estimatedHours: '' });

    expect(firstInvalidField(errors, order)).toBe('serviceTypeId');
    expect(firstInvalidField({ estimatedHours: 'x' }, order)).toBe('estimatedHours');
  });

  it('ignora los errores vacíos y devuelve null si no hay ninguno', () => {
    expect(firstInvalidField({ serviceTypeId: '', estimatedHours: 'x' }, order)).toBe('estimatedHours');
    expect(firstInvalidField({}, order)).toBeNull();
  });
});
