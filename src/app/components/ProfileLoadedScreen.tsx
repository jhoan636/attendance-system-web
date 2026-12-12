import { motion } from 'motion/react';
import { CheckCircle2, User, Users, Mail, Phone, Briefcase, GraduationCap, ArrowRight } from 'lucide-react';
import type { User as UserType } from '@/types';
import { MISSING_VALUE, parseApiDate } from '@/lib/format';
import { roleLabel } from '@/lib/roles';
import { useScreenStart } from '@/app/hooks/useScreenStart';
import { BackButton } from '@/app/components/BackButton';
import { primaryButtonClass, stickyActionClass } from '@/app/components/FormField';
import { StepIndicator } from '@/app/components/StepIndicator';

interface ProfileLoadedScreenProps {
  user: UserType;
  onContinue: () => void;
  /** Vuelve a la pantalla de documento sin registrar nada. */
  onCancel: () => void;
}

export function ProfileLoadedScreen({ user, onContinue, onCancel }: ProfileLoadedScreenProps) {
  const memberSince = parseApiDate(user.createdAt);
  const titleRef = useScreenStart();

  const getRoleIcon = () => {
    switch (user.role) {
      case 'PROFESOR':
        return <Briefcase className="w-5 h-5" />;
      case 'MONITOR':
        return <User className="w-5 h-5" />;
      case 'ESTUDIANTE':
        return <GraduationCap className="w-5 h-5" />;
      case 'INVITADO':
        return <Users className="w-5 h-5" />;
    }
  };

  const getRoleColor = () => {
    switch (user.role) {
      case 'PROFESOR':
        return 'bg-purple-100 text-purple-700 border-purple-200';
      case 'MONITOR':
        return 'bg-blue-100 text-blue-700 border-blue-200';
      case 'ESTUDIANTE':
        return 'bg-green-100 text-green-700 border-green-200';
      case 'INVITADO':
        // Sin fondo propio: la insignia siempre va sobre blanco (bg-white)
        return 'text-yellow-700 border-yellow-200';
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-slate-100 flex items-center justify-center px-4 py-3 md:px-6">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-2xl"
      >
        <StepIndicator current={1} />

        {/* Success Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-4"
        >
          <div className="mb-3">
            <BackButton onClick={onCancel}>Cambiar documento</BackButton>
          </div>
          <div className="inline-flex items-center justify-center w-16 h-16 bg-green-600 rounded-2xl mb-2 shadow-lg shadow-green-600/30 relative">
            <CheckCircle2 className="w-8 h-8 text-white" />
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.2 }}
              className="absolute -top-1 -right-1 w-6 h-6 bg-green-400 rounded-full flex items-center justify-center"
            >
              <CheckCircle2 className="w-4 h-4 text-white" />
            </motion.div>
          </div>
          <h1 ref={titleRef} tabIndex={-1} className="text-3xl text-slate-900 mb-1 outline-none">
            Perfil Cargado
          </h1>
          <p className="text-slate-600">¡Bienvenido de nuevo! Tu información ha sido recuperada.</p>
        </motion.div>

        {/* Profile Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-white rounded-2xl shadow-xl border border-slate-200"
        >
          {/* Header with gradient. La tarjeta no recorta su contenido (el botón
              final se queda pegado abajo), así que la cabecera redondea sus esquinas. */}
          <div className="bg-gradient-to-r from-green-700 to-green-800 rounded-t-[15px] px-6 py-4 md:px-8">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <div className="min-w-0">
                <p className="text-white text-sm mb-1">Documento de identidad: {user.nationalId}</p>
                <h2 className="text-2xl text-white leading-tight">{user.fullName}</h2>
              </div>
              <div className={`px-4 py-2 rounded-lg border-2 flex items-center gap-2 flex-shrink-0 ${getRoleColor()} bg-white`}>
                {getRoleIcon()}
                <span className="font-medium">{roleLabel(user.role)}</span>
              </div>
            </div>
          </div>

          {/* Profile Details */}
          <div className="p-6 md:p-8 md:pt-5">
            <div className="grid grid-cols-1 md:grid-cols-[1.3fr_1fr] gap-5 md:gap-8">
              {/* Contact Information */}
              <div className="space-y-3">
                <h3 className="text-sm text-slate-500 uppercase tracking-wide mb-3">Información de Contacto</h3>
                
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0">
                    <Mail className="w-5 h-5 text-blue-600" />
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Correo</p>
                    <p className="text-slate-900 ">{user.email}</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center flex-shrink-0">
                    <Phone className="w-5 h-5 text-green-600" />
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Teléfono</p>
                    <p className="text-slate-900">{user.phone}</p>
                  </div>
                </div>
              </div>

              {/* Role-Specific Information */}
              <div className="space-y-3">
                <h3 className="text-sm text-slate-500 uppercase tracking-wide mb-3">
                  Información Académica
                </h3>
                
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center flex-shrink-0">
                    <GraduationCap className="w-5 h-5 text-purple-600" />
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Carrera/Programa</p>
                    <p className="text-slate-900">{user.academicProgram ?? MISSING_VALUE}</p>
                  </div>
                </div>

                {/* Campus / Sede */}
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 bg-yellow-100 rounded-lg flex items-center justify-center flex-shrink-0">
                    <Briefcase className="w-5 h-5 text-yellow-600" />
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Sede</p>
                    <p className="text-slate-900">{user.campus ?? MISSING_VALUE}</p>
                  </div>
                </div>

                {/* Semester */}
                {user.semester !== null && (
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 bg-slate-100 rounded-lg flex items-center justify-center flex-shrink-0">
                      <GraduationCap className="w-5 h-5 text-slate-600" />
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Semestre</p>
                      <p className="text-slate-900">{user.semester}</p>
                    </div>
                  </div>
                )}

                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 bg-slate-100 rounded-lg flex items-center justify-center flex-shrink-0">
                    <User className="w-5 h-5 text-slate-600" />
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Miembro Desde</p>
                    <p className="text-slate-900">
                      {memberSince
                        ? memberSince.toLocaleDateString('es-ES', {
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric'
                          })
                        : MISSING_VALUE}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Info Banner */}
            <div className="mt-4 px-4 py-3 bg-green-50 border border-green-200 rounded-xl">
              <p className="text-green-900 text-sm">
                <strong>Datos Precargados:</strong> Tu información de perfil ya está guardada. 
                Solo necesitas proporcionar los detalles de la sesión de hoy.
              </p>
            </div>

            {/* Continue Button */}
            <div className={`${stickyActionClass} mt-4`}>
              <button type="button" onClick={onContinue} className={primaryButtonClass}>
                Continuar al Registro de Sesión
                <ArrowRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}