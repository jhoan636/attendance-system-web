/**
 * Cuenta atrás en segundos, sin React. Se usa en la confirmación: al llegar a
 * cero el kiosko vuelve solo a la pantalla inicial.
 */

/** Segundos que la confirmación queda en pantalla antes de cerrarse sola. */
export const CONFIRMATION_COUNTDOWN_SECONDS = 45;

/**
 * Arranca la cuenta: llama a `onTick` con los segundos que faltan cada vez que
 * cambian y a `onDone` una sola vez al llegar a cero. Devuelve la función que
 * la detiene; después de detenerla no vuelve a llamar a nada.
 *
 * Se mide contra la hora real y no contando avisos del temporizador: si el
 * navegador los retrasa (pestaña en segundo plano), la cuenta no se alarga.
 */
export function startCountdown(
  seconds: number,
  onTick: (remainingSeconds: number) => void,
  onDone: () => void,
): () => void {
  const deadline = Date.now() + seconds * 1000;
  let lastReported = seconds;
  let timer: ReturnType<typeof setInterval> | undefined;

  const stop = () => {
    if (timer !== undefined) clearInterval(timer);
    timer = undefined;
  };

  const check = () => {
    const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    if (remaining !== lastReported) {
      lastReported = remaining;
      onTick(remaining);
    }
    if (remaining === 0) {
      stop();
      onDone();
    }
  };

  if (seconds <= 0) {
    onDone();
    return stop;
  }

  timer = setInterval(check, 1000);
  return stop;
}

/** Texto de la cuenta atrás de la confirmación. */
export function countdownMessage(remainingSeconds: number): string {
  const unit = remainingSeconds === 1 ? 'segundo' : 'segundos';
  return `Esta pantalla se cierra sola en ${remainingSeconds} ${unit}`;
}
