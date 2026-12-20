import type { Enemy, Game, Player, Point } from "./index";
import type { Awareness } from "./perception";
import { strongAttack } from "./combat-wheel";
import { raiseTarget } from "./elites";
import { enemyRole, enemySteps } from "./enemy-tactics";
import { findEffect } from "./status-effects";
import { clearPath, distance, same } from "./targeting";

export type Front = { enemyId: string; facing: Awareness["facing"] };
type Threat = Front & {
  targetId: string | null;
  kind: "strike" | "strong" | "move" | "stun" | "idle" | "raise";
  end: Point;
};
type Route = (
  enemy: Enemy,
) => { target: Player | undefined; path: Point[] } | null;

function direction(from: Point, to: Point): Front["facing"] {
  const dx = to.x - from.x,
    dy = to.y - from.y;
  return Math.abs(dx) >= Math.abs(dy)
    ? dx > 0
      ? "E"
      : "W"
    : dy > 0
      ? "S"
      : "N";
}

// La orientación se fija antes de reservar destinos. Los caídos conservan
// una entrada para que una resurrección no altere la identidad del frente.
export function captureFront(game: Game): Front[] {
  const party = game.players.filter((p) => p.hp > 0 && !p.crossed);
  return game.enemies.map((enemy) => {
    const forced = findEffect(enemy, "taunt")?.sourceId;
    const target =
      party.find((p) => p.id === forced) ??
      party
        .slice()
        .sort(
          (a, b) => distance(enemy, a) - distance(enemy, b) || a.slot - b.slot,
        )[0];
    return { enemyId: enemy.id, facing: direction(enemy, target) };
  });
}

export function rearStrike(game: Game, player: Player, enemy: Enemy) {
  const front = game.plan?.front?.find((item) => item.enemyId === enemy.id);
  return front?.facing === direction(player, enemy);
}

function covered(game: Game, cell: Point) {
  return game.map.walls.some((w) => distance(w, cell) === 1);
}
export function coverPenalty(game: Game, from: Point, to: Point) {
  return game.plan?.front && distance(from, to) > 1 && covered(game, to)
    ? 3
    : 0;
}

export function canBreak(game: Game, player: Player, cell: Point) {
  if (!game.plan?.front || distance(player, cell) > player.stats.range)
    return false;
  // clearPath también muestrea la celda de llegada. Solo se excluye el
  // propio objetivo, de modo que otro muro intermedio sí bloquea el golpe.
  const walls = game.map.walls.filter((w) => !same(w, cell));
  return (
    walls.length < game.map.walls.length &&
    clearPath({ ...game, map: { ...game.map, walls } }, player, cell)
  );
}

export function enemyOrder(game: Game) {
  return game.dungeon?.formation
    ? game.enemies
        .slice()
        .sort(
          (a, b) =>
            Number(enemyRole(a) === "support") -
            Number(enemyRole(b) === "support"),
        )
    : game.enemies;
}

function forecast(
  game: Game,
  enemy: Enemy,
  front: Front,
  route: Route,
  spent: boolean,
): Threat {
  const current = { x: enemy.x, y: enemy.y };
  const idle: Threat = { ...front, targetId: null, kind: "idle", end: current };
  if (spent) return idle;
  const wheel = game.wheel;
  if (wheel?.kind === "dodge" && wheel.enemyId === enemy.id)
    return {
      ...idle,
      targetId: wheel.playerId,
      kind: strongAttack(enemy) ? "strong" : "strike",
    };
  const corpse = raiseTarget(game, enemy);
  if (corpse) return { ...idle, kind: "raise", targetId: corpse.id };
  const path = route(enemy);
  const steps = path ? Math.min(enemySteps(enemy), path.path.length) : 0;
  const end = steps && path ? path.path[steps - 1] : current;
  if (findEffect(enemy, "stun")) return { ...idle, end, kind: "stun" };
  const target = path?.target;
  if (
    target &&
    distance(end, target) <= enemy.range &&
    clearPath(game, end, target)
  )
    return {
      ...front,
      end,
      targetId: target.id,
      kind: strongAttack(enemy) ? "strong" : "strike",
    };
  return steps
    ? { ...idle, end, kind: "move", targetId: target?.id ?? null }
    : idle;
}

// Cada intención es una estimación sobre el tablero visible ahora. La
// resolución vuelve a calcular la ruta tras cada baja o cambio de posición.
export function inspectField(game: Game, route: Route) {
  const front = game.plan?.front;
  if (!front) return undefined;
  const order = enemyOrder(game);
  const current =
    game.wheel?.kind === "dodge"
      ? order.findIndex((e) => e.id === game.wheel!.enemyId)
      : -1;
  const enemies = game.enemies.filter((e) => e.hp > 0);
  const threats = enemies.map((e) =>
    forecast(
      game,
      e,
      front.find((f) => f.enemyId === e.id)!,
      route,
      order.indexOf(e) < current,
    ),
  );
  const cover: Point[] = [];
  const { minX, minY, width, height, walls } = game.map;
  for (let y = minY; y < minY + height; y++)
    for (let x = minX; x < minX + width; x++)
      if (covered(game, { x, y }) && !walls.some((w) => same(w, { x, y })))
        cover.push({ x, y });
  const options = game.players
    .filter((p) => p.hp > 0 && !p.crossed)
    .map((p) => ({
      playerId: p.id,
      walls: walls.filter((w) => canBreak(game, p, w)),
      rear: enemies.filter((e) => rearStrike(game, p, e)).map((e) => e.id),
    }));
  return { threats, cover, rubble: game.dungeon?.broken ?? [], options };
}
