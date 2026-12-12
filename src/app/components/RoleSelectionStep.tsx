import { motion } from 'motion/react';
import { UserPlus, Briefcase, GraduationCap, User, Users, KeyRound, type LucideIcon } from 'lucide-react';
import type { Role } from '@/types';
import { requiresAccessCode } from '@/lib/registration';
import { roleLabel, ROLES } from '@/lib/roles';
import { useScreenStart } from '@/app/hooks/useScreenStart';
import { BackButton } from '@/app/components/BackButton';
import { StepIndicator } from '@/app/components/StepIndicator';

const ROLE_CARDS: Record<Role, { icon: LucideIcon; color: string; description: string }> = {
  PROFESOR: {
    icon: Briefcase,
    color: 'from-purple-500 to-purple-600',
    description: 'Miembro de la facultad o instructor',
  },
  MONITOR: {
    icon: User,
    color: 'from-blue-500 to-blue-600',
    description: 'Asistente de enseñanza o monitor rizoma',
  },
  ESTUDIANTE: {
    icon: GraduationCap,
    color: 'from-green-500 to-green-600',
    description: 'Estudiante matriculado',
  },
  INVITADO: {
    icon: Users,
    color: 'from-yellow-500 to-yellow-600',
    description: 'Persona invitada a la actividad',
  },
};

interface RoleSelectionStepProps {
  cedula: string;
  onSelect: (role: Role) => void;
  /** Vuelve a la pantalla de documento. */
  onCancel: () => void;
}

/** Primer paso del registro: elegir el rol. */
export function RoleSelectionStep({ cedula, onSelect, onCancel }: RoleSelectionStepProps) {
  const titleRef = useScreenStart();

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-slate-100 flex items-center justify-center px-4 py-4 md:px-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-4xl"
      >
        <StepIndicator current={1} />

        {/* Header */}
        <div className="text-center mb-5">
          <div className="mb-3">
            <BackButton onClick={onCancel}>Cambiar documento</BackButton>
          </div>
          <div className="inline-flex items-center justify-center w-16 h-16 bg-green-600 rounded-2xl mb-2 shadow-lg shadow-green-600/30">
            <UserPlus className="w-8 h-8 text-white" />
          </div>
          <h1
            ref={titleRef}
            tabIndex={-1}
            aria-describedby="documento-no-encontrado"
            className="text-3xl text-slate-900 mb-1 outline-none"
          >
            Nuevo Usuario
          </h1>
          {/* Quien se equivocó en un dígito debe enterarse antes de registrarse con otro documento */}
          <p id="documento-no-encontrado" className="text-slate-700 max-w-xl mx-auto">
            <strong className="block text-lg font-medium text-slate-900">
              No encontramos el documento <span className="font-mono">{cedula}</span>.
            </strong>
            Si está mal escrito, cámbialo; si es tu primera vez, elige tu rol.
          </p>
        </div>

        {/* Role Selection */}
        <div className="bg-white rounded-2xl shadow-xl p-6 md:p-8 border border-slate-200">
          <h2 className="text-xl text-slate-900 mb-4 md:mb-6">
            Selecciona Tu Rol
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 md:gap-4">
            {ROLES.map((role) => {
              const { icon: Icon, color, description } = ROLE_CARDS[role];
              return (
                <motion.button
                  key={role}
                  type="button"
                  onClick={() => onSelect(role)}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="p-4 md:p-6 border-2 border-slate-200 rounded-xl hover:border-green-700 transition-all text-left group flex items-center gap-4 md:flex-col md:items-start md:justify-start md:gap-0"
                >
                  <div
                    className={`w-12 h-12 bg-gradient-to-br ${color} rounded-xl flex items-center justify-center flex-shrink-0 md:mb-4 group-hover:scale-110 transition-transform`}
                  >
                    <Icon className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h3 className="text-lg text-slate-900 md:mb-1">
                      {roleLabel(role)}
                    </h3>
                    <p className="text-sm text-slate-600">
                      {description}
                    </p>
                    {requiresAccessCode(role) && (
                      <p className="text-sm text-slate-700 mt-1 md:mt-2 flex items-center gap-1.5">
                        <KeyRound className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                        Pide código de acceso
                      </p>
                    )}
                  </div>
                </motion.button>
              );
            })}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
