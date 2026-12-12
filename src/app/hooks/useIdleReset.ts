import { useEffect, useRef } from 'react';
import { IDLE_TIMEOUT_MS, startIdleTimer } from '@/lib/idle';

/**
 * Mientras `enabled` sea true, llama a `onIdle` cuando pasa el tiempo de
 * inactividad sin que nadie toque el kiosko.
 */
export function useIdleReset(enabled: boolean, onIdle: () => void, timeoutMs = IDLE_TIMEOUT_MS) {
  const onIdleRef = useRef(onIdle);
  onIdleRef.current = onIdle;

  useEffect(() => {
    if (!enabled) return;
    return startIdleTimer(window, () => onIdleRef.current(), timeoutMs);
  }, [enabled, timeoutMs]);
}
