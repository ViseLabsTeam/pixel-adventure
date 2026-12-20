import type { PlayerView } from "@umbral/protocol";
type Stats = NonNullable<PlayerView["battleStats"]>;
export const columns = [
  ["damageDealt", "Daño infligido", "Filo del grupo"],
  ["damageTaken", "Daño recibido", "En primera línea"],
  ["healing", "PV curados", "Manos de luz"],
  ["kills", "Bajas", "Cazador"],
  ["criticals", "Críticos", "Golpe certero"],
  ["dodges", "Esquives", "Intocable"],
  ["equipmentFound", "Piezas", "Coleccionista"],
  ["counters", "Contraataques", "Hoja del retorno"],
  ["revives", "Rescates", "Guardián de vidas"],
  ["wallsBroken", "Muros rotos", "Maestro de asedio"],
] as const;

// Las medallas reconocen hitos personales incluso cuando otro viajero
// lidera la misma categoría. No son objetos ni modifican la puntuación.
export const medals = [
  {
    key: "revives",
    goal: 1,
    title: "Luz del umbral",
    label: "Rescates",
    seal: "cross",
  },
  {
    key: "counters",
    goal: 2,
    title: "Acero del desquite",
    label: "Contraataques",
    seal: "sword",
  },
  {
    key: "wallsBroken",
    goal: 1,
    title: "Abrecaminos",
    label: "Muros rotos",
    seal: "tower",
  },
  {
    key: "healing",
    goal: 20,
    title: "Bálsamo de plata",
    label: "PV curados",
    seal: "cross",
  },
  {
    key: "dodges",
    goal: 5,
    title: "Paso de sombra",
    label: "Esquives",
    seal: "moon",
  },
  {
    key: "criticals",
    goal: 3,
    title: "Golpe de fortuna",
    label: "Críticos",
    seal: "star",
  },
  {
    key: "kills",
    goal: 5,
    title: "Azote de la mazmorra",
    label: "Bajas",
    seal: "sword",
  },
  {
    key: "damageDealt",
    goal: 100,
    title: "Furia de dragón",
    label: "Daño infligido",
    seal: "flame",
  },
  {
    key: "damageTaken",
    goal: 60,
    title: "Muralla de hierro",
    label: "Daño recibido",
    seal: "tower",
  },
  {
    key: "equipmentFound",
    goal: 6,
    title: "Llave del tesoro",
    label: "Piezas",
    seal: "star",
  },
] as const;

function earnedMedals(stats?: Stats) {
  return medals.flatMap((medal) => {
    const value = stats?.[medal.key] ?? 0;
    return value >= medal.goal ? [{ ...medal, value }] : [];
  });
}

export function statValue(stats: Stats | undefined, key: keyof Stats) {
  return stats?.[key] ?? (key === "dodges" && stats ? 0 : "—");
}
export function expeditionResults(
  players: Pick<PlayerView, "battleStats" | "id" | "name">[],
) {
  const totals: Stats = {
    damageDealt: 0,
    damageTaken: 0,
    healing: 0,
    kills: 0,
    criticals: 0,
    dodges: 0,
    equipmentFound: 0,
  };
  const honors: Record<string, string[]> = {};
  const awards = players
    .map((p) => ({
      id: p.id,
      name: p.name,
      earned: earnedMedals(p.battleStats),
    }))
    .filter((p) => p.earned.length);
  const complete = players.every((p) => !!p.battleStats);
  const scores = players.map(({ battleStats: s, id }) => {
    honors[id] = [];
    if (!s) return 0;
    for (const [key] of columns)
      if (s[key] !== undefined) totals[key] = (totals[key] ?? 0) + s[key];
    return (
      s.damageDealt +
      (s.healing ?? 0) * 2 +
      (s.dodges ?? 0) * 2 +
      s.kills * 5 +
      (s.criticals ?? 0) * 3
    );
  });
  for (const [key, , name] of columns) {
    if (!complete) break;
    if (
      (key === "counters" || key === "wallsBroken" || key === "revives") &&
      players.some((p) => p.battleStats?.[key] === undefined)
    ) {
      delete totals[key];
      continue;
    }
    const highest = Math.max(...players.map((p) => p.battleStats?.[key] ?? 0));
    const winners = players.filter((p) => p.battleStats?.[key] === highest);
    if (highest > 0) for (const p of winners) honors[p.id].push(name);
  }
  const high = Math.max(...scores);
  return {
    totals,
    honors,
    awards,
    leaders: players.filter(
      (_, i) => complete && high > 0 && scores[i] === high,
    ),
  };
}
