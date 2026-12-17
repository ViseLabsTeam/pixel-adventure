import type { Game } from "./index";

export function movementTotal(d6: number) {
  return 2 + Math.floor((d6 - 1) / 2);
}

// Los guardados antiguos no registraban cada paso. Solo se puede deducir
// el gasto del saldo antes de que una acción descarte los pasos sobrantes.
export function spentSteps(game: Game) {
  if (game.movementSpent !== undefined) return game.movementSpent;
  if (game.phase !== "MOVEMENT") return 0;
  if (game.movementRoll !== null)
    return Math.max(0, movementTotal(game.movementRoll) - game.movementLeft);
  return game.movementMode === "EXPLORATION"
    ? Math.max(0, 6 - game.movementLeft)
    : 0;
}
