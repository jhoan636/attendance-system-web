import { useEffect, useState, type ChangeEvent, type FormEvent, type Ref } from 'react';
import { motion } from 'motion/react';
import { Search, Loader2, CheckCircle2, UserPlus, AlertCircle } from 'lucide-react';
import logo from '@/assets/logo.webp';
import { prewarmCatalogs } from '@/lib/catalogs';
import { errorId } from '@/lib/forms';
import { MSG_SEARCHING_DOCUMENT } from '@/lib/messages';
import { FIELD_MAX_LENGTH, isValidNationalId } from '@/lib/registration';
import { useScreenStart } from '@/app/hooks/useScreenStart';
import { primaryButtonClass } from '@/app/components/FormField';
import { StepIndicator } from '@/app/components/StepIndicator';

interface IDEntryScreenProps {
  onLookup: (cedula: string) => void;
  isLoading: boolean;
  /** Campo de cédula, para devolverle el foco tras un error. */
  inputRef?: Ref<HTMLInputElement>;
  /** Avisa de si hay algo escrito en el campo (hay alguien usando el kiosko). */
  onHasInputChange?: (hasInput: boolean) => void;
}

export function IDEntryScreen({ onLookup, isLoading, inputRef, onHasInputChange }: IDEntryScreenProps) {
  const [cedula, setCedula] = useState('');
  const [error, setError] = useState('');

  // Vuelve arriba al abrir; el foco lo toma el campo de documento (autoFocus)
  useScreenStart();

  // Pide los catálogos en segundo plano: despierta la API (puede estar dormida)
  // mientras la persona teclea y deja la caché lista para las pantallas siguientes.
  useEffect(() => {
    prewarmCatalogs();
  }, []);

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isLoading) return;
    setError('');

    if (!isValidNationalId(cedula)) {
      setError('Por favor ingrese un número de cédula válido (6-12 dígitos)');
      // El foco vuelve al campo para corregir sin tocar la pantalla
      e.currentTarget.querySelector<HTMLInputElement>('#cedula')?.focus();
      return;
    }

    onLookup(cedula);
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/\D/g, ''); // Solo permite dígitos
    setCedula(value);
    setError('');
    onHasInputChange?.(value !== '');
    // Si el kiosko llevaba rato sin uso, la caché está vencida y esto vuelve a
    // despertar la API; con la caché vigente no hace ninguna petición.
    prewarmCatalogs();
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-slate-100 flex items-center justify-center px-6 py-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md"
      >
        <StepIndicator current={1} />

        {/* Header */}
        <div className="text-center mb-6">
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 2, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 180, damping: 18 }}
            className="flex justify-center mt-4 mb-4"
          >
            <img
              src={logo}
              alt="Logo Aula Taller"
              className="w-32 h-32 object-contain"
            />
          </motion.div>

          <h1 className="text-3xl text-slate-900 mb-2">Sistema de Asistencia</h1>
          <p className="text-slate-600">Ingrese su documento de identidad para continuar</p>
        </div>

        {/* Main Card */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.1 }}
          className="bg-white rounded-2xl shadow-xl p-6 md:p-8 border border-slate-200"
        >
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* ID Input */}
            <div>
              <label htmlFor="cedula" className="block text-sm text-slate-700 mb-2">
                Cédula Nacional
              </label>
              <div className="relative">
                <input
                  ref={inputRef}
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  id="cedula"
                  value={cedula}
                  onChange={handleInputChange}
                  placeholder="Ingrese su número de cédula"
                  maxLength={FIELD_MAX_LENGTH.nationalId}
                  autoComplete="off"
                  disabled={isLoading}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? errorId('cedula') : 'cedula-help'}
                  className={`w-full px-4 py-4 pr-12 bg-slate-50 border-2 rounded-xl text-lg transition-colors ${error
                    ? 'border-red-600'
                    : 'border-slate-500 focus:border-green-700'
                    } ${isLoading ? 'cursor-not-allowed' : ''}`}
                  autoFocus
                />
                <div className="absolute right-4 top-1/2 -translate-y-1/2">
                  {isLoading ? (
                    <Loader2 className="w-5 h-5 text-green-700 animate-spin" />
                  ) : (
                    <Search className="w-5 h-5 text-slate-500" />
                  )}
                </div>
              </div>
              {/* El error ocupa el lugar de la ayuda: dicen lo mismo y no se apilan */}
              {error ? (
                <motion.p
                  id={errorId('cedula')}
                  role="alert"
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="text-red-600 text-base mt-2 flex items-start gap-2"
                >
                  <AlertCircle className="w-5 h-5 mt-0.5 flex-shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </motion.p>
              ) : (
                <p id="cedula-help" className="text-slate-500 text-xs mt-2">
                  Formato: 6-12 dígitos (solo números)
                </p>
              )}
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              aria-busy={isLoading || undefined}
              className={primaryButtonClass}
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-5 h-5 " />
                  {MSG_SEARCHING_DOCUMENT}
                </>
              ) : (
                <>
                  <Search className="w-5 h-5" />
                  Buscar Cédula
                </>
              )}
            </button>
          </form>

          {/* Info Cards */}
          <div className="mt-6 pt-5 border-t border-slate-200">
            <p className="text-slate-600 text-sm mb-3">¿Qué sucede ahora?</p>
            <div className="space-y-3">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center flex-shrink-0">
                  <CheckCircle2 className="w-4 h-4 text-green-600" />
                </div>
                <div>
                  <p className="text-slate-900 text-sm">Usuario Existente</p>
                  <p className="text-slate-500 text-xs">Tu perfil se cargará automáticamente</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 bg-pink-100 rounded-lg flex items-center justify-center flex-shrink-0">
                  <UserPlus className="w-4 h-4 text-pink-600" />
                </div>
                <div>
                  <p className="text-slate-900 text-sm">Usuario Nuevo</p>
                  <p className="text-slate-500 text-xs">Registro rápido con datos mínimos</p>
                </div>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Footer */}
        <p className="text-center text-slate-600 text-xs mt-5">
          Control de asistencia • Plataforma Educativa - Politécnico Jaime Isaza Cadavid
        </p>
      </motion.div>
    </div>
  );
}