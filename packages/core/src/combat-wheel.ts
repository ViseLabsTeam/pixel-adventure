import type { Ability, Dice, Enemy, Game, Player, Stats } from "./index";
import { canCounterattack, evasion } from "./combat";
import { requireRule } from "./rule-error";
import { distance } from "./targeting";

export interface Wheel {
  kind: "attack" | "dodge";
  playerId: string;
  enemyId: string;
  ability: Ability;
  chance: number;
  // Porcentaje de la vuelta reservado dentro del esquive. Solo en defensa.
  counterChance?: number;
  periodMs: number;
  offset: number;
  startsAt: number;
  endsAt: number;
}

// Una ventana por vuelta. El porcentaje mide la fracción verde del círculo,
// no una segunda tirada aleatoria después de acertar.
const periods = [1400, 1100, 900];
// A 810 ms de cerca, el azul del jefe cae en distintos fotogramas en
// vueltas sucesivas incluso a 30 o 60 Hz.
const dodgePeriods = [1100, 960, 880];
const oldPeriods = [1900, 1500, 1150];
const oldDodgePeriods = [1450, 1150, 950];
function dodgePeriod(room: number, player: Player, enemy: Enemy) {
  return dodgePeriods[room - 1] - (distance(player, enemy) === 1 ? 70 : 0);
}
export function legacyAttack(wheel: Wheel, room: number) {
  return wheel.kind === "attack" && wheel.periodMs === oldPeriods[room - 1];
}
export function aimWindow(
  player: Player,
  stats: Stats,
  enemy: Enemy,
  focus: boolean,
  legacy = false,
) {
  const reach = Math.max(0, distance(player, enemy) - 1);
  const wounds = 6 * Math.max(0, 1 - (2 * player.hp) / stats.maxHp);
  const raw = Math.round(
    (legacy ? 28 : 21) +
      2 * (stats.accuracy - evasion(enemy)) -
      3 * reach -
      wounds +
      (focus ? 6 : 0),
  );
  return legacy
    ? Math.min(48, Math.max(12, raw))
    : Math.min(38, Math.max(10, raw));
}
export function dodgeWindow(
  player: Player,
  stats: Stats,
  enemy: Enemy,
  strong: boolean,
) {
  const base = 14 + 1.5 * (evasion(stats) - enemy.accuracy) - (strong ? 4 : 0);
  const ranged = Math.max(11, Math.min(23, Math.round(base)));
  return ranged - (distance(player, enemy) === 1 ? 5 : 0);
}
function counterWindow(
  game: Game,
  player: Player,
  enemy: Enemy,
  counters: ReadonlySet<string>,
  chance: number,
) {
  return canCounterattack(game, player, enemy, counters)
    ? Math.round(chance / 3)
    : 0;
}
export function strongAttack(enemy: Enemy) {
  return (
    ["final-boss", "selene", "varkhul", "host"].includes(
      enemy.archetypeId ?? enemy.id,
    ) && enemy.hp * 2 <= enemy.maxHp
  );
}
export function openWheel(
  game: Game,
  kind: Wheel["kind"],
  player: Player,
  enemy: Enemy,
  ability: Ability,
  chance: number,
  now: number,
  dice: Dice,
  counters?: ReadonlySet<string>,
) {
  const startsAt = now + 750;
  game.wheel = {
    kind,
    playerId: player.id,
    enemyId: enemy.id,
    ability,
    chance,
    ...(kind === "dodge" && {
      counterChance: counterWindow(
        game,
        player,
        enemy,
        counters ?? new Set<string>(),
        chance,
      ),
    }),
    periodMs:
      kind === "dodge"
        ? dodgePeriod(game.dungeon!.room, player, enemy)
        : periods[game.dungeon!.room - 1],
    offset: dice(1000) - 1,
    startsAt,
    endsAt: startsAt + 5500,
  };
}
export type WheelResult = "miss" | "green" | "blue";
export function resolveWheel(
  wheel: Wheel,
  now: number,
  frameMs?: number,
): WheelResult {
  requireRule(
    now >= wheel.startsAt,
    "WHEEL_EARLY",
    "Esperá a que empiece a girar.",
  );
  const { periodMs, startsAt, offset, chance } = wheel;
  if (now >= wheel.endsAt) return "miss";
  const elapsed = now - startsAt;
  // El fotograma es una referencia acotada. No puede cambiar el plazo,
  // el origen, la velocidad ni el tamaño de la franja fijados por el servidor.
  const tolerance = periodMs / 5;
  const frame =
    frameMs === undefined
      ? elapsed
      : Math.min(elapsed + tolerance, Math.max(elapsed - tolerance, frameMs));
  const angle = (frame * 1000 + offset * periodMs) % (periodMs * 1000);
  if (angle >= chance * 10 * periodMs) return "miss";
  // Misma muestra de la aguja para esquivar y responder. Los límites
  // expresados en milésimas evitan redondear los medios puntos de azul.
  if (wheel.kind === "dodge" && wheel.counterChance) {
    const start = (chance - wheel.counterChance) * 5 * periodMs;
    const end = (chance + wheel.counterChance) * 5 * periodMs;
    if (angle >= start && angle < end) return "blue";
  }
  return "green";
}
export function inGreen(wheel: Wheel, now: number, frameMs?: number) {
  return resolveWheel(wheel, now, frameMs) !== "miss";
}

// Dos generaciones anteriores pueden seguir pausadas a mitad de una vuelta.
function legacyDodge(
  w: Wheel,
  room: number,
  player: Player,
  enemy: Enemy,
  stats: Stats,
) {
  if (w.counterChance !== undefined) return false;
  if (w.periodMs === oldPeriods[room - 1])
    return w.chance >= 12 && w.chance <= 48;
  const adjacent = distance(player, enemy) === 1;
  const base =
    19 + 2 * (evasion(stats) - enemy.accuracy) - (strongAttack(enemy) ? 5 : 0);
  return (
    w.periodMs === oldDodgePeriods[room - 1] - (adjacent ? 100 : 0) &&
    w.chance ===
      Math.max(14, Math.min(32, Math.round(base))) - (adjacent ? 6 : 0)
  );
}
export function validateWheel(
  game: Game,
  stats: (game: Game, player: Player) => Stats,
) {
  const w = game.wheel,
    seq = game.enemySequence;
  const check = (ok: unknown) =>
    requireRule(
      !!ok,
      "INCOMPATIBLE_SAVE",
      "La ruleta guardada no corresponde al combate.",
    );
  if (!w) {
    check(!seq);
    return;
  }
  const player = game.players.find((p) => p.id === w.playerId);
  const enemy = game.enemies.find((e) => e.id === w.enemyId);
  check(
    game.dungeon &&
      !game.dungeon.treasure &&
      game.status === "ACTIVE" &&
      !game.pendingAttack &&
      player?.hp &&
      !player.crossed &&
      enemy?.hp &&
      w.playerId === game.activePlayerId &&
      w.endsAt === w.startsAt + 5500,
  );
  if (!player || !enemy || !game.dungeon) return;
  const room = game.dungeon.room;
  if (w.kind === "attack") {
    check(
      !seq &&
        !game.actionUsed &&
        w.counterChance === undefined &&
        (w.periodMs === periods[room - 1] || legacyAttack(w, room)),
    );
  } else {
    const defense = stats(game, player);
    check(
      seq &&
        game.actionUsed &&
        w.ability === (strongAttack(enemy) ? "ultimate" : "basic") &&
        (legacyDodge(w, room, player, enemy, defense) ||
          (w.periodMs === dodgePeriod(room, player, enemy) &&
            w.chance ===
              dodgeWindow(player, defense, enemy, strongAttack(enemy)) &&
            w.counterChance ===
              counterWindow(
                game,
                player,
                enemy,
                new Set(seq.counters),
                w.chance,
              ))),
    );
    if (seq)
      for (const ids of [seq.counters, seq.opportunities])
        check(
          new Set(ids).size === ids.length &&
            ids.every((id) => game.players.some((p) => p.id === id)),
        );
  }
}
