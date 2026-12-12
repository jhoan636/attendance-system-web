/**
 * Temporizador de inactividad: llama a `onIdle` cuando pasan `timeoutMs` sin
 * que el destino reciba ninguno de los eventos de interacción.
 */

/** Tiempo sin interacción tras el cual el kiosko vuelve a la pantalla inicial. */
export const IDLE_TIMEOUT_MS = 2 * 60_000;

const ACTIVITY_EVENTS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'input'];

type ActivityTarget = Pick<EventTarget, 'addEventListener' | 'removeEventListener'>;

/** Arranca el temporizador y devuelve la función que lo detiene. */
export function startIdleTimer(
  target: ActivityTarget,
  onIdle: () => void,
  timeoutMs: number = IDLE_TIMEOUT_MS,
): () => void {
  let lastActivity = Date.now();
  let timer: ReturnType<typeof setTimeout>;

  const check = () => {
    const remaining = timeoutMs - (Date.now() - lastActivity);
    if (remaining <= 0) {
      onIdle();
    } else {
      timer = setTimeout(check, remaining);
    }
  };

  // Los eventos solo anotan la hora: el temporizador se reprograma al vencer.
  const markActivity = () => {
    lastActivity = Date.now();
  };

  const listenerOptions = { capture: true, passive: true };
  for (const event of ACTIVITY_EVENTS) {
    target.addEventListener(event, markActivity, listenerOptions);
  }
  timer = setTimeout(check, timeoutMs);

  return () => {
    clearTimeout(timer);
    for (const event of ACTIVITY_EVENTS) {
      target.removeEventListener(event, markActivity, listenerOptions);
    }
  };
}
