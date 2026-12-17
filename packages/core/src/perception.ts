import type { Enemy, Game, Player, Point } from "./index";
import { distance } from "./targeting";
import { addEvent } from "./combat";
import { requireRule } from "./rule-error";

const directions = ["N", "E", "S", "W"] as const;
export interface Awareness {
  facing: (typeof directions)[number];
  memory?: Point & { remaining: 1 | 2 };
}

export function enablePerception(game: Game) {
  if (game.perceptionVersion) return;
  game.perceptionVersion = 1;
  for (const [index, enemy] of game.enemies.entries()) {
    enemy.awareness ??= { facing: directions[index % 4] };
  }
}

function inside({ map }: Game, { x, y }: Point) {
  return (
    x >= map.minX &&
    y >= map.minY &&
    x < map.minX + map.width &&
    y < map.minY + map.height
  );
}
export function assertPerception(game: Game) {
  for (const enemy of game.enemies) {
    const a = enemy.awareness,
      m = a?.memory;
    requireRule(
      game.perceptionVersion === 1
        ? !!a &&
            directions.includes(a.facing) &&
            (!m ||
              (Number.isInteger(m.x) &&
                Number.isInteger(m.y) &&
                inside(game, m) &&
                (m.remaining === 1 || m.remaining === 2)))
        : !a,
      "INCOMPATIBLE_SAVE",
      "La percepción del enemigo es inválida.",
    );
  }
}

function reach(enemy: Enemy) {
  const type = enemy.archetypeId ?? enemy.id;
  return type === "goblin-archer" || type === "final-boss" || type === "selene"
    ? 6
    : 5;
}
export function face(enemy: Enemy, p: Point) {
  const dx = p.x - enemy.x,
    dy = p.y - enemy.y;
  if (!enemy.awareness || (!dx && !dy)) return;
  enemy.awareness.facing =
    Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? "E" : "W") : dy > 0 ? "S" : "N";
}

type Opaque = (x: number, y: number) => boolean;
// Recorre las celdas que atraviesa el segmento entre centros. Dos muros
// que se tocan en una esquina no dejan un hueco diagonal para mirar.
function sightLine(from: Point, to: Point, opaque: Opaque) {
  const dx = to.x - from.x,
    dy = to.y - from.y;
  const sx = Math.sign(dx),
    sy = Math.sign(dy);
  let { x, y } = from;
  while (x !== to.x || y !== to.y) {
    const crossX = (2 * Math.abs(x - from.x) + 1) * Math.abs(dy);
    const crossY = (2 * Math.abs(y - from.y) + 1) * Math.abs(dx);
    if (crossX === crossY && opaque(x + sx, y) && opaque(x, y + sy))
      return false;
    if (crossX <= crossY) x += sx;
    if (crossY <= crossX) y += sy;
    if (opaque(x, y)) return false;
  }
  return true;
}

export function canSee(game: Game, enemy: Enemy, p: Point, opaque?: Opaque) {
  if (
    !Number.isSafeInteger(p.x) ||
    !Number.isSafeInteger(p.y) ||
    !Number.isSafeInteger(enemy.x) ||
    !Number.isSafeInteger(enemy.y)
  )
    return false;
  if (
    !enemy.hp ||
    !enemy.awareness ||
    !inside(game, p) ||
    distance(enemy, p) > reach(enemy)
  )
    return false;
  const dx = p.x - enemy.x,
    dy = p.y - enemy.y;
  const forward = { N: -dy, S: dy, E: dx, W: -dx }[enemy.awareness.facing];
  if (forward <= 0 || forward < Math.max(Math.abs(dx), Math.abs(dy)))
    return false;
  return sightLine(
    enemy,
    p,
    opaque ?? ((x, y) => game.map.walls.some((w) => w.x === x && w.y === y)),
  );
}
export function visibleHeroes(game: Game, enemy: Enemy) {
  return game.players
    .filter((p) => !p.crossed && p.hp > 0 && canSee(game, enemy, p))
    .sort((a, b) => distance(enemy, a) - distance(enemy, b) || a.slot - b.slot);
}

export function isStealth(game: Game) {
  return (
    game.perceptionVersion === 1 &&
    !game.enemies.some(
      (e) => e.hp > 0 && (e.awareness?.memory || visibleHeroes(game, e).length),
    )
  );
}

function wallLookup(game: Game): Opaque {
  const walls = new Set(game.map.walls.map((w) => w.x + "," + w.y));
  return (x, y) => walls.has(x + "," + y);
}

export function enemyVisions(game: Game) {
  if (!game.perceptionVersion) return;
  const opaque = wallLookup(game);
  return game.enemies.map((enemy) => visionView(game, enemy, opaque));
}

export function visionView(game: Game, enemy: Enemy, indexedWalls?: Opaque) {
  if (!game.perceptionVersion || !enemy.awareness || !enemy.hp) return;
  const state = visibleHeroes(game, enemy).length
    ? "alert"
    : enemy.awareness.memory
      ? "searching"
      : "idle";
  const cells: Point[] = [];
  const radius = reach(enemy);
  const opaque = indexedWalls ?? wallLookup(game);
  for (let dx = -radius; dx <= radius; dx++)
    for (let dy = -radius; dy <= radius; dy++) {
      const p = { x: enemy.x + dx, y: enemy.y + dy };
      if (canSee(game, enemy, p, opaque)) cells.push(p);
    }
  return { facing: enemy.awareness.facing, state, cells } as const;
}

function remember(enemy: Enemy, p: Point) {
  if (enemy.awareness)
    enemy.awareness.memory = { x: p.x, y: p.y, remaining: 2 };
}

// Solo los testigos directos transmiten. La información compartida es una
// posición fija, nunca una referencia al jugador que se está desplazando.
export function observe(
  game: Game,
  revealed?: { actor: Player; targets: Enemy[] },
) {
  if (!game.perceptionVersion) return;
  const living = game.enemies.filter((e) => e.hp > 0);
  const witnesses = new Map<Enemy, Player>();
  for (const enemy of living) {
    const seen = visibleHeroes(game, enemy)[0];
    if (seen) witnesses.set(enemy, seen);
  }
  if (revealed)
    for (const enemy of revealed.targets) {
      face(enemy, revealed.actor);
      witnesses.set(enemy, revealed.actor);
    }
  let warned = 0;
  for (const enemy of living) {
    const seen = witnesses.get(enemy);
    if (seen) {
      remember(enemy, seen);
      continue;
    }
    for (const [source, target] of witnesses) {
      if (!canSee(game, enemy, source)) continue;
      if (!enemy.awareness?.memory) warned++;
      remember(enemy, target);
      break;
    }
  }
  if (warned)
    addEvent(
      game,
      "ALARM",
      warned === 1
        ? "Un enemigo investiga la alarma."
        : `${warned} enemigos investigan la alarma.`,
    );
}

export function ageMemory(enemy: Enemy) {
  const a = enemy.awareness;
  if (!a?.memory) return;
  if (a.memory.remaining === 1) delete a.memory;
  else a.memory.remaining = 1;
}
