import type { Ability, Enemy, Game, Player, Point } from "./index";
import { addEvent, damageEnemy, damagePlayer, royalProtection } from "./combat";
import { applyEffect, findEffect } from "./status-effects";
import { clearPath, distance, same } from "./targeting";
import { suddenDeath } from "./dungeon";
import { coverPenalty, rearStrike } from "./battlefield";
import { minion } from "./elites";

// Estas bonificaciones comparten el mismo cálculo de daño que el resto
// de las piezas de equipo. No conceden un segundo ataque ni otro D6.
function element(player: Player, ability: Ability, enemy: Enemy) {
  const fire =
    (player.classId === "mage" && ability === "basic") ||
    (player.classId === "warrior" && ability === "ultimate");
  if (!fire && player.classId !== "mage") return 0;
  const id = enemy.archetypeId ?? enemy.id;
  if (!fire && ability === "ultimate") {
    if (["sentinel", "crystal-guardian", "iron-warden"].includes(id)) return 3;
    return id === "moon-specter" ? -3 : 0;
  }
  if (["lava-imp", "ember-smith", "varkhul"].includes(id)) return fire ? -3 : 3;
  if (["moon-specter", "cursed-willow"].includes(id)) return fire ? 3 : -3;
  return 0;
}

export function tacticalDamage(
  game: Game,
  player: Player,
  enemy: Enemy,
  ability: Ability,
) {
  if (!game.dungeon) return 0;
  const rear = rearStrike(game, player, enemy);
  const cover = coverPenalty(game, player, enemy);
  const flank =
    !rear &&
    distance(player, enemy) === 1 &&
    game.players.some(
      (p) =>
        p.hp > 0 &&
        !p.crossed &&
        p.x === 2 * enemy.x - player.x &&
        p.y === 2 * enemy.y - player.y,
    );
  const cooperation = enemy.effects?.some(
    (effect) =>
      (effect.kind === "taunt" || effect.kind === "freeze") &&
      effect.sourceId !== player.id,
  );
  const affinity = element(player, ability, enemy);
  const protection = royalProtection(game, enemy);
  const veil =
    game.dungeon.variant === "veil" &&
    !minion(enemy) &&
    distance(player, enemy) > 1
      ? 3
      : 0;
  const reasons: string[] = [];
  if (rear) reasons.push("Espalda +4");
  if (flank) reasons.push("Flanqueo +3");
  if (cover) reasons.push("Cobertura −3");
  if (cooperation) reasons.push("Sinergia +2");
  if (affinity) reasons.push(affinity > 0 ? "Debilidad +3" : "Resistencia −3");
  if (protection) reasons.push(`Guardia real −${protection}`);
  if (veil) reasons.push("Velo de ceniza −3");
  if (reasons.length)
    addEvent(
      game,
      "TACTICS",
      enemy.name + " · " + reasons.join(" · "),
      undefined,
      { actorId: player.id, targetId: enemy.id, ability },
    );
  return (
    (rear ? 4 : flank ? 3 : 0) +
    (cooperation ? 2 : 0) +
    affinity -
    protection -
    veil -
    cover
  );
}

// La brujería dura solo esta fase. Capturamos al lanzador antes de que
// expire su aturdimiento y consultamos su vida al atacar cada escolta.
export function castRoyalHex(game: Game) {
  if (game.stage !== 1 || game.dungeon?.room !== 3) return;
  const king = game.enemies.find((e) => e.id === "final-boss");
  if (
    !king?.hp ||
    findEffect(king, "stun") ||
    !game.enemies.some((e) => e !== king && e.hp > 0)
  )
    return;
  const bonus = 2;
  addEvent(
    game,
    "BOSS_POWER",
    `Brujería real · La escolta gana +${bonus} de daño en sus ataques esta fase.`,
    undefined,
    { actorId: king.id },
  );
  return { king, bonus };
}

// Una única reacción por héroe al entrar en alcance, independiente
// del contraataque por esquiva y sin consumir acción ni recurso.
export function intercept(
  game: Game,
  enemy: Enemy,
  from: Point,
  used: Set<string>,
) {
  if (!game.dungeon) return;
  for (const player of game.players) {
    if (!enemy.hp) return;
    if (
      !player.hp ||
      player.crossed ||
      used.has(player.id) ||
      (player.classId !== "warrior" && player.classId !== "paladin") ||
      distance(player, from) <= 1 ||
      distance(player, enemy) !== 1
    )
      continue;
    used.add(player.id);
    const amount = damageEnemy(
      player,
      enemy,
      enemy.elite === "armored" ? 1 : 3,
      game,
      { kind: "Intercepción" },
    );
    addEvent(
      game,
      "OPPORTUNITY",
      `${player.name} intercepta a ${enemy.name} y causa ${amount} de daño.`,
      undefined,
      { actorId: player.id, targetId: enemy.id, amount, ability: "basic" },
    );
  }
}

// El patrón depende de la ronda y de la posición del enemigo al inicio
// de su fase. Perder vida no cambia las casillas ya anunciadas.
function marks(enemy: Enemy, point: Point, round: number) {
  const dx = Math.abs(point.x - enemy.x);
  const dy = Math.abs(point.y - enemy.y);
  const even = round % 2 === 0;
  const radius = dx + dy;
  if (!radius) return false;
  switch (enemy.archetypeId ?? enemy.id) {
    case "final-boss":
      return even
        ? dx === dy && dx <= 2
        : (dx === 0 || dy === 0) && radius <= 3;
    case "selene":
      return radius === (even ? 2 : 3);
    case "varkhul":
      return even ? dy === 1 && dx <= 3 : dx === 1 && dy <= 3;
    case "host":
      return radius <= 4 && radius % 2 === (even ? 1 : 0);
    default:
      return enemy.range > 1 ? radius === enemy.range : radius === 1;
  }
}

function forecasts(game: Game) {
  if (!game.dungeon || game.dungeon.treasure || game.status !== "ACTIVE")
    return [];
  const { minX, minY, width, height, walls } = game.map;
  const threats: { enemy: Enemy; point: Point }[] = [];
  for (const enemy of game.enemies) {
    if (!enemy.hp || findEffect(enemy, "stun")) continue;
    for (let y = minY; y < minY + height; y++) {
      for (let x = minX; x < minX + width; x++) {
        const point = { x, y };
        if (
          marks(enemy, point, game.round) &&
          !walls.some((w) => same(w, point)) &&
          clearPath(game, enemy, point) &&
          !threats.some((t) => same(t.point, point))
        )
          threats.push({ enemy, point });
      }
    }
  }
  return threats;
}

export function dangerTiles(game: Game): Point[] {
  return forecasts(game).map((t) => t.point);
}

function surge(game: Game, enemy: Enemy, target: Player) {
  const id = enemy.archetypeId ?? enemy.id;
  if (id === "final-boss" && game.round % 2 === 0) {
    applyEffect(target, "root", enemy.id);
    return "Quebranto inmoviliza a " + target.name + ".";
  }
  if (id === "selene" && applyEffect(target, "poison", enemy.id))
    return "Marea sombría envenena a " + target.name + ".";
  if (id === "varkhul") {
    const loss = Math.min(50, target.resource);
    target.resource -= loss;
    if (loss)
      return `Ceniza voraz consume ${loss} de recurso de ${target.name}.`;
  }
}

// Se resuelve la misma lista que se proyecta al tablero, antes de
// desplazamientos y tirones. Una superposición solo impacta una vez.
export function resolveHazards(game: Game) {
  // La curación de una marca no cambia la fase de las demás en esta tanda.
  const empoweredAtStart = new Set(
    game.enemies.filter((e) => e.hp * 2 <= e.maxHp),
  );
  for (const { enemy, point } of forecasts(game)) {
    const target = game.players.find(
      (p) => p.hp > 0 && !p.crossed && same(p, point),
    );
    if (!target) continue;
    const boss = game.dungeon?.room === 3 && !minion(enemy);
    const empowered = boss && empoweredAtStart.has(enemy);
    const hp = target.hp;
    const markDamage =
      (empowered ? 5 : boss ? 4 : 2) +
      (boss && game.dungeon?.variant === "ruin" ? 3 : 0);
    const amount = damagePlayer(target, markDamage, game, {
      kind: "Marca de área",
      actorId: enemy.id,
    });
    const detail = { actorId: enemy.id, targetId: target.id };
    addEvent(
      game,
      "HAZARD",
      `${enemy.name} golpea la casilla de ${target.name} por ${amount} de daño.`,
      undefined,
      { ...detail, amount },
    );
    if (empowered && enemy.archetypeId === "host" && hp > target.hp) {
      const stolen = Math.min(hp - target.hp, enemy.maxHp - enemy.hp);
      enemy.hp += stolen;
      addEvent(
        game,
        "BOSS_POWER",
        `Deuda de sangre · El Anfitrión recupera ${stolen} PV.`,
        undefined,
        detail,
      );
    }
    if (!target.hp && suddenDeath(game)) return;
    if (empowered && target.hp) {
      const effect = surge(game, enemy, target);
      if (effect) addEvent(game, "BOSS_POWER", effect, undefined, detail);
    }
  }
}
