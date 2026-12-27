import { hasComboPair } from "./combos";
import { addEvent } from "./combat";
import type { Game } from "./index";
import type { RoundTally } from "./round-summary";

const goals = {
  triple: 3,
  combos: 2,
  rescue: 1,
  swift: 1,
  flawless: 1,
  support: 2,
  dodge: 2,
};
export interface SideQuest {
  kind: keyof typeof goals;
  progress: number;
}

// El reparto no consume azar ni depende de las posiciones o de trampas ocultas.
function originalObjective(
  game: Game,
  suddenDeath: boolean,
): SideQuest["kind"] {
  const { room } = game.dungeon!;
  if (room === 3) return "flawless";
  if (game.abyss ? game.abyss.wave % 5 === 3 : game.stage === 2 && room === 2)
    return suddenDeath ? "triple" : "rescue";
  if (game.abyss ? game.abyss.wave % 5 === 4 : game.stage === 2 && room === 1)
    return "swift";
  if (room === 2) return hasComboPair(game) ? "combos" : "swift";
  return "triple";
}

function objective(game: Game, suddenDeath: boolean): SideQuest["kind"] {
  if (game.abyss) {
    if (game.abyss.wave % 10 === 6) return "support";
    if (game.abyss.wave % 10 === 7) return "dodge";
  } else if (game.stage === 3) {
    if (game.dungeon!.room === 1) return "support";
    if (game.dungeon!.room === 2) return "dodge";
  }
  return originalObjective(game, suddenDeath);
}

function eligible(game: Game) {
  return (
    game.tactical &&
    game.status !== "LOBBY" &&
    !game.labDamage &&
    !game.dungeon?.finale
  );
}

export function startQuest(game: Game, suddenDeath: boolean) {
  if (!game.dungeon || !eligible(game)) return;
  const kind = objective(game, suddenDeath);
  game.dungeon.quest = {
    kind,
    progress: kind === "swift" || kind === "flawless" ? 1 : 0,
  };
}

function total(game: Game, key: "kills" | "dodges") {
  return game.players.reduce((n, p) => n + (p.battleStats?.[key] ?? 0), 0);
}

function validGroupGoal(
  game: Game,
  key: "assists" | "dodges",
  progress: number,
) {
  const sum = (tally?: RoundTally) =>
    tally?.heroes.reduce((n, hero) => n + hero[key], 0) ?? 0;
  if (key === "dodges" && progress > total(game, "dodges")) return false;
  // El resumen anterior y el contador en curso cubren toda la sala hasta
  // la segunda ronda. Después solo dan un mínimo, pues se guarda una ronda.
  const known = Math.min(2, sum(game.roundSummary) + sum(game.plan?.tally));
  const fromStart = game.roundSummary
    ? game.roundSummary.round === 1
    : game.round === 1;
  return fromStart ? progress === known : progress >= known;
}

export function validQuest(game: Game, suddenDeath: boolean) {
  const quest = game.dungeon?.quest;
  // Una sala iniciada antes de la actualización continúa sin misión.
  if (quest === undefined) return true;
  // Las salas ya empezadas conservan el objetivo que tenían antes de la 1.0.
  if (
    !quest ||
    !eligible(game) ||
    (quest.kind !== objective(game, suddenDeath) &&
      quest.kind !== originalObjective(game, suddenDeath))
  )
    return false;
  const { kind, progress } = quest;
  if (!Number.isInteger(progress) || progress < 0 || progress > goals[kind])
    return false;
  if (
    game.round === 1 &&
    game.plan &&
    game.plan.step !== "resolve" &&
    kind !== "swift" &&
    kind !== "flawless"
  )
    return progress === 0;
  if (kind === "triple") return progress <= total(game, "kills");
  if (kind === "dodge") return validGroupGoal(game, "dodges", progress);
  if (kind === "support") return validGroupGoal(game, "assists", progress);
  if (kind === "rescue" && progress)
    return game.players.some((p) => p.battleStats?.revives);
  if (kind === "flawless" && progress)
    return game.players.every((p) => p.hp > 0);
  if (kind === "swift" && (!game.dungeon!.treasure || game.round !== 5))
    return progress === Number(game.round < 5);
  return true;
}

export function advanceQuest(input: Game, game: Game) {
  const d = game.dungeon;
  const quest = d?.quest;
  if (!d || !quest || input.dungeon?.treasure) return;
  const { kind } = quest;
  switch (kind) {
    case "triple":
      // Las estadísticas excluyen enemigos resucitados y bajas de escolta.
      quest.progress = Math.min(
        goals.triple,
        quest.progress + total(game, "kills") - total(input, "kills"),
      );
      if (
        quest.progress < goals.triple &&
        input.round !== game.round &&
        !d.treasure
      )
        quest.progress = 0;
      break;
    case "dodge":
      quest.progress = Math.min(
        goals.dodge,
        quest.progress + total(game, "dodges") - total(input, "dodges"),
      );
      break;
    case "support":
    case "combos": {
      const prefix = kind === "support" ? "ASSIST_" : "COMBO_";
      quest.progress = Math.min(
        goals[kind],
        quest.progress +
          game.events
            .slice(input.events.length)
            .filter((e) => e.kind.startsWith(prefix)).length,
      );
      break;
    }
    case "rescue":
      if (
        game.events.slice(input.events.length).some((e) => e.kind === "REVIVE")
      )
        quest.progress = 1;
      break;
    case "flawless":
      if (game.players.some((p) => !p.hp)) quest.progress = 0;
      break;
    case "swift":
      // La fase enemiga puede acabar la sala al pasar a la ronda siguiente.
      quest.progress = Number((d.treasure ? input.round : game.round) < 5);
      break;
  }
  if (!d.treasure || quest.progress !== goals[kind]) return;
  for (const p of game.players) p.coins = Math.min(50, (p.coins ?? 0) + 1);
  addEvent(
    game,
    "QUEST_REWARD",
    "Misión cumplida · +1 moneda por viajero (máx. 50).",
  );
}
