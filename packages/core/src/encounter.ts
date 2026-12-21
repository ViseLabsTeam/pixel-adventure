import type { Content, Enemy, Game, Point } from "./index";
import { enemyRole } from "./enemy-tactics";
import { deploySquad } from "./squad";

type Room = NonNullable<Game["dungeon"]>["room"];
type Role = Exclude<ReturnType<typeof enemyRole>, "boss">;
const roles = ["tank", "rogue", "ranged", "support"] as const;

// Pesos de las plazas libres, después de cubrir los cuatro roles.
const priorities: Record<Room, Role[]> = {
  1: ["rogue", "ranged", "rogue", "ranged", "tank", "support"],
  2: ["tank", "tank", "rogue", "ranged", "support"],
  3: ["tank", "support", "rogue", "ranged", "tank", "support"],
};

// Una semilla por sala. La mezcla de 32 bits reproduce las elecciones al
// validar el guardado sin consumir dados del combate, las trampas o el botín.
function picker(seed: number) {
  let state = seed - 1;
  return (length: number) => {
    let x = state;
    state = (state + 0x9e3779b9) >>> 0;
    x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
    x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
    return Math.floor((((x ^ (x >>> 16)) >>> 0) / 2 ** 32) * length);
  };
}

interface Encounter {
  seed: number;
  stage: NonNullable<Game["stage"]>;
  room: Room;
  players: number;
  reinforcements: number;
  kinds: Record<Role, string>;
  variants: Content["enemyVariants"];
  map: { walls: Point[]; width: number };
  spawn: (kind: string, x: number, y: number, light: boolean) => Enemy;
}

export function fillEncounter(enemies: Enemy[], encounter: Encounter) {
  const {
    seed,
    stage,
    room,
    players,
    reinforcements,
    kinds,
    variants,
    map,
    spawn,
  } = encounter;
  const pick = picker(seed);
  const count = { tank: 0, rogue: 0, ranged: 0, support: 0 };
  for (const unit of enemies) {
    const role = enemyRole(unit);
    if (role !== "boss") count[role]++;
  }
  function add(role: Role, id?: string, light = false) {
    const kind = kinds[role];
    const unit = spawn(kind, 0, 0, light);
    if (pick(3) === 2) Object.assign(unit, variants[kind]);
    if (id) unit.id = id;
    count[role]++;
    if (light) unit.name += " · " + count[role];
    else if (id) unit.name += " · Refuerzo";
    enemies.push(unit);
  }

  // El núcleo recibe los PV completos. En el trono ya están el jefe y,
  // cuando corresponde, los tres miembros de la guardia real.
  if (room === 1) {
    const front = pick(2) ? "tank" : "rogue";
    const rear = pick(3) === 2 ? "support" : "ranged";
    add(front);
    add(rear);
  } else if (room === 2) {
    const rear = pick(2) ? "ranged" : "support";
    const third = rear === "ranged" || pick(2) ? "rogue" : "ranged";
    add("tank");
    add(rear);
    add(third);
  }

  let number = 0;
  const light = (role: Role) =>
    add(role, `squad-${stage}-${room}-${++number}`, true);
  for (const role of roles) if (!count[role]) light(role);
  const limits = {
    tank: 1 + Math.ceil(players / 2),
    rogue: players + 1,
    ranged: players + 1,
    support: Math.ceil(players / 2),
  };
  while (enemies.length < 3 * players) {
    const choices = priorities[room].filter(
      (role) => count[role] < limits[role],
    );
    light(choices[pick(choices.length)]);
  }

  // Los refuerzos no cambian las elecciones ni los puestos del grupo base.
  const positionSeed = pick(2 ** 32) + 1;
  if (reinforcements >= 1)
    add(pick(2) ? "tank" : "rogue", `reinforcement-${stage}-${room}-1`);
  if (reinforcements >= 2)
    add(pick(2) ? "support" : "ranged", `reinforcement-${stage}-${room}-2`);
  deploySquad(enemies, map.walls, map.width, picker(positionSeed));
}
