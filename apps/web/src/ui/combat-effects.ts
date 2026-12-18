import type { EnemyView, PlayerView } from "@umbral/protocol";

export type Combatant = EnemyView | PlayerView;
type Kind = NonNullable<Combatant["effects"]>[number]["kind"] | "ward";
type EffectSymbol = {
  name: string;
  color: string;
  path: string;
  detail: string;
};

// A shared 20 × 20 outline for the board and the handheld controls.
export const effectSymbols: Record<Kind, EffectSymbol> = {
  root: {
    name: "Raíces",
    color: "#b7df78",
    path: "M10 2V11L5 15V19M10 11L15 15V19M10 7L5 4H2L5 8L10 9M10 7L16 3H19L16 8L10 9M10 11V18",
    detail: "Impide moverse. Permite atacar.",
  },
  burn: {
    name: "Quemadura",
    color: "#ff9969",
    path: "M9 2Q10 7 5 10L4 7Q-1 18 10 18Q21 18 15 6L13 9Q13 4 9 2ZM10 13L8 17",
    detail: "Recibe 3 de daño por fase enemiga.",
  },
  blaze: {
    name: "Quemadura intensa",
    color: "#ff7653",
    path: "M6 3L8 8L11 1L15 10L17 6Q21 18 10 18Q0 18 3 9L5 11ZM10 10L7 15L10 18L13 15Z",
    detail: "Recibe 6 de daño por fase enemiga.",
  },
  frost: {
    name: "Escarcha",
    color: "#c2cfff",
    path: "M2 5L6 17L10 7L14 13L18 3ZM3 2H10M16 16V19M14.5 17.5H17.5",
    detail: "Puede moverse y aún reacciona al fuego y a los rayos del mago.",
  },
  freeze: {
    name: "Congelación",
    color: "#94e8ff",
    path: "M10 2V18M7 4L10 7L13 4M7 16L10 13L13 16M3 6L17 14M3 14L17 6M3 10L6 8M14 12L17 10",
    detail:
      "No puede moverse, pero puede atacar. Al expirar deja escarcha durante una fase.",
  },
  stun: {
    name: "Aturdimiento",
    color: "#ffe46d",
    path: "M10 1L12 7L19 8L14 12L16 18L10 14L4 18L6 12L1 8L8 7Z",
    detail: "Pierde el ataque en cada fase enemiga mientras dure el efecto.",
  },
  slow: {
    name: "Ralentización",
    color: "#8cd5ce",
    path: "M4 3H16M4 17H16M6 3V6L14 14V17M14 3V6L6 14V17M8 6H12M8 15H12",
    detail: "Puede avanzar una casilla menos en su fase.",
  },
  poison: {
    name: "Veneno",
    color: "#b7ef74",
    path: "M7 2H13M8 2V8L3 16Q3 18 5 18H15Q17 18 17 16L12 8V2M6 12H14M9 15H11",
    detail:
      "Recibís 2 de daño al final del primer turno y 4 al final del segundo.",
  },
  bleed: {
    name: "Sangrado",
    color: "#ff8c98",
    path: "M10 2Q-3 18 10 18Q23 18 10 2ZM7 13L9 15",
    detail: "Recibe 2 de daño por cada casilla que avanza.",
  },
  mark: {
    name: "Marca",
    color: "#d1b4ff",
    path: "M10 3A7 7 0 1 0 10 17A7 7 0 1 0 10 3M10 1V6M10 14V19M1 10H6M14 10H19M10 10H10.1",
    detail: "Recibe un 25% más de daño de los ataques.",
  },
  taunt: {
    name: "Provocación",
    color: "#ffbd77",
    path: "M3 7L16 3V15L3 11ZM6 12L8 18H11L9 13M12 5V13",
    detail: "Solo puede atacar al paladín que lo provocó mientras siga vivo.",
  },
  sunder: {
    name: "Armadura rota",
    color: "#e8b899",
    path: "M9 2L3 5V11L7 9L5 14L10 18Q17 14 17 8V5L13 3L10 9L12 10L9 14",
    detail: "Pierde el 40% de armadura. La reducción se redondea hacia arriba.",
  },
  ward: {
    name: "Impacto consagrado",
    color: "#ffe29a",
    path: "M10 2L17 5V9Q17 15 10 18Q3 15 3 9V5ZM10 6V13M7 9H13",
    detail: "Hasta el próximo turno del paladín.",
  },
};

export type Badge = { kind: Kind; value: string; description: string };
export function combatBadges(entity: Combatant): Badge[] {
  if (entity.hp <= 0) return [];
  const list: Badge[] = (entity.effects ?? []).map(({ kind, remaining }) => {
    const unit =
      kind === "poison" || (kind === "root" && "classId" in entity)
        ? remaining === 1
          ? "turno"
          : "turnos"
        : remaining === 1
          ? "fase enemiga"
          : "fases enemigas";
    const detail =
      kind === "poison" && remaining === 1
        ? "Recibís 4 de daño al final de tu próximo turno."
        : effectSymbols[kind].detail;
    return {
      kind,
      value: String(remaining),
      description: `${effectSymbols[kind].name} · ${remaining} ${unit}. ${detail}`,
    };
  });
  if ("consecratedBuff" in entity && entity.consecratedBuff) {
    const value = entity.consecratedBuff.percent + "%";
    list.push({
      kind: "ward",
      value,
      description: `Impacto consagrado · +${value} de armadura y resistencia mágica. ${effectSymbols.ward.detail}`,
    });
  }
  return list;
}
