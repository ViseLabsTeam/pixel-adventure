import type { Dice, Game } from "./index";
import { addEvent } from "./combat";
import { minion } from "./elites";
import { requireRule } from "./rule-error";

const variants = ["veil", "ruin", "fury"] as const;
export type BossVariant = (typeof variants)[number];
const names = {
  veil: "Velo de ceniza",
  ruin: "Runa de ruina",
  fury: "Furia carmesí",
};

export function validBossVariant(game: Game) {
  const d = game.dungeon;
  return (
    d?.variant === undefined ||
    (!!game.tactical &&
      !game.labDamage &&
      d.formation === 2 &&
      d.room === 3 &&
      !d.treasure &&
      game.status !== "LOBBY" &&
      variants.includes(d.variant))
  );
}

// Se llama al abrir una nueva sala, nunca al cargarla ni al cambiar de fase.
export function assignBossVariant(game: Game, dice: Dice) {
  const d = game.dungeon;
  if (
    !game.tactical ||
    game.labDamage ||
    game.status !== "ACTIVE" ||
    d?.room !== 3 ||
    d.formation !== 2 ||
    d.treasure ||
    d.variant !== undefined
  )
    return;
  const boss = game.enemies.find((e) => e.hp > 0 && !minion(e));
  if (!boss) return;
  const roll = dice(variants.length);
  requireRule(
    Number.isInteger(roll) && roll >= 1 && roll <= variants.length,
    "INVALID_ROLL",
    "La tirada de variante del jefe no es válida.",
  );
  d.variant = variants[roll - 1];
  addEvent(
    game,
    "BOSS_VARIANT",
    boss.name + " · " + names[d.variant],
    undefined,
    { actorId: boss.id },
  );
}

export function furyBonus(game: Game) {
  return game.dungeon?.variant === "fury" ? 3 : 0;
}
