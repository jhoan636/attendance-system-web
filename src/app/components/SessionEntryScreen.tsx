import { useState, type FormEvent } from 'react';
import { motion } from 'motion/react';
import { Clock, BookOpen, ArrowRight } from 'lucide-react';
import type { AttendanceRequest, User } from '@/types';
import { formatLongDate, formatTime } from '@/lib/format';
import { firstInvalidField } from '@/lib/forms';
import { FIELD_MAX_LENGTH } from '@/lib/registration';
import { roleLabel } from '@/lib/roles';
import {
  buildAttendanceRequest,
  DURATION_OTHER,
  DURATION_PRESETS,
  EMPTY_SESSION_FORM,
  hoursForDurationChoice,
  isOtherDuration,
  MAX_SERVICE_TYPE_CHIPS,
  selectedDurationChoice,
  validateSession,
  type SessionErrors,
  type SessionForm,
} from '@/lib/session';
import { useCatalog } from '@/app/hooks/useCatalog';
import { useScreenStart } from '@/app/hooks/useScreenStart';
import { BackButton } from '@/app/components/BackButton';
import { CatalogNotice } from '@/app/components/CatalogNotice';
import { ChoiceChips, type ChoiceOption } from '@/app/components/ChoiceChips';
import {
  FieldError,
  fieldClass,
  fieldErrorProps,
  focusInvalidField,
  primaryButtonClass,
  stickyActionClass,
} from '@/app/components/FormField';
import { StepIndicator } from '@/app/components/StepIndicator';

interface SessionEntryScreenProps {
  user: User;
  /** Envía la asistencia; quien lo implementa muestra la espera y los errores. */
  onSubmit: (request: AttendanceRequest) => void;
  /** Vuelve a la pantalla de documento sin registrar la asistencia. */
  onCancel: () => void;
}

const labels = {
  serviceType: 'Tipo de Servicio',
  accompanimentCourse: 'Asignatura de Acompañamiento',
  comments: 'Comentarios'
};

const DURATION_OPTIONS: readonly ChoiceOption[] = [
  ...DURATION_PRESETS.map((preset) => ({ value: preset.hours, label: preset.label })),
  { value: DURATION_OTHER, label: 'Otro' },
];

/** Campos que se validan, en el orden en que aparecen en pantalla. */
const VALIDATED_FIELDS = ['serviceTypeId', 'estimatedHours'] as const;

export function SessionEntryScreen({ user, onSubmit, onCancel }: SessionEntryScreenProps) {
  const [formData, setFormData] = useState<SessionForm>(EMPTY_SESSION_FORM);
  const [errors, setErrors] = useState<SessionErrors>({});
  // La persona eligió «Otro» en la duración: se muestra el campo de horas
  const [otherDuration, setOtherDuration] = useState(false);
  const titleRef = useScreenStart();

  // Normalmente ya están en caché: se piden al cargar la pantalla de documento.
  const serviceTypes = useCatalog('serviceTypes');
  const accompanimentCourses = useCatalog('accompanimentCourses');

  // Pocas opciones: fichas para tocar. Muchas (o aún sin cargar): lista desplegable.
  const serviceTypeAsChips =
    serviceTypes.items.length > 0 && serviceTypes.items.length <= MAX_SERVICE_TYPE_CHIPS;

  // Mismo formato que la pantalla de confirmación
  const now = new Date();

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const validationErrors = validateSession(formData);
    setErrors(validationErrors);

    const invalidField = firstInvalidField(validationErrors, VALIDATED_FIELDS);
    if (invalidField) {
      // Foco al primer campo con error (en un grupo de fichas, a la primera)
      const fieldId = invalidField === 'serviceTypeId' ? 'serviceType' : otherDuration ? 'hours' : 'duration';
      focusInvalidField(fieldId);
      return;
    }

    onSubmit(buildAttendanceRequest(user.nationalId, formData));
  };

  const handleInputChange = <K extends keyof SessionForm>(field: K, value: SessionForm[K]) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (field === 'serviceTypeId' || field === 'estimatedHours') {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  // Las fichas de duración solo rellenan `estimatedHours`, igual que si se escribiera
  const handleDurationChoice = (choice: string) => {
    setOtherDuration(isOtherDuration(choice));
    handleInputChange('estimatedHours', hoursForDurationChoice(choice, formData.estimatedHours));
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-slate-100 flex items-center justify-center px-4 py-4 md:px-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-2xl"
      >
        <StepIndicator current={2} />

        {/* Header */}
        <div className="text-center mb-5">
          <div className="mb-3">
            <BackButton onClick={onCancel}>Cambiar documento</BackButton>
          </div>
          <div className="inline-flex items-center justify-center w-16 h-16 bg-green-600 rounded-2xl mb-2 shadow-lg shadow-green-600/30">
            <Clock className="w-8 h-8 text-white" />
          </div>
          <h1 ref={titleRef} tabIndex={-1} className="text-2xl text-slate-900 mb-1 outline-none">
            Detalles de la Sesión
          </h1>
          <p className="text-slate-600">
            {user.fullName} • {roleLabel(user.role)}
          </p>
        </div>

        {/* Session Form */}
        <form onSubmit={handleSubmit} className="bg-white rounded-2xl shadow-xl p-6 md:p-8 border border-slate-200 space-y-5">
          {/* User Info Banner */}
          <div className="bg-gradient-to-r from-green-50 to-green-100 border border-green-200 rounded-xl px-4 py-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 bg-green-600 rounded-lg flex items-center justify-center flex-shrink-0">
                <BookOpen className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="text-green-900 font-medium">Perfil Cargado</p>
                <p className="text-green-800 text-sm">Datos personales ya guardados. Solo necesitas los detalles de la sesión.</p>
              </div>
            </div>
          </div>

          {/* Service Type */}
          <div>
            {serviceTypeAsChips ? (
              <ChoiceChips
                id="serviceType"
                label={<>{labels.serviceType} <span className="text-red-600">*</span></>}
                options={serviceTypes.items.map((s) => ({ value: String(s.id), label: s.name }))}
                value={formData.serviceTypeId}
                onChange={(value) => handleInputChange('serviceTypeId', value)}
                error={errors.serviceTypeId}
              />
            ) : (
              <>
                <label htmlFor="serviceType" className="block text-sm text-slate-700 mb-2">
                  {labels.serviceType} <span className="text-red-600">*</span>
                </label>
                <select
                  id="serviceType"
                  value={formData.serviceTypeId}
                  onChange={(e) => handleInputChange('serviceTypeId', e.target.value)}
                  {...fieldErrorProps('serviceType', errors.serviceTypeId)}
                  className={fieldClass(Boolean(errors.serviceTypeId))}
                >
                  <option value="">Selecciona un tipo de servicio</option>
                  {serviceTypes.items.map(s => (
                    <option key={s.id} value={String(s.id)}>{s.name}</option>
                  ))}
                </select>
              </>
            )}
            <FieldError fieldId="serviceType" message={errors.serviceTypeId} />
            <CatalogNotice catalogs={[serviceTypes, accompanimentCourses]} />
          </div>

          {/* Accompaniment Course */}
          <div>
            <label htmlFor="accompanimentCourse" className="block text-sm text-slate-700 mb-2">
              {labels.accompanimentCourse} <span className="text-slate-600">(Opcional)</span>
            </label>
            <select
              id="accompanimentCourse"
              value={formData.accompanimentCourseId}
              onChange={(e) => handleInputChange('accompanimentCourseId', e.target.value)}
              className={fieldClass(false)}
            >
              <option value="">Ninguna</option>
              {accompanimentCourses.items.map(c => (
                <option key={c.id} value={String(c.id)}>{c.name}</option>
              ))}
            </select>
          </div>

          {/* Estimated Hours */}
          <div>
            <ChoiceChips
              id="duration"
              label={<>Horas Estimadas <span className="text-red-600">*</span></>}
              options={DURATION_OPTIONS}
              value={selectedDurationChoice(formData.estimatedHours, otherDuration)}
              onChange={handleDurationChoice}
              // Con «Otro» el error pertenece al campo de horas, no a las fichas
              error={otherDuration ? undefined : errors.estimatedHours}
              gridClassName="grid grid-cols-3 sm:grid-cols-6 gap-2"
            />
            {otherDuration && (
              <div className="relative mt-3">
                <input
                  type="number"
                  inputMode="decimal"
                  id="hours"
                  aria-label="Horas estimadas"
                  value={formData.estimatedHours}
                  onChange={(e) => handleInputChange('estimatedHours', e.target.value)}
                  placeholder="ej., 2, 1.5, 3"
                  step="0.5"
                  autoFocus
                  {...fieldErrorProps('hours', errors.estimatedHours)}
                  className={`${fieldClass(Boolean(errors.estimatedHours))} pr-28`}
                />
                <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-slate-500" />
                  <span className="text-slate-600 text-sm">horas</span>
                </div>
              </div>
            )}
            <FieldError fieldId={otherDuration ? 'hours' : 'duration'} message={errors.estimatedHours} />
            <p className="text-slate-500 text-xs mt-1">Ingrese la duración estimada de esta sesión</p>
          </div>

          {/* Authorization + Comments */}
          <div>
            <label className="flex items-center gap-3 min-h-11 py-1 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.authorization}
                onChange={(e) => handleInputChange('authorization', e.target.checked)}
                className="w-6 h-6 flex-shrink-0 accent-green-700 cursor-pointer"
              />
              <span className="text-sm text-slate-700">Autorizo el envío de correos relacionados con esta sesión</span>
            </label>
            <label htmlFor="comments" className="block text-sm text-slate-700 mb-2 mt-3">
              {labels.comments} <span className="text-slate-600">(Opcional)</span>
            </label>
            <textarea
              id="comments"
              value={formData.comments}
              onChange={(e) => handleInputChange('comments', e.target.value)}
              placeholder="Notas o comentarios sobre la sesión"
              rows={3}
              maxLength={FIELD_MAX_LENGTH.comments}
              className={`${fieldClass(false)} resize-none`}
            />
          </div>

          {/* Current Date/Time Display */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3">
            <div className="flex items-center justify-between gap-4 text-sm">
              <div>
                <p className="text-slate-500">Fecha</p>
                <p className="text-slate-900 font-medium">
                  {formatLongDate(now)}
                </p>
              </div>
              <div className="text-right flex-shrink-0">
                <p className="text-slate-500">Hora</p>
                <p className="text-slate-900 font-medium whitespace-nowrap">
                  {formatTime(now)}
                </p>
              </div>
            </div>
          </div>

          {/* Submit Button: se queda pegado abajo mientras el formulario no quepa en pantalla */}
          <div className={stickyActionClass}>
            <button type="submit" className={primaryButtonClass}>
              Enviar Asistencia
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        </form>

        {/* Info Footer */}
        <p className="text-center text-slate-600 text-xs mt-4">
          La sesión será registrada con tus datos de perfil
        </p>
      </motion.div>
    </div>
  );
}
