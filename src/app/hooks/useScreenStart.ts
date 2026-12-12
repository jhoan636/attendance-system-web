import { useEffect, useRef } from 'react';

/**
 * Al abrir una pantalla: vuelve el desplazamiento al inicio y pone el foco en
 * su título, para que el teclado y los lectores de pantalla empiecen ahí. El
 * título debe llevar `tabIndex={-1}`.
 *
 * `step` sirve para las pantallas con pasos internos (registro: rol → datos):
 * cada vez que cambia se repite lo mismo.
 *
 * Si la referencia no está asignada a ningún elemento (pantalla de documento,
 * que enfoca su campo), solo vuelve arriba.
 */
export function useScreenStart<T extends HTMLElement = HTMLHeadingElement>(step?: unknown) {
  const titleRef = useRef<T>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    titleRef.current?.focus({ preventScroll: true });
  }, [step]);

  return titleRef;
}
