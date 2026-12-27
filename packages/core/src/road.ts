import type { Content, Dice, Game, Player } from "./index";
import { requireRule } from "./rule-error";
import { addEvent } from "./combat";
import { validateCouncil, type Council } from "./council";
import { discover, validateDiscovery, type Discovery } from "./secret-room";

const originalStops = [
  "merchant",
  "altar",
  "smith",
  "camp",
  "shrine",
  "mimic",
] as const;
// Mantener los índices originales para recuperar el Consejo de cada partida.
const stops = [...originalStops, "alchemist", "raven"] as const;
const choices = {
  merchant: ["potion", "gear"],
  altar: ["sacrifice"],
  smith: ["weapon", "chest"],
  camp: ["rest"],
  shrine: ["might", "grace"],
  mimic: ["risk"],
  alchemist: ["blaze", "bark"],
  raven: ["feather", "toss"],
} as const;
type Kind = (typeof stops)[number];
export type RoadChoice = (typeof choices)[Kind][number];
export interface RoadStop {
  discovery?: Discovery;
  kind: Kind;
  council?: Council;
  deals: { playerId: string; choice: RoadChoice; result: string }[];
}
export const stopIndex = (stop: RoadStop) => stops.indexOf(stop.kind);
const personalBoon: Partial<Record<RoadChoice, Player["boon"]>> = {
  rest: "ward",
  sacrifice: "fury",
  might: "might",
  grace: "grace",
  blaze: "might",
  bark: "ward",
  feather: "grace",
};
const tossWin = "El cuervo te paga · +2 monedas netas";
const tossLoss = "El cuervo se queda la moneda · −1 moneda";

function availableStops(game: Game) {
  return game.tactical && !game.labDamage && !game.abyss
    ? stops
    : originalStops;
}

function checkRoll(dice: Dice, sides: number) {
  const value = dice(sides);
  requireRule(
    Number.isInteger(value) && value >= 1 && value <= sides,
    "INVALID_ROLL",
    "La tirada del encuentro no es válida.",
  );
  return value;
}

// Draw once in the same transaction as the last enemy's defeat.
export function beginStop(game: Game, dice: Dice) {
  if (game.dungeon) delete game.dungeon.bloodPact;
  for (const p of game.players) delete p.boon;
  if (game.stage === 3 && game.dungeon?.room === 3) return;
  const pool = availableStops(game);
  game.roadStop = { kind: pool[checkRoll(dice, pool.length) - 1], deals: [] };
  discover(game, dice);
}

export function leaveStop(game: Game) {
  const c = game.roadStop?.council;
  const pact =
    c?.result === "passed" && (c.kind === "curse" || c.kind === "altar");
  if (pact && c.kind === "altar") game.dungeon!.bloodPact = true;
  delete game.roadStop;
  for (const p of game.players) {
    const personal = p.boon === "bite" ? 45 : p.boon === "fury" ? 60 : 100;
    // Un único redondeo sobre la vida ya restaurada. Los pactos anteriores
    // al combate táctico mantienen el coste con el que se aceptaron.
    const percent = game.tactical
      ? (personal * (pact ? 60 : 100)) / 100
      : pact || personal < 100
        ? 75
        : 100;
    p.hp = Math.max(1, Math.floor((p.hp * percent) / 100));
  }
}

function validChoice(kind: Kind, choice: RoadChoice) {
  return (choices[kind] as readonly string[]).includes(choice);
}

function rewardId(
  stage: number,
  player: Player,
  choice: "potion" | "gear" | "risk",
) {
  if (choice === "potion") return "tonic";
  const key =
    choice === "gear"
      ? stage === 3
        ? "greaves"
        : stage === 2
          ? "chest"
          : "epic"
      : stage === 3
        ? "inferno"
        : stage === 2
          ? "eclipse"
          : "legendary";
  return player.classId + "-set-" + key;
}

export function validateRoad(game: Game) {
  validateDiscovery(game);
  const stop = game.roadStop;
  validateCouncil(game, stop ? stopIndex(stop) : -1);
  const d = game.dungeon;
  const check = (valid: boolean) =>
    requireRule(
      valid,
      "INCOMPATIBLE_SAVE",
      "El encuentro guardado es incompatible.",
    );
  if (game.bossIntroUntil !== undefined) {
    check(
      d?.room === 3 &&
        !d.treasure &&
        game.status === "ACTIVE" &&
        game.round === 1 &&
        game.bossIntroUntil > 0 &&
        game.bossIntroUntil === game.animationUntil &&
        !game.animationPending &&
        game.activePlayerId === game.players[0]?.id,
    );
  }
  if (stop) {
    check(
      !!d?.treasure &&
        game.status === "ACTIVE" &&
        availableStops(game).some((kind) => kind === stop.kind) &&
        !(game.stage === 3 && d.room === 3),
    );
    check(
      new Set(stop.deals.map((v) => v.playerId)).size === stop.deals.length &&
        (stop.kind !== "shrine" || stop.deals.length <= 1),
    );
    for (const v of stop.deals) {
      check(
        !!d?.claimed.includes(v.playerId) && validChoice(stop.kind, v.choice),
      );
      if (v.choice === "toss")
        check(v.result === tossWin || v.result === tossLoss);
    }
  }
  for (const item of Object.values(game.items)) {
    if (!item.id.includes(":road:")) continue;
    const originId = item.originId ?? item.ownerId;
    const owner = game.players.find((p) => p.id === originId);
    const prefix = originId + ":road:";
    const match = /^([123]):([123])$/.exec(item.id.slice(prefix.length));
    requireRule(
      owner && match && d && game.stage && item.id.startsWith(prefix),
      "INCOMPATIBLE_SAVE",
      "Premio de encuentro inválido.",
    );
    const stage = Number(match[1]),
      room = Number(match[2]);
    check(stage < game.stage || (stage === game.stage && room <= d.room));
    check(!(stage === 3 && room === 3));
    const choice = (["potion", "gear", "risk"] as const).find(
      (c) => rewardId(stage, owner, c) === item.definitionId,
    );
    check(!!choice);
    if (stage === game.stage && room === d.room)
      check(
        d.treasure &&
          stop?.deals.some(
            (deal) => deal.playerId === owner.id && deal.choice === choice,
          ) === true &&
          !owner.boon,
      );
  }
  for (const p of game.players) {
    if (p.rune)
      check(
        !!d &&
          game.items[p.rune]?.ownerId === p.id &&
          ["weapon", "chest"].includes(game.items[p.rune].slot ?? ""),
      );
    if (p.boon || p.coins !== undefined) check(!!d);
    if (d?.treasure) {
      const choice = stop?.deals.find(
        (v) => v.playerId === p.id || stop.kind === "shrine",
      )?.choice;
      if (choice === "risk") check(!p.boon || p.boon === "bite");
      else check(p.boon === (choice ? personalBoon[choice] : undefined));
    }
  }
}

export function makeDeal(
  game: Game,
  player: Player,
  choice: RoadChoice,
  dice: Dice,
  content: Content,
  give: (
    game: Game,
    player: Player,
    id: string,
    definitionId: string,
    content: Content,
  ) => void,
) {
  const d = game.dungeon;
  const stop = game.roadStop;
  requireRule(
    d?.treasure && stop && d.claimed.includes(player.id),
    "STOP_UNAVAILABLE",
    "Abrí el cofre antes de visitar el encuentro.",
  );
  requireRule(
    validChoice(stop.kind, choice),
    "INVALID_CHOICE",
    "Esa opción no corresponde al encuentro.",
  );
  requireRule(
    !stop.deals.some(
      (deal) => deal.playerId === player.id || stop.kind === "shrine",
    ),
    "STOP_USED",
    "El encuentro ya se resolvió.",
  );
  const id = player.id + ":road:" + game.stage + ":" + d.room;
  const cost =
    choice === "gear" ||
    choice === "potion" ||
    choice === "weapon" ||
    choice === "chest"
      ? content.roadPrices[choice]
      : choice === "feather"
        ? 1
        : 0;
  requireRule((player.coins ?? 0) >= cost, "NO_COINS", "Te faltan monedas.");
  let result: string;
  switch (choice) {
    case "blaze":
    case "bark":
      requireRule(
        player.resource >= 100,
        "NOT_ENOUGH_RESOURCE",
        "Necesitás 100 de recurso para preparar la mezcla.",
      );
      player.resource -= 100;
      player.boon = personalBoon[choice];
      result =
        choice === "blaze"
          ? "Brasa · −100 de recurso · +2 de daño en la próxima fase"
          : "Corteza · −100 de recurso · +2 de armadura y resistencia mágica en la próxima fase";
      break;
    case "feather":
      player.boon = personalBoon[choice];
      result = "Pluma · −1 moneda · +2 de esquive en la próxima fase";
      break;
    case "toss": {
      const balance = player.coins ?? 0;
      requireRule(balance >= 1, "NO_COINS", "Te falta una moneda.");
      requireRule(
        balance <= 48,
        "COIN_LIMIT",
        "Necesitás lugar para ganar dos monedas.",
      );
      const won = checkRoll(dice, 2) === 1;
      player.coins = balance + (won ? 2 : -1);
      result = won ? tossWin : tossLoss;
      break;
    }
    case "gear":
    case "potion": {
      give(game, player, id, rewardId(game.stage!, player, choice), content);
      result = "Compra · " + game.items[id].name;
      break;
    }
    case "sacrifice":
      player.boon = "fury";
      result = game.tactical
        ? "Pacto · −40% de vida inicial y +4 de daño"
        : "Pacto · 75% de vida inicial y +4 de daño";
      break;
    case "weapon":
    case "chest": {
      const piece = player.equipment[choice];
      requireRule(
        piece && piece !== player.rune,
        "NO_GEAR",
        "Elegí una pieza equipada sin runa.",
      );
      player.rune = piece;
      result = "Runa grabada · " + game.items[piece].name;
      break;
    }
    case "rest":
      player.boon = "ward";
      result = "Descanso · +2 de armadura y resistencia";
      break;
    case "might":
    case "grace":
      for (const p of game.players) p.boon = choice;
      result =
        choice === "might"
          ? "Bendición grupal · +2 de daño"
          : "Bendición grupal · +2 de esquive";
      break;
    case "risk":
      requireRule(
        player.inventory.includes(null),
        "INVENTORY_FULL",
        "Liberá un lugar en tu bolsa.",
      );
      if (checkRoll(dice, 2) === 1) {
        give(game, player, id, rewardId(game.stage!, player, choice), content);
        result = "Botín legendario · " + game.items[id].name;
      } else {
        player.boon = "bite";
        if (game.tactical) {
          const loss = Math.min(player.coins ?? 0, 2);
          player.coins = (player.coins ?? 0) - loss;
          result = `Mordida · −55% de vida inicial · −${loss} ${loss === 1 ? "moneda" : "monedas"}`;
        } else result = "Mordida · 75% de vida inicial";
      }
      break;
  }
  if (cost) player.coins = (player.coins ?? 0) - cost;
  stop.deals.push({ playerId: player.id, choice, result });
  addEvent(game, "ROAD_DEAL", player.name + " · " + result, undefined, {
    actorId: player.id,
  });
}

export function recordResults(input: Game, game: Game) {
  if (!game.dungeon) return;
  const events = game.events.slice(input.events.length);
  for (const p of game.players) {
    const s = p.battleStats;
    if (!s) continue;
    const prev = input.players.find((v) => v.id === p.id)!;
    const mine = events.filter((e) => e.actorId === p.id);
    // Solo cuentan las acciones resueltas, nunca las órdenes reservadas.
    for (const event of mine) {
      if (event.kind === "COUNTER") s.counters = (s.counters ?? 0) + 1;
      if (event.kind === "WALL_BREAK") s.wallsBroken = (s.wallsBroken ?? 0) + 1;
      if (
        event.kind === "REVIVE" &&
        event.targetId !== p.id &&
        game.players.some((ally) => ally.id === event.targetId)
      )
        s.revives = (s.revives ?? 0) + 1;
    }
    const dodges = events.filter(
      (e) => e.kind === "MISS" && e.targetId === p.id && e.outcome === "dodge",
    ).length;
    if (dodges) s.dodges = (s.dodges ?? 0) + dodges;
    const healed = mine
      .filter(
        (e) =>
          (e.kind === "HEAL" && !e.source) ||
          e.kind === "REVIVE" ||
          e.kind === "SPIRIT_TITHE",
      )
      .reduce((n, e) => n + (e.amount ?? 0), 0);
    const personal = mine.some(
      (e) => e.source === "POTION" || e.source === "FOUNTAIN",
    )
      ? Math.max(0, p.hp - prev.hp)
      : 0;
    s.healing = (s.healing ?? 0) + healed + personal;
    s.criticals =
      (s.criticals ?? 0) +
      mine.filter(
        (e) => e.kind === "ATTACK" && e.outcome === "critical" && !e.surprise,
      ).length;
    s.equipmentFound =
      (s.equipmentFound ?? 0) +
      Object.values(game.items).filter(
        (i) => i.ownerId === p.id && i.slot && !input.items[i.id],
      ).length;
  }
}
