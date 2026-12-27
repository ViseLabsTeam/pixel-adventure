import type { Enemy, Game, Player, Point, Stats } from "./index";
import { findEffect } from "./status-effects";
import { clearPath, distance } from "./targeting";

export function enemyRole(enemy: Enemy) {
  switch (enemy.archetypeId ?? enemy.id) {
    case "sentinel":
    case "crystal-guardian":
    case "iron-warden":
      return "tank";
    case "snake":
    case "goblin":
    case "moon-specter":
    case "ash-miner":
      return "rogue";
    case "goblin-archer":
    case "abyss-siren":
    case "lava-imp":
      return "ranged";
    case "wisp":
    case "cursed-willow":
    case "ember-smith":
      return "support";
    default:
      return "boss";
  }
}

export function magicAttack(game: Game, enemy: Enemy) {
  const kind = enemy.archetypeId ?? enemy.id;
  return (
    ["wisp", "moon-specter", "abyss-siren", "selene"].includes(kind) ||
    (!!game.dungeon && ["lava-imp", "ember-smith"].includes(kind))
  );
}

const pressure = {
  historia: 1,
  normal: 1,
  dificil: 2,
  descabellado: 3,
  hardcore: 3,
  tontin: 4,
};
const intensity = (game: Game) => pressure[game.dungeon?.challenge ?? "normal"];

export function enemySteps(enemy: Enemy) {
  if (findEffect(enemy, "freeze") || findEffect(enemy, "root")) return 0;
  return Math.max(0, enemy.movement - (findEffect(enemy, "slow") ? 1 : 0));
}

function flanks(game: Game, enemy: Enemy, at: Point, target: Player) {
  return (
    distance(at, target) === 1 &&
    game.enemies.some(
      (ally) =>
        ally !== enemy &&
        ally.hp > 0 &&
        !findEffect(ally, "stun") &&
        ally.x + at.x === 2 * target.x &&
        ally.y + at.y === 2 * target.y,
    )
  );
}

function canBoost(enemy: Enemy) {
  const role = enemyRole(enemy);
  return role !== "boss" && role !== "support";
}

export function inAura(
  game: { map: { walls: Point[] } },
  source: Point,
  unit: Point,
) {
  return distance(source, unit) <= 3 && clearPath(game, source, unit);
}

// Sin estado adicional. Tras una ruleta se usan las mismas posiciones y
// efectos que al abrirla. El aura se pierde al caer o aturdir al emisor.
export function supportBonus(game: Game, enemy: Enemy) {
  if (!game.dungeon?.formation || !enemy.hp || !canBoost(enemy)) return 0;
  return game.enemies.some(
    (ally) =>
      ally.hp > 0 &&
      enemyRole(ally) === "support" &&
      !findEffect(ally, "stun") &&
      inAura(game, ally, enemy),
  )
    ? intensity(game)
    : 0;
}

export function flankBonus(game: Game, enemy: Enemy, target: Player) {
  return game.dungeon?.formation &&
    enemyRole(enemy) === "rogue" &&
    flanks(game, enemy, enemy, target)
    ? 2
    : 0;
}

// El buscador ya filtró la provocación, las paredes y las casillas ocupadas.
// Elegimos un destino de ataque y avanzamos solo los pasos disponibles.
export function tacticalScore(
  game: Game,
  enemy: Enemy,
  targets: Player[],
  stats: (game: Game, player: Player) => Stats,
) {
  const role = enemyRole(enemy);
  const steps = enemySteps(enemy);
  const tier = intensity(game);
  const magic = magicAttack(game, enemy);
  const allies = game.enemies.filter(
    (ally) => ally !== enemy && ally.hp && canBoost(ally),
  );
  const heroes = game.players.filter((p) => p.hp && !p.crossed);
  const priorities = new Map(
    targets.map((p) => {
      const defense = stats(game, p);
      const isolated = !heroes.some(
        (other) => p !== other && distance(p, other) <= 2,
      );
      const wounds = 1 - p.hp / defense.maxHp;
      const armor = magic ? defense.resistance : defense.defense;
      const vulnerable = Math.max(0, 8 - armor);
      return [
        p,
        (tier - 1) * (wounds * 10 + (isolated ? 3 : 0) + vulnerable / 2),
      ];
    }),
  );
  return (at: Point, depth: number, exposed: boolean, target: Player) => {
    // Un golpe este turno prima sobre cualquier plan para la ronda siguiente.
    let score =
      (depth <= steps ? 200 : 0) - depth * 4 + priorities.get(target)!;
    if (exposed) score -= (tier - 1) * 6;
    if (role === "rogue") {
      if (flanks(game, enemy, at, target)) score += 15 + tier;
      else if (at.y !== target.y || at.x < target.x) score += 5;
    } else if (role === "tank") {
      // Interponer el escudo entre el héroe y la retaguardia.
      if (at.x > target.x) score += 5;
      score += 3 * heroes.filter((p) => distance(at, p) === 1).length;
    } else if (enemy.range > 1) {
      const nearest = Math.min(...heroes.map((p) => distance(p, at)));
      score += 7 * Math.min(nearest, enemy.range);
      if (role === "support") {
        const covered = allies.filter((ally) => inAura(game, at, ally));
        score += Math.min(3, covered.length) * 3;
      }
    }
    return score;
  };
}
