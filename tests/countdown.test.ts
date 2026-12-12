import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONFIRMATION_COUNTDOWN_SECONDS, countdownMessage, startCountdown } from '@/lib/countdown';
import { IDLE_TIMEOUT_MS } from '@/lib/idle';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('startCountdown', () => {
  it('la confirmación se cierra a los 45 segundos, antes que el reinicio por inactividad', () => {
    expect(CONFIRMATION_COUNTDOWN_SECONDS).toBe(45);
    expect(CONFIRMATION_COUNTDOWN_SECONDS * 1000).toBeLessThan(IDLE_TIMEOUT_MS);
  });

  it('avisa de cada segundo que pasa y termina una sola vez al llegar a cero', () => {
    const onTick = vi.fn();
    const onDone = vi.fn();
    startCountdown(3, onTick, onDone);

    expect(onTick).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(onTick).toHaveBeenLastCalledWith(2);
    vi.advanceTimersByTime(1000);
    expect(onTick).toHaveBeenLastCalledWith(1);
    expect(onDone).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1000);
    expect(onTick).toHaveBeenLastCalledWith(0);
    expect(onDone).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(60_000);
    expect(onTick).toHaveBeenCalledTimes(3);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('al detenerla (se sale de la pantalla) no vuelve a avisar ni deja temporizadores', () => {
    const onTick = vi.fn();
    const onDone = vi.fn();
    const stop = startCountdown(CONFIRMATION_COUNTDOWN_SECONDS, onTick, onDone);

    vi.advanceTimersByTime(10_000);
    expect(onTick).toHaveBeenLastCalledWith(35);
    stop();
    vi.advanceTimersByTime(CONFIRMATION_COUNTDOWN_SECONDS * 2000);

    expect(onTick).toHaveBeenCalledTimes(10);
    expect(onDone).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('al terminar tampoco deja temporizadores', () => {
    startCountdown(2, vi.fn(), vi.fn());
    vi.advanceTimersByTime(2000);

    expect(vi.getTimerCount()).toBe(0);
  });

  it('se mide contra la hora real: si el navegador retrasa los avisos, no se alarga', () => {
    const onTick = vi.fn();
    const onDone = vi.fn();
    startCountdown(45, onTick, onDone);

    // La pestaña estuvo en segundo plano: pasa un minuto entero de golpe
    vi.setSystemTime(Date.now() + 60_000);
    vi.advanceTimersByTime(1000);

    expect(onTick).toHaveBeenLastCalledWith(0);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('con cero segundos termina de inmediato', () => {
    const onDone = vi.fn();
    startCountdown(0, vi.fn(), onDone);

    expect(onDone).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('countdownMessage', () => {
  it('dice cuántos segundos faltan, en singular y en plural', () => {
    expect(countdownMessage(45)).toBe('Esta pantalla se cierra sola en 45 segundos');
    expect(countdownMessage(1)).toBe('Esta pantalla se cierra sola en 1 segundo');
    expect(countdownMessage(0)).toBe('Esta pantalla se cierra sola en 0 segundos');
  });
});
