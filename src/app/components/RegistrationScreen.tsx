import { useState, type FormEvent } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, AlertTriangle } from 'lucide-react';
import type { CreateUserRequest, Role } from '@/types';
import { firstInvalidField } from '@/lib/forms';
import { ApiError, type RequestOptions } from '@/lib/http';
import { MSG_CONNECTING } from '@/lib/messages';
import {
  buildCreateUserRequest,
  EMPTY_REGISTRATION_FORM,
  FIELD_MAX_LENGTH,
  describeServerFieldErrors,
  mapServerFieldErrors,
  requiresAcademicProgram,
  requiresAccessCode,
  requiresSemester,
  validateRegistration,
  type RegistrationErrors,
  type RegistrationField,
  type RegistrationForm,
} from '@/lib/registration';
import { roleLabel } from '@/lib/roles';
import { useCatalog } from '@/app/hooks/useCatalog';
import { useScreenStart } from '@/app/hooks/useScreenStart';
import { BackButton } from '@/app/components/BackButton';
import { CatalogNotice } from '@/app/components/CatalogNotice';
import {
  FieldError,
  FieldLabel,
  fieldClass,
  fieldErrorProps,
  focusInvalidField,
  primaryButtonClass,
} from '@/app/components/FormField';
import { StepIndicator } from '@/app/components/StepIndicator';
import { RoleSelectionStep } from '@/app/components/RoleSelectionStep';

interface RegistrationScreenProps {
  cedula: string;
  /**
   * Registra al usuario. Si la API rechaza campos concretos, lanza un
   * `ApiError` con `fieldErrors` para marcarlos en el formulario; el resto de
   * errores los muestra quien implementa esta función.
   */
  onRegister: (request: CreateUserRequest, options: RequestOptions) => Promise<void>;
  /** Vuelve a la pantalla de documento (la cédula escrita no era la correcta). */
  onCancel: () => void;
}

/** Identificador en pantalla de cada campo, en el orden en que aparecen. */
const FIELD_IDS: Record<RegistrationField, string> = {
  firstName: 'firstName',
  lastName: 'lastName',
  email: 'email',
  phone: 'phone',
  campusId: 'campus',
  academicProgramId: 'program',
  semester: 'semester',
  roleAccessCode: 'roleAccessCode',
};
const FIELD_ORDER = Object.keys(FIELD_IDS) as RegistrationField[];

/** Lleva el foco al primer campo con error para corregirlo sin buscarlo. */
function focusFirstInvalid(errors: RegistrationErrors) {
  const field = firstInvalidField(errors, FIELD_ORDER);
  if (field) focusInvalidField(FIELD_IDS[field]);
}

export function RegistrationScreen({ cedula, onRegister, onCancel }: RegistrationScreenProps) {
  // Sin rol elegido se muestra el paso de elegirlo; con rol, el de los datos
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  const [formData, setFormData] = useState<RegistrationForm>(EMPTY_REGISTRATION_FORM);
  const [errors, setErrors] = useState<RegistrationErrors>({});
  const [serverError, setServerError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isWaiting, setIsWaiting] = useState(false);
  // Al pasar de elegir rol a los datos: arriba y con foco en el título
  const titleRef = useScreenStart(selectedRole);

  // Normalmente ya están en caché: se piden al cargar la pantalla de documento.
  const campuses = useCatalog('campuses');
  const programs = useCatalog('academicPrograms');

  const resetForm = () => {
    setFormData(EMPTY_REGISTRATION_FORM);
    setErrors({});
  };

  const handleRoleSelect = (role: Role) => {
    // Reset the whole form when switching role to avoid stale values
    resetForm();
    setSelectedRole(role);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedRole || isSubmitting) return;

    const validationErrors = validateRegistration(formData, selectedRole);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      focusFirstInvalid(validationErrors);
      return;
    }

    setServerError('');
    setIsSubmitting(true);
    setIsWaiting(false);

    try {
      await onRegister(buildCreateUserRequest(cedula, selectedRole, formData), {
        onWaiting: () => setIsWaiting(true),
      });
    } catch (error) {
      if (error instanceof ApiError && error.fieldErrors) {
        const visibleErrors = mapServerFieldErrors(error.fieldErrors, selectedRole);
        setErrors(visibleErrors);
        setServerError(describeServerFieldErrors(error.fieldErrors, visibleErrors));
        focusFirstInvalid(visibleErrors);
      } else {
        setServerError('Error al registrar usuario. Contactar al administrador.');
      }
    } finally {
      setIsSubmitting(false);
      setIsWaiting(false);
    }
  };

  const handleInputChange = (field: RegistrationField, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: '' }));
    }
  };

  if (!selectedRole) {
    return <RoleSelectionStep cedula={cedula} onSelect={handleRoleSelect} onCancel={onCancel} />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-slate-100 flex items-center justify-center px-4 py-4 md:px-6">
      <motion.div
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        className="w-full max-w-2xl"
      >
        <StepIndicator current={1} />

        {/* Header */}
        <div className="text-center mb-5">
          <div className="flex flex-wrap items-center justify-center gap-2 mb-3">
            <BackButton onClick={onCancel}>Cambiar documento</BackButton>
            <BackButton
              onClick={() => {
                setSelectedRole(null);
                resetForm();
              }}
            >
              Cambiar Rol
            </BackButton>
          </div>
          <h1 ref={titleRef} tabIndex={-1} className="text-2xl text-slate-900 mb-1 outline-none">
            Completa Tu Perfil
          </h1>
          <p className="text-slate-600">
            Rol:{' '}
            <span className="font-medium text-green-700">
              {roleLabel(selectedRole)}
            </span>{' '}
            • ID: {cedula}
          </p>
        </div>

        {/* Registration Form */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="bg-white rounded-2xl shadow-xl p-6 md:p-8 border border-slate-200 space-y-6"
        >
          {/* Server Error Alert */}
          {serverError && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              role="alert"
              className="bg-red-50 border-l-4 border-red-500 p-4 rounded-lg flex gap-3"
            >
              <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-red-800 font-bold text-sm mb-1">Error</p>
                <p className="text-red-700 text-sm">{serverError}</p>
              </div>
            </motion.div>
          )}

          {/* Personal Information */}
          <div>
            <h3 className="text-sm text-slate-500 uppercase tracking-wide mb-4">
              Información Personal
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <FieldLabel htmlFor="firstName" required>
                  Nombres
                </FieldLabel>
                <input
                  type="text"
                  id="firstName"
                  value={formData.firstName}
                  onChange={(e) => handleInputChange('firstName', e.target.value)}
                  maxLength={FIELD_MAX_LENGTH.firstName}
                  autoComplete="off"
                  {...fieldErrorProps('firstName', errors.firstName)}
                  className={fieldClass(Boolean(errors.firstName))}
                />
                <FieldError fieldId="firstName" message={errors.firstName} />
              </div>

              <div>
                <FieldLabel htmlFor="lastName" required>
                  Apellidos
                </FieldLabel>
                <input
                  type="text"
                  id="lastName"
                  value={formData.lastName}
                  onChange={(e) => handleInputChange('lastName', e.target.value)}
                  maxLength={FIELD_MAX_LENGTH.lastName}
                  autoComplete="off"
                  {...fieldErrorProps('lastName', errors.lastName)}
                  className={fieldClass(Boolean(errors.lastName))}
                />
                <FieldError fieldId="lastName" message={errors.lastName} />
              </div>
            </div>
          </div>

          {/* Contact Information */}
          <div>
            <h3 className="text-sm text-slate-500 uppercase tracking-wide mb-4">
              Información de Contacto
            </h3>
            <div className="space-y-4">
              <div>
                <FieldLabel htmlFor="email" required>
                  Correo Institucional
                </FieldLabel>
                <input
                  type="email"
                  id="email"
                  value={formData.email}
                  placeholder="ej., usuario@elpoli.edu.co"
                  onChange={(e) => handleInputChange('email', e.target.value)}
                  maxLength={FIELD_MAX_LENGTH.email}
                  autoComplete="off"
                  {...fieldErrorProps('email', errors.email)}
                  className={fieldClass(Boolean(errors.email))}
                />
                <FieldError fieldId="email" message={errors.email} />
              </div>

              <div>
                <FieldLabel htmlFor="phone" required>
                  Teléfono
                </FieldLabel>
                <input
                  type="tel"
                  inputMode="numeric"
                  id="phone"
                  value={formData.phone}
                  onChange={(e) => handleInputChange('phone', e.target.value)}
                  maxLength={FIELD_MAX_LENGTH.phone}
                  autoComplete="off"
                  {...fieldErrorProps('phone', errors.phone)}
                  className={fieldClass(Boolean(errors.phone))}
                />
                <FieldError fieldId="phone" message={errors.phone} />
              </div>
            </div>
          </div>

          {/* Role-Specific Information */}
          <div>
            <h3 className="text-sm text-slate-500 uppercase tracking-wide mb-4">
              Información Académica
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <FieldLabel htmlFor="campus" required>
                  Sede
                </FieldLabel>
                <select
                  id="campus"
                  value={formData.campusId}
                  onChange={(e) => handleInputChange('campusId', e.target.value)}
                  {...fieldErrorProps('campus', errors.campusId)}
                  className={fieldClass(Boolean(errors.campusId))}
                >
                  <option value="">Selecciona una sede</option>
                  {campuses.items.map((campus) => (
                    <option key={campus.id} value={String(campus.id)}>{campus.name}</option>
                  ))}
                </select>
                <FieldError fieldId="campus" message={errors.campusId} />
              </div>

              <div>
                <FieldLabel htmlFor="program" required={requiresAcademicProgram(selectedRole)}>
                  Carrera/Programa
                </FieldLabel>
                <select
                  id="program"
                  value={formData.academicProgramId}
                  onChange={(e) => handleInputChange('academicProgramId', e.target.value)}
                  {...fieldErrorProps('program', errors.academicProgramId)}
                  className={fieldClass(Boolean(errors.academicProgramId))}
                >
                  <option value="">Selecciona un programa</option>
                  {programs.items.map((program) => (
                    <option key={program.id} value={String(program.id)}>{program.name}</option>
                  ))}
                </select>
                <FieldError fieldId="program" message={errors.academicProgramId} />
              </div>
            </div>

            <CatalogNotice catalogs={[campuses, programs]} />

            {/* Semester for students/monitors */}
            {requiresSemester(selectedRole) && (
              <div className="mt-4">
                <FieldLabel htmlFor="semester" required>
                  Semestre
                </FieldLabel>
                <input
                  id="semester"
                  type="number"
                  inputMode="numeric"
                  value={formData.semester}
                  onChange={(e) => handleInputChange('semester', e.target.value.replace(/\D/g, ''))}
                  placeholder="ej., 3"
                  {...fieldErrorProps('semester', errors.semester)}
                  className={fieldClass(Boolean(errors.semester))}
                />
                <FieldError fieldId="semester" message={errors.semester} />
              </div>
            )}

            {/* Role access code for certain roles (not for Invitado) */}
            {requiresAccessCode(selectedRole) && (
              <div className="mt-4">
                <FieldLabel htmlFor="roleAccessCode" required>
                  Código de Acceso
                </FieldLabel>
                <input
                  id="roleAccessCode"
                  type="password"
                  value={formData.roleAccessCode}
                  onChange={(e) => handleInputChange('roleAccessCode', e.target.value)}
                  placeholder="Código privado"
                  maxLength={FIELD_MAX_LENGTH.roleAccessCode}
                  // "off" se ignora en campos de contraseña; así el navegador no
                  // lo trata como una contraseña que guardar o autocompletar.
                  autoComplete="one-time-code"
                  {...fieldErrorProps('roleAccessCode', errors.roleAccessCode)}
                  className={fieldClass(Boolean(errors.roleAccessCode))}
                />
                <FieldError fieldId="roleAccessCode" message={errors.roleAccessCode} />
              </div>
            )}
          </div>

          {/* Submit Button */}
          {/* Sigue activo durante el envío (un segundo toque no hace nada): sin gris ni opacidad */}
          <button
            type="submit"
            aria-busy={isSubmitting || undefined}
            className={`${primaryButtonClass} font-medium ${isSubmitting ? 'cursor-wait' : ''}`}
          >
            {isSubmitting ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                {isWaiting ? MSG_CONNECTING : 'Registrando...'}
              </>
            ) : (
              <>
                Completar Registro
                <ArrowRight className="w-5 h-5" />
              </>
            )}
          </button>
        </form>
      </motion.div>
    </div>
  );
}
