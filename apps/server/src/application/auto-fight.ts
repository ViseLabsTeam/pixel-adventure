import {
  attackPreview,
  clearPath,
  createLab,
  distance,
  enemyRole,
  planView,
  RuleError,
  runLab,
  ultimatePreview,
  type BattleOrder,
  type ClassId,
  type Enemy,
  type Game,
  type LabCommands,
  type LabRolls,
  type Player,
  type Point,
} from "@umbral/core";
import { prototype } from "@umbral/content/prototype";
import type { LabConfig, LabTeam } from "@umbral/protocol";
import { labGenerator } from "./combat-lab.js";

export type FightResult = {
  outcome: "won" | "lost" | "limit";
  rounds: number;
  heroes: {
    classId: ClassId;
    dealt: number;
    taken: number;
    survived: boolean;
  }[];
};

const standing = (player: Player) => player.hp > 0 && !player.crossed;
const adjacent = (a: Point, b: Point) =>
  Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) === 1;

// La IA solo usa los destinos que vería el viajero. Los empates respetan
// el orden del tablero y no consumen tiradas de la simulación.
function positionOrders(game: Game) {
  const reserved: Point[] = [];
  const fallen = game.players.filter((p) => !p.hp && !p.crossed);
  const foes = game.enemies.filter((e) => e.hp);
  const helped = new Set<Player>();
  return game.players.filter(standing).map((hero) => {
    let best: Point = hero;
    let score = -Infinity;
    let rescue: Player | undefined;
    for (const cell of planView(game, hero.id)!.options) {
      if (reserved.some((p) => !distance(p, cell))) continue;
      let nearest = Infinity;
      let reachable = 0;
      let surrounding = 0;
      for (const foe of foes) {
        const d = distance(cell, foe);
        nearest = Math.min(nearest, d);
        if (d <= hero.stats.range && clearPath(game, cell, foe)) reachable++;
        if (adjacent(cell, foe)) surrounding++;
      }
      const ally = fallen.find(
        (p) => !helped.has(p) && distance(cell, p) === 1,
      );
      // Priorizar el auxilio y el alcance. Dejar espacio al tirador, situar al
      // paladín junto a sus aliados y evitar mover la arquera si ya puede tirar.
      const stay = !distance(hero, cell);
      const value =
        (ally ? 200 : 0) +
        (reachable ? 100 + Math.min(reachable, 3) : -5 * nearest) +
        (hero.stats.range > 1 && reachable ? nearest * 3 : 0) +
        (hero.classId === "archer" && stay && reachable ? 10 : 0) +
        (hero.classId === "paladin"
          ? Math.min(surrounding, 3) +
            3 * reserved.filter((p) => distance(cell, p) === 1).length
          : 0) +
        (stay ? 1 : 0);
      if (value > score) {
        best = cell;
        score = value;
        rescue = ally;
      }
    }
    if (rescue) helped.add(rescue);
    reserved.push(best);
    return { playerId: hero.id, x: best.x, y: best.y };
  });
}

function canRaise(game: Game, hero: Player, ally: Player) {
  if (ally.hp || ally.crossed || distance(hero, ally) > 1) return false;
  // Si el caído quedó debajo de otra unidad, el motor exige lugar al lado.
  const { x, y } = hero;
  return [
    { x: x + 1, y },
    { x: x - 1, y },
    { x, y: y + 1 },
    { x, y: y - 1 },
  ].some(
    (cell) =>
      cell.x >= 0 &&
      cell.y >= 0 &&
      cell.x < game.map.width &&
      cell.y < game.map.height &&
      !game.map.walls.some((wall) => !distance(wall, cell)) &&
      !game.players.some((p) => p.hp && !distance(p, cell)) &&
      !game.enemies.some((e) => e.hp && !distance(e, cell)),
  );
}

function strike(game: Game, hero: Player, foes: Enemy[]): BattleOrder {
  const { specialCost, ultimateCost } = prototype.resource;
  const paladin = hero.classId === "paladin";
  const ultimate = hero.resource >= ultimateCost;
  if (paladin && ultimate && foes.some((e) => adjacent(hero, e)))
    return { kind: "paladin", ability: "ultimate" };

  let target: Enemy | undefined;
  let sweep: Enemy | undefined;
  let count = 0;
  for (const foe of foes) {
    if (!target && attackPreview(game, hero, foe).valid) target = foe;
    if (ultimate && !paladin) {
      const preview = ultimatePreview(game, hero, foe);
      if (preview.valid && preview.targetIds.length > count) {
        count = preview.targetIds.length;
        sweep = foe;
      }
    }
  }
  if (sweep) return { kind: "attack", ability: "ultimate", targetId: sweep.id };
  const special = hero.resource >= specialCost;
  if (
    paladin &&
    special &&
    (!target ||
      game.players.some(
        (p) =>
          standing(p) &&
          p !== hero &&
          distance(p, hero) === 1 &&
          p.hp * 2 <= p.stats.maxHp,
      ))
  )
    return { kind: "paladin", ability: "special" };
  if (!target) return { kind: "pass" };
  const healing =
    hero.classId === "druid" &&
    game.players.some((p) => standing(p) && p.stats.maxHp - p.hp >= 4);
  return {
    kind: "attack",
    targetId: target.id,
    ability: special && !paladin && !healing ? "special" : "basic",
  };
}

function attackOrders(game: Game) {
  const rescued = new Set<Player>();
  const priority = (e: Enemy) => e.hp - (enemyRole(e) === "support" ? 6 : 0);
  const foes = game.enemies
    .filter((e) => e.hp)
    .sort((a, b) => priority(a) - priority(b));
  return game.players.filter(standing).map((hero) => {
    const ally = game.players.find(
      (p) => !rescued.has(p) && canRaise(game, hero, p),
    );
    if (ally) rescued.add(ally);
    const order: BattleOrder = ally
      ? { kind: "revive", targetId: ally.id }
      : strike(game, hero, foes);
    return { playerId: hero.id, order };
  });
}

export function fight(
  config: LabConfig,
  team: LabTeam,
  seed: number,
  mode: "random" | "hit",
): FightResult {
  if (config.heroes.length !== team.length)
    throw new RuleError("INVALID_SETUP", "Falta una clase para cada posición.");
  const { dice } = labGenerator(seed);
  const heroes = config.heroes.map((h, i) => ({
    ...h,
    classId: team[i].classId,
  }));
  let game = createLab({ ...config, heroes }, prototype, dice);
  const result = game.players.map((p, index) => {
    const adjust = team[index];
    if (adjust.damage !== 0)
      p.stats.damageMultiplier =
        (p.stats.damageMultiplier ?? 1) * ((100 + adjust.damage) / 100);
    p.stats.defense = Math.max(0, p.stats.defense + adjust.armor);
    p.stats.resistance = Math.max(0, p.stats.resistance + adjust.resistance);
    p.stats.accuracy = Math.max(0, p.stats.accuracy + adjust.accuracy);
    return { classId: p.classId, dealt: 0, taken: 0, survived: true };
  });
  const rolls: LabRolls = {
    attack: mode,
    defense: mode === "hit" ? "take" : "random",
    d20: 0,
    d6: 0,
  };
  // Acumular por etapa para incluir trampas, estados, escudos y excesos,
  // independientemente de las curaciones y de los aumentos de nivel.
  function advance(commands: LabCommands) {
    game = runLab(game, commands, rolls, prototype, dice);
    for (const hit of game.labDamage ?? []) {
      const damage = hit.before - hit.after;
      const victim = result.find((r) => r.classId === hit.targetId);
      if (victim) victim.taken += damage;
      else {
        const source = result.find((r) => r.classId === hit.actorId);
        if (source) source.dealt += damage;
      }
    }
  }
  let rounds = 0;
  while (game.status === "ACTIVE" && rounds < 25) {
    rounds++;
    advance(positionOrders(game));
    if (game.status === "ACTIVE") advance(attackOrders(game));
  }
  result.forEach((r, i) => (r.survived = game.players[i].hp > 0));
  return {
    outcome:
      game.status === "WON" ? "won" : game.status === "LOST" ? "lost" : "limit",
    rounds,
    heroes: result,
  };
}
