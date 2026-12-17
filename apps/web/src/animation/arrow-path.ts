// En la hoja de 46 px la punta visible queda a 20 px del centro.
// El arco se atenúa al apuntar en vertical y se invierte al mirar a la izquierda.
export function arrowPosition(
  distance: number,
  progress: number,
  direction = 0,
) {
  const t = Math.max(0, Math.min(1, progress));
  // La mano está por encima del centro de la casilla. Proyectar su
  // desplazamiento sobre el eje del tiro y su perpendicular.
  const start = 27 - 16 * Math.sin(direction);
  const offset = -18 * Math.cos(direction);
  const travel = distance - 20 - start;
  const lift = Math.min(18, travel * 0.16) * Math.cos(direction);
  const y = (offset - 4 * lift * t) * (1 - t);
  const angle =
    Math.atan2(4 * lift * (2 * t - 1) - offset, travel) *
    Math.min(1, (1 - t) * 6);
  return { x: start + travel * t, y, angle };
}
