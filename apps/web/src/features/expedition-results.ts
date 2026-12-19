import type { PlayerView } from "@umbral/protocol";
type Totals = Required<NonNullable<PlayerView["battleStats"]>>;
export const columns = [
  ["damageDealt", "Daño infligido", "Filo del grupo"],
  ["damageTaken", "Daño recibido", "En primera línea"],
  ["healing", "PV curados", "Manos de luz"],
  ["kills", "Bajas", "Cazador"],
  ["criticals", "Críticos", "Golpe certero"],
  ["dodges", "Esquives", "Intocable"],
  ["equipmentFound", "Piezas", "Coleccionista"],
] as const;
export function expeditionResults(
  players: Pick<PlayerView, "battleStats" | "id" | "name">[],
) {
  const totals: Totals = {
    damageDealt: 0,
    damageTaken: 0,
    healing: 0,
    kills: 0,
    criticals: 0,
    dodges: 0,
    equipmentFound: 0,
  };
  const honors: Record<string, string[]> = {};
  const scores = players.map(({ battleStats: s, id }) => {
    honors[id] = [];
    if (!s) return 0;
    for (const [key] of columns) totals[key] += s[key] ?? 0;
    return (
      s.damageDealt +
      (s.healing ?? 0) * 2 +
      (s.dodges ?? 0) * 2 +
      s.kills * 5 +
      (s.criticals ?? 0) * 3
    );
  });
  for (const [key, , name] of columns) {
    const highest = Math.max(...players.map((p) => p.battleStats?.[key] ?? 0));
    const winners = players.filter((p) => p.battleStats?.[key] === highest);
    if (highest > 0 && winners.length < players.length)
      for (const p of winners) honors[p.id].push(name);
  }
  const high = Math.max(...scores);
  return {
    totals,
    honors,
    leaders: players.filter((_, i) => high > 0 && scores[i] === high),
  };
}
