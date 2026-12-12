import { useCallback, useRef, useState, type ReactNode } from 'react';
import { MotionConfig } from 'motion/react';
import type { Attendance, AttendanceRequest, CreateUserRequest, User } from '@/types';
import { createAttendance, createUser, findUser } from '@/lib/database';
import { ApiError, type RequestOptions } from '@/lib/http';
import { describeError, MSG_CONNECTING, MSG_SAVING_ATTENDANCE, MSG_SEARCHING_DOCUMENT } from '@/lib/messages';
import { useIdleReset } from '@/app/hooks/useIdleReset';
import { IDEntryScreen } from '@/app/components/IDEntryScreen';
import { ProfileLoadedScreen } from '@/app/components/ProfileLoadedScreen';
import { RegistrationScreen } from '@/app/components/RegistrationScreen';
import { SessionEntryScreen } from '@/app/components/SessionEntryScreen';
import { ConfirmationScreen } from '@/app/components/ConfirmationScreen';
import { LoadingScreen } from '@/app/components/LoadingScreen';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
} from '@/app/components/ui/alert-dialog';

/** Paso actual del kiosko, con los datos que necesita cada pantalla. */
type Flow =
  | { step: 'id-entry' }
  | { step: 'registration'; nationalId: string }
  | { step: 'profile-loaded'; user: User }
  | { step: 'session-entry'; user: User }
  | { step: 'confirmation'; user: User; attendance: Attendance };

const INITIAL_FLOW: Flow = { step: 'id-entry' };

export default function App() {
  const [flow, setFlow] = useState<Flow>(INITIAL_FLOW);
  const [isLoading, setIsLoading] = useState(false);
  // true cuando la API tarda o se está reintentando (puede estar despertando)
  const [isWaiting, setIsWaiting] = useState(false);
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [adminModalMessage, setAdminModalMessage] = useState('');
  // Hay algo escrito en el campo de cédula de la pantalla inicial
  const [hasTypedId, setHasTypedId] = useState(false);
  // Cambia en cada reinicio para volver a montar la pantalla inicial (campo vacío y con foco)
  const [idEntryKey, setIdEntryKey] = useState(0);
  const idInputRef = useRef<HTMLInputElement>(null);

  // Cambia cada vez que se vuelve al inicio: una respuesta que llega después
  // (de una persona que ya no está frente al kiosko) se descarta.
  const flowToken = useRef(0);

  const showError = (message: string) => {
    setAdminModalMessage(message);
    setShowAdminModal(true);
  };

  // Vuelve a la pantalla de documento y limpia todo el estado
  const resetFlow = useCallback(() => {
    flowToken.current += 1;
    setFlow(INITIAL_FLOW);
    setIsLoading(false);
    setIsWaiting(false);
    setShowAdminModal(false);
    setHasTypedId(false);
    setIdEntryKey((key) => key + 1);
  }, []);

  // Equipo compartido: si alguien deja el flujo a medias, sus datos no se
  // quedan en pantalla para la siguiente persona. En la pantalla inicial solo
  // corre si hay una cédula escrita: en reposo no queda ningún temporizador.
  // En la confirmación manda su propia cuenta atrás visible (más corta), así
  // que aquí no corre: nunca hay dos temporizadores de regreso a la vez.
  const idleResetEnabled =
    flow.step === 'id-entry' ? hasTypedId : flow.step !== 'confirmation';
  useIdleReset(idleResetEnabled, resetFlow);

  const waitingOptions: RequestOptions = { onWaiting: () => setIsWaiting(true) };

  // Handle ID lookup
  const handleIDLookup = async (nationalId: string) => {
    if (isLoading) return;
    const token = flowToken.current;
    setIsLoading(true);
    setIsWaiting(false);

    try {
      const existingUser = await findUser(nationalId, waitingOptions);
      if (token !== flowToken.current) return;

      setFlow(
        existingUser
          ? { step: 'profile-loaded', user: existingUser } // Existing user - load profile
          : { step: 'registration', nationalId }, // New user - go to registration
      );
    } catch (error) {
      if (token !== flowToken.current) return;
      // Show a generic modal message (do not expose server details)
      showError(
        describeError(error, {
          fallback: 'Error al comunicarse con el servidor. Por favor contactar al administrador.',
        }),
      );
    } finally {
      if (token === flowToken.current) {
        setIsLoading(false);
        setIsWaiting(false);
      }
    }
  };

  // Handle new user registration
  const handleRegistration = async (request: CreateUserRequest, options: RequestOptions) => {
    const token = flowToken.current;
    try {
      // Se usa el usuario que devuelve la API (con el rol que resolvió el servidor)
      const newUser = await createUser(request, options);
      if (token !== flowToken.current) return;

      setFlow({ step: 'session-entry', user: newUser });
    } catch (error) {
      if (token !== flowToken.current) return;

      // Los errores por campo los muestra RegistrationScreen en el formulario
      if (error instanceof ApiError && error.fieldErrors) {
        throw error;
      }

      // Para otros errores, mostramos el modal
      showError(
        describeError(error, {
          fallback: 'Error al registrar usuario. Contactar al administrador.',
          showServerMessage: true,
        }),
      );
    }
  };

  // Handle continuing from profile loaded screen
  const handleContinueToSession = () => {
    setFlow((current) =>
      current.step === 'profile-loaded' ? { step: 'session-entry', user: current.user } : current,
    );
  };

  // Desde la sesión se vuelve un solo paso: al perfil. Quien acaba de
  // registrarse ya existe en la API, así que también vuelve a su perfil.
  const handleBackToProfile = () => {
    setFlow((current) =>
      current.step === 'session-entry' ? { step: 'profile-loaded', user: current.user } : current,
    );
  };

  // Handle session data submission using backend DTO
  const handleSessionSubmit = async (request: AttendanceRequest) => {
    if (flow.step !== 'session-entry' || isLoading) return;
    const { user } = flow;
    const token = flowToken.current;
    setIsLoading(true);
    setIsWaiting(false);

    try {
      const attendance = await createAttendance(request, waitingOptions);
      if (token !== flowToken.current) return;

      setFlow({
        step: 'confirmation',
        user,
        attendance: {
          ...attendance,
          // Si la respuesta no repite estos datos, se muestran los que se enviaron
          estimatedHours: attendance.estimatedHours ?? request.estimatedHours,
          comments: attendance.comments ?? request.comments ?? null,
        },
      });
    } catch (error) {
      if (token !== flowToken.current) return;
      showError(
        describeError(error, {
          fallback: 'Error al registrar la asistencia. Por favor contactar al administrador.',
          unconfirmedWrite:
            'No se pudo confirmar si la asistencia quedó registrada. Por favor contactar al administrador.',
        }),
      );
    } finally {
      if (token === flowToken.current) {
        setIsLoading(false);
        setIsWaiting(false);
      }
    }
  };

  // Render current screen
  let content: ReactNode = null;
  switch (flow.step) {
    case 'id-entry':
      content = (
        <IDEntryScreen
          key={idEntryKey}
          onLookup={handleIDLookup}
          isLoading={isLoading}
          inputRef={idInputRef}
          onHasInputChange={setHasTypedId}
        />
      );
      break;

    case 'profile-loaded':
      content = (
        <ProfileLoadedScreen
          user={flow.user}
          onContinue={handleContinueToSession}
          onCancel={resetFlow}
        />
      );
      break;

    case 'registration':
      content = (
        <RegistrationScreen
          cedula={flow.nationalId}
          onRegister={handleRegistration}
          onCancel={resetFlow}
        />
      );
      break;

    case 'session-entry':
      content = (
        <SessionEntryScreen
          user={flow.user}
          onSubmit={handleSessionSubmit}
          onBack={handleBackToProfile}
        />
      );
      break;

    case 'confirmation':
      content = (
        <ConfirmationScreen user={flow.user} attendance={flow.attendance} onNewEntry={resetFlow} />
      );
      break;
  }

  const isSavingAttendance = flow.step === 'session-entry';
  const loadingMessage = isSavingAttendance ? MSG_SAVING_ATTENDANCE : MSG_SEARCHING_DOCUMENT;

  return (
    // Quien pidió «reducir movimiento» en su sistema no ve desplazamientos ni rebotes
    <MotionConfig reducedMotion="user">
      {isLoading && (
        <LoadingScreen
          message={isWaiting ? MSG_CONNECTING : loadingMessage}
          detail={isSavingAttendance ? 'Registrando asistencia' : undefined}
        />
      )}

      {/* La pantalla sigue montada (oculta) durante la espera para no perder lo escrito si falla */}
      <div hidden={isLoading}>{content}</div>

      <AlertDialog open={showAdminModal} onOpenChange={setShowAdminModal}>
        <AlertDialogContent
          onCloseAutoFocus={(event) => {
            // En la pantalla inicial el foco vuelve al campo de cédula, para
            // poder reintentar o escribir otra sin usar el ratón.
            if (!idInputRef.current) return;
            event.preventDefault();
            idInputRef.current.focus();
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>Error</AlertDialogTitle>
            <AlertDialogDescription>{adminModalMessage}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setShowAdminModal(false)}>Cerrar</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </MotionConfig>
  );
}
