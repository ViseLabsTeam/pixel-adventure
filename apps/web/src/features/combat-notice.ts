import type { GameView } from "@umbral/protocol";

// The controller has room for one message. A counter also explains the dodge
// that triggered it, even when other enemies act later in the same phase.
export function combatNotice(
  game: Pick<GameView, "events" | "id" | "revision">,
  playerId: string,
) {
  const prefix = `${game.id}:${game.revision}:`;
  let notice = "";
  for (const e of game.events) {
    if (!e.id.startsWith(prefix)) continue;
    if (e.kind === "TRAP" && e.targetId === playerId)
      return `¡Trampa! −${e.amount ?? 0} PV`;
    if (e.kind === "REVIVE" && e.amount && e.targetId === playerId)
      return `¡Volviste! · +${e.amount} PV`;
    if (e.kind === "REVIVE" && e.amount && e.actorId === playerId)
      return `Aliado en pie · +${e.amount} PV`;
    if (e.kind === "LEVEL_UP" && e.actorId === playerId)
      return `¡Subiste al nivel ${e.amount}! Abrí Nivel para elegir talentos.`;
    if (e.kind === "XP_GAINED" && !notice) notice = e.text;
    if (e.kind === "TALENT_LEARNED" && e.actorId === playerId) return e.text;
    if (e.kind === "ATTACK_D20" && e.surprise && e.actorId === playerId)
      notice = `Sorpresa ×1,50 · ${e.amount ?? 0} de daño total`;
    if (e.kind === "COUNTER" && e.actorId === playerId)
      return `Esquivaste · Contraataque automático · ${e.amount ?? 0} de daño`;
    if (e.kind === "MISS" && e.targetId === playerId && e.outcome === "dodge")
      notice = "Esquivaste el ataque";
    if (
      e.kind === "ENEMY" &&
      e.targetId === playerId &&
      e.outcome === "critical"
    )
      notice = `Recibiste un crítico · ${e.amount ?? 0} de daño`;
    if (
      e.kind === "ATTACK_MISS_ROLL" &&
      e.actorId === playerId &&
      e.outcome === "dodge"
    )
      notice = "El enemigo esquivó tu ataque";
    if (
      e.kind === "ATTACK_D6" &&
      e.actorId === playerId &&
      e.outcome === "critical"
    )
      notice = `¡Crítico! · ${e.amount ?? 0} de daño total`;
  }
  return notice;
}
