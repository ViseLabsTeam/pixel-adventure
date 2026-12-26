import { hasComboPair } from "./combos";
import { addEvent } from "./combat";
import type { Game } from "./index";

const goals = { triple: 3, combos: 2, rescue: 1, swift: 1, flawless: 1 };
export interface SideQuest {
  kind: keyof typeof goals;
  progress: number;
}

// El reparto no consume azar ni depende de las posiciones o de trampas ocultas.
function objective(game: Game, suddenDeath: boolean): SideQuest["kind"] {
  const { room } = game.dungeon!;
  if (room === 3) return "flawless";
  if (game.abyss ? game.abyss.wave % 5 === 3 : game.stage === 2 && room === 2)
    return suddenDeath ? "triple" : "rescue";
  if (game.abyss ? game.abyss.wave % 5 === 4 : game.stage === 2 && room === 1)
    return "swift";
  if (room === 2) return hasComboPair(game) ? "combos" : "swift";
  return "triple";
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

function kills(game: Game) {
  return game.players.reduce((n, p) => n + (p.battleStats?.kills ?? 0), 0);
}

export function validQuest(game: Game, suddenDeath: boolean) {
  const quest = game.dungeon?.quest;
  // Una sala iniciada antes de la actualización continúa sin misión.
  if (quest === undefined) return true;
  if (!quest || !eligible(game) || quest.kind !== objective(game, suddenDeath))
    return false;
  const { kind, progress } = quest;
  if (!Number.isInteger(progress) || progress < 0 || progress > goals[kind])
    return false;
  if (
    game.round === 1 &&
    game.plan &&
    game.plan.step !== "resolve" &&
    (kind === "combos" || kind === "rescue" || kind === "triple")
  )
    return progress === 0;
  if (kind === "triple") return progress <= kills(game);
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
        quest.progress + kills(game) - kills(input),
      );
      if (
        quest.progress < goals.triple &&
        input.round !== game.round &&
        !d.treasure
      )
        quest.progress = 0;
      break;
    case "combos":
      quest.progress = Math.min(
        goals.combos,
        quest.progress +
          game.events
            .slice(input.events.length)
            .filter((e) => e.kind.startsWith("COMBO_")).length,
      );
      break;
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
