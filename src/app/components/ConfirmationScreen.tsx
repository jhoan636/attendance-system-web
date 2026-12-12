import type { CSSProperties } from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, Calendar, Clock, User, BookOpen, FileText, Home } from 'lucide-react';
import type { Attendance, User as UserType } from '@/types';
import { CONFIRMATION_COUNTDOWN_SECONDS, countdownMessage } from '@/lib/countdown';
import {
  formatLongDate,
  formatTime,
  groupSessionCode,
  MISSING_VALUE,
  spellOutSessionCode,
} from '@/lib/format';
import { roleLabel } from '@/lib/roles';
import { useCountdown } from '@/app/hooks/useCountdown';
import { useScreenStart } from '@/app/hooks/useScreenStart';
import { primaryButtonClass } from '@/app/components/FormField';
import { StepIndicator } from '@/app/components/StepIndicator';

interface ConfirmationScreenProps {
  user: UserType;
  /** Asistencia tal como la devolvió la API. */
  attendance: Attendance;
  /** Termina y vuelve a la pantalla de documento (botón o fin de la cuenta atrás). */
  onNewEntry: () => void;
}

export function ConfirmationScreen({ user, attendance, onNewEntry }: ConfirmationScreenProps) {
  const titleRef = useScreenStart();
  // Equipo compartido: la pantalla se cierra sola para no dejar a la vista los
  // datos de quien acaba de registrarse. La cuenta termina al salir de la pantalla.
  const remainingSeconds = useCountdown(CONFIRMATION_COUNTDOWN_SECONDS, onNewEntry);
  const { sessionCode } = attendance;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-slate-100 flex items-center justify-center px-4 py-4 md:px-6">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-2xl"
      >
        <StepIndicator current={3} completed />

        {/* Success Animation */}
        <motion.div
          initial={{ opacity: 0, y: -30 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-5"
        >
          <div className="relative inline-block">
            {/* user-provided animation: ball style + motion */}
            {(() => {
              const ball: CSSProperties = {
                width: 96,
                height: 96,
                borderRadius: 9999,
                background: 'linear-gradient(to right,#16a34a,#16a34a,#15803d)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 18px 30px rgba(0, 0, 0, 0.31)'
              };

              return (
                <motion.div
                  style={ball}
                  initial={{ opacity: 0, scale: 0.5 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{
                    duration: 0.8,
                    delay: 0.5,
                    ease: [0, 0.71, 0.2, 1.01]
                  }}
                  className="relative"
                >
                  <CheckCircle2 className="w-12 h-12 text-white" />
                </motion.div>
              );
            })()}
          </div>
          <motion.h1
            ref={titleRef}
            tabIndex={-1}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4 }}
            className="text-3xl text-slate-900 mt-4 mb-1 outline-none"
          >
            Registro Completado
          </motion.h1>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
            className="text-slate-600"
          >
            Tu asistencia ha sido registrada exitosamente
          </motion.p>
        </motion.div>

        {/* Session Details Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="bg-white rounded-2xl shadow-xl overflow-hidden border border-slate-200"
        >
          {/* Header: el código es lo único que la persona se lleva, así que es lo más visible */}
          <div className="bg-gradient-to-r from-green-700 to-green-800 px-5 py-5 md:px-8">
            <div className="flex items-center justify-between gap-3">
              <p className="text-white text-base">Código de asistencia</p>
              <div className="w-10 h-10 md:w-12 md:h-12 bg-white/20 rounded-xl flex items-center justify-center flex-shrink-0 backdrop-blur-sm">
                <CheckCircle2 className="w-6 h-6 text-white" />
              </div>
            </div>
            {/* Código generado y guardado por la API; nunca se inventa en el navegador */}
            {sessionCode ? (
              <>
                <p className="text-white font-mono font-medium leading-tight text-[clamp(1.75rem,10vw,3.75rem)] flex flex-wrap gap-x-[0.35em]">
                  {/* A la vista, agrupado de a cuatro */}
                  {groupSessionCode(sessionCode).map((group, index) => (
                    <span key={index} aria-hidden="true">{group}</span>
                  ))}
                  {/* Para lectores de pantalla: carácter a carácter */}
                  <span className="sr-only">{spellOutSessionCode(sessionCode)}</span>
                </p>
                <p className="text-white text-base mt-2">Tómale una foto o anótalo: es tu comprobante.</p>
              </>
            ) : (
              <p className="text-white text-lg font-mono">{MISSING_VALUE}</p>
            )}
          </div>

          {/* Details */}
          <div className="p-6 md:p-8 md:pt-6 space-y-5">
            {/* Actions: antes de los detalles, para terminar sin desplazarse */}
            <div>
              <button type="button" onClick={onNewEntry} className={primaryButtonClass}>
                <Home className="w-5 h-5" />
                Terminar
              </button>
              <p role="timer" className="text-center text-slate-600 text-sm mt-3">
                {countdownMessage(remainingSeconds)}
              </p>
            </div>

            {/* User Information */}
            <div className="pt-5 border-t border-slate-200">
              <h3 className="text-sm text-slate-500 uppercase tracking-wide mb-4">Información del Usuario</h3>
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0">
                    <User className="w-5 h-5 text-blue-600" />
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Nombre</p>
                    <p className="text-slate-900">{user.fullName}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center flex-shrink-0">
                    <FileText className="w-5 h-5 text-purple-600" />
                  </div>
                  <div className="flex items-center gap-4">
                    <div>
                      <p className="text-xs text-slate-500">ID (Cédula)</p>
                      <p className="text-slate-900 font-mono">{user.nationalId}</p>
                    </div>
                    <div className="h-8 w-px bg-slate-200" />
                    <div>
                      <p className="text-xs text-slate-500">Rol</p>
                      <p className="text-slate-900">{roleLabel(user.role)}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Session Information */}
            <div className="pt-5 border-t border-slate-200">
              <h3 className="text-sm text-slate-500 uppercase tracking-wide mb-4">Información de la Sesión</h3>
              <div className="space-y-3">
                {attendance.serviceType && (
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center flex-shrink-0">
                      <BookOpen className="w-5 h-5 text-green-600" />
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Tipo de Servicio</p>
                      <p className="text-slate-900">{attendance.serviceType}</p>
                      {attendance.accompanimentCourse && (
                        <p className="text-slate-600 text-sm">Asignatura: {attendance.accompanimentCourse}</p>
                      )}
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center flex-shrink-0">
                    <Clock className="w-5 h-5 text-orange-600" />
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Horas Estimadas</p>
                    <p className="text-slate-900">{attendance.estimatedHours ?? MISSING_VALUE} horas</p>
                  </div>
                </div>

                {attendance.comments && (
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 bg-indigo-100 rounded-lg flex items-center justify-center flex-shrink-0">
                      <FileText className="w-5 h-5 text-indigo-600" />
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Comentarios</p>
                      <p className="text-slate-900">{attendance.comments}</p>
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-slate-100 rounded-lg flex items-center justify-center flex-shrink-0">
                    <Calendar className="w-5 h-5 text-slate-600" />
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Fecha y Hora</p>
                    <p className="text-slate-900">{formatLongDate(attendance.createdAt)}</p>
                    <p className="text-slate-600 text-sm">{formatTime(attendance.createdAt)}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Success Message */}
            <div className="pt-5 border-t border-slate-200">
              <div className="bg-green-50 border border-green-200 rounded-xl p-4">
                <p className="text-green-900 text-sm">
                  <strong>✓ Datos Guardados:</strong> Este registro de asistencia ha sido almacenado en el sistema.
                  Tu perfil está listo para futuros registros rápidos.
                </p>
              </div>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}
