import { useEffect, useRef, useState } from 'react';
import { startCountdown } from '@/lib/countdown';

/**
 * Cuenta atrás visible: devuelve los segundos que faltan y llama a `onDone` al
 * llegar a cero. El temporizador vive solo mientras la pantalla esté montada.
 */
export function useCountdown(seconds: number, onDone: () => void): number {
  const [remaining, setRemaining] = useState(seconds);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    setRemaining(seconds);
    return startCountdown(seconds, setRemaining, () => onDoneRef.current());
  }, [seconds]);

  return remaining;
}
