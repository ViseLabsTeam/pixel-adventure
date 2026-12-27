import type { Dice, Enemy, Game } from "./index";
import { addEvent, damagePlayer, statusDamage } from "./combat";
import { requireRule } from "./rule-error";
import { findEffect } from "./status-effects";
import { clearPath, same } from "./targeting";

const eliteNames = {
  vampiric: "Vampírico",
  explosive: "Explosivo",
  berserker: "Berserker",
  armored: "Acorazado",
  necromancer: "Nigromante",
};
export type Elite = keyof typeof eliteNames;
const kinds = Object.keys(eliteNames) as Elite[];
export const minion = (e: Enemy) =>
  !["final-boss", "selene", "varkhul", "host"].includes(e.archetypeId ?? e.id);

// Una tirada al crear la formación. Dos caras sin élite y una por combinación
// válida de enemigo y rasgo. El resultado se guarda, nunca se vuelve a tirar.
export function assignElite(game: Game, dice: Dice) {
  if (
    !game.dungeon ||
    game.status !== "ACTIVE" ||
    game.dungeon.treasure ||
    game.dungeon.finale
  )
    return;
  const candidates = game.enemies.filter(minion);
  if (!candidates.length) return;
  const choices = kinds.filter(
    (kind) => kind !== "necromancer" || candidates.length > 1,
  );
  const sides = candidates.length * choices.length + 2;
  const roll = dice(sides);
  requireRule(
    Number.isInteger(roll) && roll >= 1 && roll <= sides,
    "INVALID_ROLL",
    "La tirada de élite no es válida.",
  );
  if (roll === 1 || roll === sides) return;
  const enemy = candidates[Math.floor((roll - 2) / choices.length)];
  enemy.elite = choices[(roll - 2) % choices.length];
  addEvent(
    game,
    "ELITE",
    enemy.name + " · Élite " + eliteNames[enemy.elite],
    undefined,
    { targetId: enemy.id },
  );
}

export function assertEliteState(game: Game) {
  const special = game.enemies.filter((e) => e.elite !== undefined);
  const revived = game.enemies.filter((e) => e.revived !== undefined);
  const allowed = !!game.dungeon && game.status !== "LOBBY";
  const elite = special[0];
  const valid =
    !special.length ||
    (allowed &&
      !game.dungeon?.finale &&
      special.length === 1 &&
      minion(elite) &&
      Object.hasOwn(eliteNames, elite.elite!) &&
      (elite.elite !== "necromancer" ||
        game.enemies.filter(minion).length > 1));
  const resurrection =
    !revived.length ||
    (elite?.elite === "necromancer" &&
      revived.length === 1 &&
      revived[0].revived === true &&
      !revived[0].elite &&
      minion(revived[0]) &&
      revived[0].hp <= Math.ceil(revived[0].maxHp / 3));
  const shield = game.players.every(
    (p) =>
      p.comboShield === undefined ||
      (allowed &&
        p.hp > 0 &&
        Number.isInteger(p.comboShield) &&
        p.comboShield > 0 &&
        p.comboShield <= 8 &&
        ((game.tactical && game.players.length > 1) ||
          ["paladin", "bard"].every((id) =>
            game.players.some((player) => player.classId === id),
          ))),
  );
  requireRule(
    valid && resurrection && shield,
    "INCOMPATIBLE_SAVE",
    "Élite o escudo de grupo incompatible.",
  );
}

export function rageBonus(enemy: Enemy) {
  return enemy.elite === "berserker"
    ? Math.floor((4 * (enemy.maxHp - enemy.hp)) / enemy.maxHp) * 2
    : 0;
}

export function drainLife(game: Game, enemy: Enemy, damage: number) {
  if (enemy.elite !== "vampiric" || !enemy.hp) return;
  const amount = Math.min(enemy.maxHp - enemy.hp, Math.ceil(damage / 2));
  if (amount <= 0) return;
  enemy.hp += amount;
  addEvent(
    game,
    "LIFE_DRAIN",
    enemy.name + " roba " + amount + " de vida.",
    undefined,
    { actorId: enemy.id, targetId: enemy.id, amount },
  );
}

export function detonateElite(game: Game, enemy: Enemy) {
  if (enemy.elite !== "explosive" || enemy.hp) return;
  addEvent(game, "DETONATE", enemy.name + " estalla al caer.", undefined, {
    actorId: enemy.id,
  });
  for (const p of game.players) {
    if (
      !p.hp ||
      Math.max(Math.abs(p.x - enemy.x), Math.abs(p.y - enemy.y)) > 1 ||
      !clearPath(game, enemy, p)
    )
      continue;
    statusDamage(
      game,
      p,
      "Explosión",
      damagePlayer(p, 6, game, {
        actorId: enemy.id,
        kind: "Explosión",
      }),
      enemy.id,
    );
    if (
      !p.hp &&
      (game.dungeon?.challenge === "hardcore" ||
        game.dungeon?.challenge === "tontin")
    )
      break;
  }
}

// El propio aliado conserva la marca al volver a caer. No se crea otro id,
// no vuelve a contar como baja y la resurrección reemplaza el ataque.
export function raiseTarget(game: Game, enemy: Enemy) {
  if (
    enemy.elite !== "necromancer" ||
    findEffect(enemy, "stun") ||
    game.enemies.some((e) => e.revived)
  )
    return undefined;
  return game.enemies.find(
    (e) =>
      !e.hp &&
      minion(e) &&
      !e.bound &&
      !e.elite &&
      ![...game.enemies, ...game.players].some(
        (other) => other.hp && same(e, other),
      ),
  );
}
export function raiseMinion(game: Game, enemy: Enemy) {
  const corpse = raiseTarget(game, enemy);
  if (!corpse) return false;
  corpse.revived = true;
  corpse.hp = Math.ceil(corpse.maxHp / 3);
  addEvent(
    game,
    "RAISE_MINION",
    enemy.name + " devuelve a la batalla a " + corpse.name + ".",
    undefined,
    { actorId: enemy.id, targetId: corpse.id, amount: corpse.hp },
  );
  return true;
}
