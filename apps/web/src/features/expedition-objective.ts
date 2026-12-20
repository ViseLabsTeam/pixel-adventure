import type { GameView } from "@umbral/protocol";

export function expeditionObjective(game: GameView) {
  if (game.dungeon) {
    const foes = game.enemies.filter((e) => e.hp > 0);
    const room = game.dungeon.room;
    const remaining = foes.length;
    const wave = game.abyss?.wave;
    const goal = !wave
      ? "Despejá la sala"
      : wave % 3 === 0
        ? "Después, descanso"
        : "Próximo jefe en la " + (Math.floor(wave / 5) + 1) * 5;
    return {
      short: game.abyss
        ? "El Abismo Eterno"
        : game.dungeon.finale
          ? "La última apuesta"
          : `Nivel ${game.stage} · Fase ${room}/3`,
      detail: !remaining
        ? game.abyss
          ? "Oleada superada"
          : "Sala superada"
        : room === 3 && foes[0] === game.enemies[0]
          ? `${foes[0].name} · ${foes[0].hp} PV`
          : `${remaining} ${remaining === 1 ? "enemigo" : "enemigos"} · ${goal}`,
    };
  }
  if (game.stage === 2) {
    const boss = game.enemies.find((e) => e.archetypeId === "selene");
    if (!boss) return null;
    const phase = boss.lunarPhase ?? 1;
    return {
      short: `Selene · ${boss.hp} PV`,
      detail:
        phase === 3
          ? "Eclipse · Separá al grupo más de dos casillas"
          : phase === 2
            ? "Luna llena · Evitá quedar junto al blanco"
            : "Nivel 2 · Cruzá el santuario y derrotá a Selene al norte",
    };
  }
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
  if (game.stage === 1) {
    const living = game.players.filter((p) => p.hp > 0);
    return {
      short: `Cruce ${living.filter((p) => p.crossed).length}/${living.length}`,
      detail: "Cada viajero vivo debe cruzar la puerta del Santuario",
    };
  }
  const remaining = game.enemies.filter((enemy) => enemy.hp > 0).length;
  return remaining
    ? {
        short: `Enemigos: ${remaining}`,
        detail: "El Rey cayó. Despejá el patio",
      }
    : { short: "Salida abierta", detail: "Cruzá la Puerta del umbral" };
}
