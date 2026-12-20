import type { Enemy, Point } from "./index";
import { requireRule } from "./rule-error";

// Los viajeros entran por la izquierda. Cada fila de preferencias deja
// alternativas para los muros, la escolta real y los refuerzos de dificultad.
const lanes = {
  tank: [
    [4, 3],
    [4, 2],
    [4, 4],
    [4, 1],
    [4, 5],
  ],
  rogue: [
    [5, 1],
    [5, 5],
    [5, 6],
    [5, 0],
    [6, 1],
    [6, 5],
    [6, 0],
    [6, 6],
  ],
  ranged: [
    [6, 2],
    [6, 4],
    [7, 1],
    [7, 5],
    [8, 2],
    [8, 4],
    [8, 1],
    [8, 5],
    [7, 2],
    [7, 4],
  ],
  support: [
    [7, 3],
    [7, 2],
    [7, 4],
    [8, 3],
    [6, 3],
  ],
};
type Role = keyof typeof lanes;

export function squad(
  room: 1 | 2 | 3,
  players: number,
  kinds: Record<Role, string>,
  walls: Point[],
  base: Enemy[],
) {
  const occupied = [...walls, ...base];
  function position(role: Role) {
    const slot = lanes[role].find(
      ([x, y]) => !occupied.some((p) => p.x === x && p.y === y),
    );
    requireRule(slot, "MISSING_ENEMY", "No hay espacio para la formación.");
    const point = { x: slot[0], y: slot[1] };
    occupied.push(point);
    return point;
  }

  // El segundo tanque endurece la antesala. El jefe ocupa la sexta plaza
  // en la sala final. Las apariciones originales cuentan para cada cupo.
  const extra = players - 2;
  const quotas = {
    tank: (room === 2 ? 2 : 1) + Math.ceil(extra / 2),
    rogue: players,
    ranged: (room === 1 ? 2 : 1) + extra,
    support: 1 + Math.floor(extra / 2),
  };
  const additions = [];
  for (const role of Object.keys(quotas) as Role[]) {
    const kind = kinds[role];
    const count = base.filter((e) => e.archetypeId === kind).length;
    for (let i = count; i < quotas[role]; i++)
      additions.push({ kind, number: i + 1, ...position(role) });
  }
  return { additions, position };
}
