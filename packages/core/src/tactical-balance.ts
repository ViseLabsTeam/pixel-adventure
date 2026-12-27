import type { Game, Player } from "./index";

// Ajuste de expedición. No se sobrescriben las estadísticas de progresión
// ni se vuelve a multiplicar el daño al repartirlo con el paladín.
export function strikePower(game: Game, player: Player) {
  const base = player.stats.damageMultiplier ?? 1;
  if (!game.tactical) return base;
  if (player.classId === "mage")
    return base * (game.dungeon?.balance === 2 ? 0.95 : 0.85);
  if (player.classId === "necromancer") return base * 0.85;
  if (player.classId === "archer" || player.classId === "bard")
    return base * 0.9;
  return base;
}

export function incomingStrike(game: Game, player: Player, amount: number) {
  if (!game.tactical) return amount;
  const scale =
    player.classId === "mage" ||
    player.classId === "archer" ||
    player.classId === "necromancer"
      ? 125
      : player.classId === "bard"
        ? 115
        : 100;
  return Math.ceil((amount * scale) / 100);
}
