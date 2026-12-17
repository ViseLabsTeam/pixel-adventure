import type { TableCamera } from "./table-camera";

type Pointer = { x: number; y: number };

function gesture(pointers: Map<number, Pointer>) {
  const [a, b] = pointers.values();
  if (!b) return { ...a, span: 0 };
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
    span: Math.hypot(a.x - b.x, a.y - b.y),
  };
}

// Capturar únicamente gestos iniciados en el mapa. El menú y los controles
// son hermanos del lienzo y mantienen su propio desplazamiento.
export function bindCamera(
  host: HTMLElement,
  get: () => TableCamera | undefined,
) {
  const events = new AbortController();
  const { signal } = events;
  const pointers = new Map<number, Pointer>();
  const local = (event: MouseEvent) => {
    const rect = host.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };
  host.addEventListener(
    "wheel",
    (event) => {
      if (!get() || event.ctrlKey || event.metaKey || !event.deltaY) return;
      event.preventDefault();
      const delta =
        event.deltaY *
        (event.deltaMode === 1
          ? 16
          : event.deltaMode === 2
            ? host.clientHeight
            : 1);
      get()?.manual(
        Math.exp(-Math.max(-180, Math.min(delta, 180)) * 0.002),
        local(event),
      );
    },
    { passive: false, signal },
  );
  host.addEventListener(
    "pointerdown",
    (event) => {
      if (!get() || event.button !== 0 || pointers.size >= 2) return;
      host.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, local(event));
      host.classList.add("camera-dragging");
    },
    { signal },
  );
  host.addEventListener(
    "pointermove",
    (event) => {
      if (!pointers.has(event.pointerId)) return;
      const prev = gesture(pointers);
      pointers.set(event.pointerId, local(event));
      const next = gesture(pointers);
      const factor = prev.span > 4 && next.span > 4 ? next.span / prev.span : 1;
      if (factor !== 1 || next.x !== prev.x || next.y !== prev.y)
        get()?.manual(factor, prev, { x: next.x - prev.x, y: next.y - prev.y });
    },
    { signal },
  );
  const release = (event: PointerEvent) => {
    pointers.delete(event.pointerId);
    if (!pointers.size) host.classList.remove("camera-dragging");
  };
  for (const kind of [
    "pointerup",
    "pointercancel",
    "lostpointercapture",
  ] as const)
    host.addEventListener(kind, release, { signal });
  return () => {
    events.abort();
    host.classList.remove("camera-dragging");
  };
}
