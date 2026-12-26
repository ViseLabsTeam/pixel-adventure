// Los siete dispositivos pueden perder la red al mismo tiempo. Espaciar
// los intentos evita que saturen juntos el límite de solicitudes por IP.
export function reconnectSchedule(connect: () => void) {
  let attempts = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  function retryNow() {
    if (!timer) return;
    clearTimeout(timer);
    timer = undefined;
    connect();
  }
  return {
    retryNow,
    afterFailure() {
      if (timer) return;
      const delay = Math.min(12_000, 1000 * 2 ** attempts);
      attempts = Math.min(4, attempts + 1);
      timer = setTimeout(retryNow, delay * (1 + Math.random() * 0.25));
    },
    reset() {
      clearTimeout(timer);
      timer = undefined;
      attempts = 0;
    },
  };
}
