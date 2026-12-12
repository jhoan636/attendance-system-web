import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IDLE_TIMEOUT_MS, startIdleTimer } from '@/lib/idle';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('startIdleTimer', () => {
  it('el tiempo de inactividad por defecto es de 2 minutos', () => {
    expect(IDLE_TIMEOUT_MS).toBe(120_000);
  });

  it('avisa una vez cuando pasa el tiempo sin interacción', () => {
    const onIdle = vi.fn();
    startIdleTimer(new EventTarget(), onIdle);

    vi.advanceTimersByTime(IDLE_TIMEOUT_MS - 1);
    expect(onIdle).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onIdle).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(IDLE_TIMEOUT_MS * 3);
    expect(onIdle).toHaveBeenCalledTimes(1);
  });

  it.each(['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'input'])(
    'la interacción (%s) reinicia la cuenta',
    (eventName) => {
      const onIdle = vi.fn();
      const target = new EventTarget();
      startIdleTimer(target, onIdle);

      vi.advanceTimersByTime(IDLE_TIMEOUT_MS - 1_000);
      target.dispatchEvent(new Event(eventName));
      vi.advanceTimersByTime(IDLE_TIMEOUT_MS - 1);
      expect(onIdle).not.toHaveBeenCalled();

      vi.advanceTimersByTime(1);
      expect(onIdle).toHaveBeenCalledTimes(1);
    },
  );

  it('al detenerlo deja de contar y de escuchar', () => {
    const onIdle = vi.fn();
    const target = new EventTarget();
    const removeSpy = vi.spyOn(target, 'removeEventListener');
    const stop = startIdleTimer(target, onIdle);

    stop();
    target.dispatchEvent(new Event('keydown'));
    vi.advanceTimersByTime(IDLE_TIMEOUT_MS * 2);

    expect(onIdle).not.toHaveBeenCalled();
    expect(removeSpy).toHaveBeenCalledTimes(6);
  });
});
