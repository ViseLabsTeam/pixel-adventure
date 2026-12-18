import type { GameView, PlayerView } from "@umbral/protocol";

export function travelerName(
  player: Pick<PlayerView, "slot" | "name">,
  count: number,
  compact = false,
) {
  if (count <= 4) return player.name;
  const name = compact
    ? Array.from(player.name).slice(0, 6).join("")
    : player.name;
  return `J${player.slot + 1} · ${name}`;
}

export function turnSeconds(
  game: Pick<GameView, "turnDeadlineAt" | "turnRemainingMs" | "serverNow">,
  elapsed = 0,
) {
  const ms =
    game.turnDeadlineAt === null
      ? game.turnRemainingMs
      : game.turnDeadlineAt - game.serverNow - elapsed;
  return Math.max(0, Math.ceil(ms / 1000));
}
