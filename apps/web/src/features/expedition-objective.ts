import type { GameView } from "@umbral/protocol";

export function expeditionObjective(game: GameView) {
  const pillars = game.interactables.filter(
    (object) => object.kind === "pillar",
  );
  if (!pillars.length) return null;
  const boss = game.enemies.find((enemy) => enemy.archetypeId === "final-boss");
  if (!boss) {
    const count = pillars.filter((pillar) => pillar.used).length;
    return {
      short: `Pilares ${count}/${pillars.length}`,
      detail: "Activá los pilares para invocar al Rey de los Goblins",
    };
  }
  if (boss.hp > 0)
    return { short: `Rey · ${boss.hp} PV`, detail: `Derrotá al ${boss.name}` };
  const remaining = game.enemies.filter((enemy) => enemy.hp > 0).length;
  return remaining
    ? {
        short: `Enemigos: ${remaining}`,
        detail: "El Rey cayó. Despejá el patio",
      }
    : { short: "Salida abierta", detail: "Cruzá la Puerta del umbral" };
}
