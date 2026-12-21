import type { Enemy, Point } from "./index";
import { enemyRole, inAura } from "./enemy-tactics";
import { requireRule } from "./rule-error";
import { clearPath } from "./targeting";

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

function prefer(cells: Point[], matches: (cell: Point) => boolean) {
  const preferred = cells.filter(matches);
  return preferred.length ? preferred : cells;
}

// Los puestos de los jefes y la guardia real ya vienen reservados. Cambiar
// el orden de despliegue no debe cambiar el orden de actuación ni los IDs.
export function deploySquad(
  enemies: Enemy[],
  walls: Point[],
  width: number,
  pick: (length: number) => number,
) {
  const placed = enemies.filter(
    (e) => enemyRole(e) === "boss" || e.id.startsWith("royal-"),
  );
  const occupied = [...walls, ...placed];
  const free: Point[] = [];
  for (let x = 4; x < width; x++)
    for (let y = 0; y < 7; y++)
      if (!occupied.some((p) => p.x === x && p.y === y)) free.push({ x, y });

  const field = { map: { walls } };
  let flankBalance = 0;
  function positions(role: Role) {
    if (role === "tank") {
      // El centro deja un rival al alcance inicial de la arquera.
      const front = free.filter((p) => p.x <= 5);
      const center = prefer(front, (p) => Math.abs(p.y - 3) <= 1);
      return prefer(center, (p) => p.x === 4 && p.y === 3);
    }
    if (role === "rogue") {
      const sides = free.filter((p) => Math.abs(p.y - 3) >= 2);
      const open = prefer(sides, (p) => (p.y - 3) * flankBalance <= 0);
      const near = prefer(open, (p) => p.x <= 6);
      return prefer(near, (p) => p.x >= 5);
    }
    const rear = prefer(
      free.filter((p) => p.x >= 6),
      (p) => p.x <= 8,
    );
    if (role === "ranged")
      return prefer(rear, (p) => clearPath(field, p, { x: 4, y: p.y }));

    // Un segundo apoyo busca aliados aún fuera del aura del primero.
    const supports = placed.filter((e) => enemyRole(e) === "support");
    const allies = placed.filter(
      (e) => enemyRole(e) !== "boss" && enemyRole(e) !== "support",
    );
    const exposed = allies.filter(
      (e) => !supports.some((s) => inAura(field, s, e)),
    );
    const useful = prefer(rear, (p) => allies.some((e) => inAura(field, p, e)));
    return prefer(useful, (p) => exposed.some((e) => inAura(field, p, e)));
  }

  // La dificultad agrega refuerzos sin desplazar la formación principal.
  const mobile = enemies.filter((e) => !placed.includes(e));
  for (const reinforcement of [false, true]) {
    const group = mobile.filter(
      (e) => e.id.startsWith("reinforcement-") === reinforcement,
    );
    for (const role of ["tank", "rogue", "ranged", "support"] as const) {
      for (const unit of group.filter((e) => enemyRole(e) === role)) {
        const choices = positions(role);
        requireRule(
          choices.length,
          "MISSING_ENEMY",
          "No hay espacio para la formación.",
        );
        const cell = choices[pick(choices.length)];
        if (role === "rogue") flankBalance += Math.sign(cell.y - 3);
        Object.assign(unit, cell);
        placed.push(unit);
        free.splice(free.indexOf(cell), 1);
      }
    }
  }
}
