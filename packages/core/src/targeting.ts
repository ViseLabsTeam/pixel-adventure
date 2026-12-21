import type { Enemy, Game, Player, Point } from "./index";

export const distance = (a: Point, b: Point) =>
  Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const same = (a: Point, b: Point) => a.x === b.x && a.y === b.y;
export function clearPath(
  game: { map: { walls: Point[] } },
  a: Point,
  b: Point,
) {
  const steps = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)) * 4;
  for (let i = 1; i < steps; i++) {
    const p = {
      x: Math.round(a.x + ((b.x - a.x) * i) / steps),
      y: Math.round(a.y + ((b.y - a.y) * i) / steps),
    };
    if (game.map.walls.some((w) => same(w, p))) return false;
  }
  return true;
}

function chain(game: Game, first: Enemy, savedOrder?: string[]) {
  const targets = [first];
  while (targets.length < 4) {
    const from = targets[targets.length - 1];
    let best: Enemy | undefined,
      nearest = 3;
    for (const enemy of game.enemies) {
      if (!enemy.hp || targets.some((target) => target.id === enemy.id))
        continue;
      const d = distance(from, enemy);
      // Al recuperar un empate vale el desempate del D20, incluso si
      // cambió el orden de los enemigos en memoria.
      if (
        d > 2 ||
        d > nearest ||
        (d === nearest && enemy.id !== savedOrder?.[targets.length]) ||
        !clearPath(game, from, enemy)
      )
        continue;
      best = enemy;
      nearest = d;
    }
    if (!best) break;
    targets.push(best);
  }
  return {
    targetIds: targets.map((e) => e.id),
    cells: targets.map(({ x, y }) => ({ x, y })),
  };
}

// Muestreo por eje dominante. En una diagonal se conserva la dirección
// elegida y se mide el alcance en pasos horizontales y verticales.
export function ray(game: Game, from: Player, to: Enemy, range: number) {
  const cells: Point[] = [];
  const dx = to.x - from.x,
    dy = to.y - from.y;
  const length = Math.max(Math.abs(dx), Math.abs(dy));
  const { minX, minY, width, height, walls } = game.map;
  for (let i = 1; i <= range; i++) {
    const x = from.x + Math.sign(dx) * Math.round((i * Math.abs(dx)) / length);
    const y = from.y + Math.sign(dy) * Math.round((i * Math.abs(dy)) / length);
    const p = { x, y };
    if (
      x < minX ||
      x >= minX + width ||
      y < minY ||
      y >= minY + height ||
      distance(from, p) > range ||
      walls.some((w) => same(w, p)) ||
      !clearPath(game, cells.at(-1) ?? from, p)
    )
      break;
    cells.push(p);
  }
  return cells;
}

export function ultimateTargets(
  game: Game,
  player: Player,
  enemy: Enemy,
  savedOrder?: string[],
) {
  const invalid = {
    valid: false,
    targetIds: [] as string[],
    cells: [] as Point[],
  };
  const d = distance(player, enemy);
  const range =
    player.classId === "warrior"
      ? 5
      : player.classId === "archer"
        ? 6
        : player.stats.range;
  if (
    player.classId === "paladin" ||
    !enemy.hp ||
    !d ||
    d > range ||
    !clearPath(game, player, enemy)
  )
    return invalid;
  if (
    player.classId === "bard" ||
    player.classId === "druid" ||
    player.classId === "necromancer"
  ) {
    const targets = [enemy];
    if (player.classId === "necromancer")
      targets.push(
        ...game.enemies.filter(
          (other) => other.hp > 0 && distance(other, enemy) === 1,
        ),
      );
    if (player.classId === "bard")
      targets.push(
        ...game.enemies.filter(
          (other) =>
            other.hp > 0 &&
            Math.max(
              Math.abs(other.x - enemy.x),
              Math.abs(other.y - enemy.y),
            ) === 1 &&
            clearPath(game, enemy, other),
        ),
      );
    return {
      valid: true,
      targetIds: targets.map((target) => target.id),
      cells: targets.map(({ x, y }) => ({ x, y })),
    };
  }
  if (player.classId === "mage")
    return { valid: true, ...chain(game, enemy, savedOrder) };
  if (
    player.classId === "warrior" &&
    player.x !== enemy.x &&
    player.y !== enemy.y
  )
    return invalid;
  const cells = ray(game, player, enemy, range);
  if (!cells.some((p) => same(p, enemy))) return invalid;
  const targetIds = [enemy.id];
  for (const cell of cells) {
    const hit = game.enemies.find((e) => e.hp > 0 && same(e, cell));
    if (hit && hit.id !== enemy.id) targetIds.push(hit.id);
  }
  return { valid: true, targetIds, cells };
}

// Entre dados nadie se mueve. Validamos el plan sin sustituir el resultado
// guardado ni tirar dados durante la recuperación.
export function validPendingAttack(game: Game) {
  const pending = game.pendingAttack;
  if (!pending) return true;
  const { actorId, ability, targetId, targetIds, path } = pending;
  const hero = game.players.find((player) => player.id === actorId);
  const first = game.enemies.find((enemy) => enemy.id === targetId);
  if (!hero || actorId !== game.activePlayerId || !first?.hp) return false;
  // Las partidas anteriores solo guardaban targetId en los ataques dirigidos.
  if (!targetIds && !path)
    return (
      ability !== "ultimate" ||
      (hero.classId !== "druid" &&
        hero.classId !== "bard" &&
        hero.classId !== "necromancer")
    );
  if (ability !== "ultimate" || !targetIds || targetIds[0] !== targetId)
    return false;
  if (hero.classId === "paladin") {
    return (
      !path &&
      new Set(targetIds).size === targetIds.length &&
      targetIds.every((id) =>
        game.enemies.some(
          (e) =>
            e.id === id &&
            e.hp > 0 &&
            Math.max(Math.abs(e.x - hero.x), Math.abs(e.y - hero.y)) === 1,
        ),
      )
    );
  }
  if (!path) return false;
  const plan = ultimateTargets(game, hero, first, targetIds);
  return (
    plan.valid &&
    path.length === plan.cells.length &&
    targetIds.length === plan.targetIds.length &&
    targetIds.every((id, i) => id === plan.targetIds[i]) &&
    path.every((cell, i) => same(cell, plan.cells[i]))
  );
}
