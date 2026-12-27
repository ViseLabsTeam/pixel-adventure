import { afterEach, expect, it, vi } from "vitest";
import { reconnectSchedule } from "./reconnect";

afterEach(() => {
  vi.useRealTimers();
});

it("espacia los intentos de siete pantallas por debajo del límite de 120 solicitudes por minuto", () => {
  vi.useFakeTimers();
  const attempts = vi.fn();
  for (let i = 0; i < 7; i++) {
    const retry = reconnectSchedule(() => {
      attempts();
      retry.afterFailure();
    });
    retry.afterFailure();
  }
  vi.advanceTimersByTime(60_000);
  expect(attempts.mock.calls.length).toBeGreaterThanOrEqual(6 * 7);
  expect(attempts.mock.calls.length).toBeLessThanOrEqual(7 * 7);
});

it("recuperar la red adelanta el único intento pendiente y desmontar lo cancela", () => {
  vi.useFakeTimers();
  const attempts = vi.fn();
  const retry = reconnectSchedule(attempts);
  retry.afterFailure();
  retry.afterFailure();
  retry.retryNow();
  retry.retryNow();
  vi.advanceTimersByTime(15_000);
  expect(attempts).toHaveBeenCalledTimes(1);
  retry.afterFailure();
  retry.reset();
  vi.advanceTimersByTime(15_000);
  expect(attempts).toHaveBeenCalledTimes(1);
  retry.afterFailure();
  vi.advanceTimersByTime(1250);
  expect(attempts).toHaveBeenCalledTimes(2);
});
