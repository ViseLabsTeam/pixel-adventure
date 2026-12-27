import type { Content, Dice, Game, Item, Player } from "./index";
import { addEvent } from "./combat";
import { requireRule } from "./rule-error";

const proposals = ["merchant", "altar", "secret", "wager", "curse"] as const;
type Proposal = (typeof proposals)[number];
export interface Council {
  kind: Proposal;
  votes: { playerId: string; accept: boolean }[];
  result?: "passed" | "declined" | "won" | "lost";
}

// La parada (D8 táctico o D6 clásico) y la inscripción del primer cofre
// (D3) ya se sortearon en el servidor. Rotarlas evita una tirada extra.
export function offerCouncil(game: Game, stopIndex: number, item: Item) {
  const stop = game.roadStop;
  if (!stop || game.dungeon?.claimed.length !== 1 || stop.council) return;
  stop.council = { kind: proposal(game, stopIndex, item), votes: [] };
}

function proposal(game: Game, stopIndex: number, item: Item) {
  const d = game.dungeon!;
  requireRule(
    item.gear,
    "INCOMPATIBLE_SAVE",
    "Falta la inscripción del premio.",
  );
  const inscription = ["accuracy", "agility", "dodge"].indexOf(
    item.gear.affix.stat,
  );
  const index =
    stopIndex * 3 + inscription + (game.stage! - 1) * 3 + d.room - 1;
  return proposals[index % proposals.length];
}

function prize(game: Game, id: string) {
  return game.items[id + ":treasure:" + game.stage + ":" + game.dungeon!.room];
}

export function pendingCurse(game: Game, item: Item) {
  const council = game.roadStop?.council;
  return (
    council?.kind === "curse" &&
    !council.result &&
    item === prize(game, item.ownerId)
  );
}

function majority(game: Game, council: Council) {
  return council.votes.filter((v) => v.accept).length > game.players.length / 2;
}

function settle(game: Game, council: Council, dice: Dice, content: Content) {
  if (!majority(game, council)) {
    council.result = "declined";
    return "La compañía sigue de largo.";
  }
  council.result = "passed";
  switch (council.kind) {
    case "merchant":
      for (const p of game.players) {
        if (!p.coins || p.resource >= content.resource.max) continue;
        p.coins--;
        p.resource = Math.min(content.resource.max, p.resource + 100);
      }
      return "El mercader recarga las reservas del grupo.";
    case "altar":
      return game.tactical
        ? "Pacto de sangre · +3 de daño y −40% de vida al entrar."
        : "Pacto de sangre · +3 de daño y 75% de vida al entrar.";
    case "secret":
      if (game.tactical && !game.labDamage && game.roadStop)
        game.roadStop.discovery ??=
          game.dungeon?.room === 3 ? "forge" : "crypt";
      for (const p of game.players) {
        p.coins = Math.min(50, (p.coins ?? 0) + 2);
        if (game.tactical) p.resource = Math.max(0, p.resource - 100);
      }
      return game.tactical
        ? "Cámara secreta · +2 monedas y hasta −100 de recurso por viajero."
        : "Cámara secreta · Dos monedas para cada viajero.";
    case "wager": {
      const roll = dice(2);
      requireRule(
        roll === 1 || roll === 2,
        "INVALID_ROLL",
        "La apuesta es inválida.",
      );
      council.result = roll === 1 ? "won" : "lost";
      const change = roll === 1 ? 3 : game.tactical ? -3 : -1;
      for (const p of game.players) {
        p.coins = Math.max(0, Math.min(50, (p.coins ?? 0) + change));
        if (game.tactical && roll === 2)
          p.resource = Math.max(0, p.resource - 100);
      }
      return roll === 1
        ? "Ganaron la apuesta · +3 monedas."
        : game.tactical
          ? "Gana el Anfitrión · Hasta −3 monedas y −100 de recurso por viajero."
          : "Gana el Anfitrión · −1 moneda.";
    }
    case "curse":
      (game.dungeon!.cursedRooms ??= []).push(
        (game.stage! - 1) * 3 + game.dungeon!.room,
      );
      for (const p of game.players) {
        const gear = prize(game, p.id)?.gear;
        if (!gear && game.dungeon!.absent?.includes(p.id)) continue;
        requireRule(gear, "INCOMPATIBLE_SAVE", "Falta el premio del pacto.");
        gear.cursed = true;
        gear.rarity = "legendary";
      }
      return "La maldición convierte el botín en equipo legendario.";
  }
}

export function vote(
  game: Game,
  player: Player,
  accept: boolean,
  dice: Dice,
  content: Content,
  implicit = false,
) {
  const c = game.roadStop?.council;
  if (
    implicit &&
    (!c ||
      !game.dungeon?.claimed.includes(player.id) ||
      c.votes.some((v) => v.playerId === player.id))
  )
    return;
  requireRule(
    c && game.dungeon?.claimed.includes(player.id),
    "NO_COUNCIL",
    "Abrí tu cofre antes de votar.",
  );
  requireRule(
    !c.result && !c.votes.some((v) => v.playerId === player.id),
    "ALREADY_VOTED",
    "Ya votaste.",
  );
  c.votes.push({ playerId: player.id, accept });
  if (!implicit)
    addEvent(
      game,
      "ROAD_VOTE",
      player.name + (accept ? " acepta." : " prefiere pasar."),
      undefined,
      { actorId: player.id },
    );
  if (c.votes.length === game.players.length) {
    const text = settle(game, c, dice, content);
    if (!implicit) addEvent(game, "ROAD_RESULT", text);
  }
}

export function validateCouncil(game: Game, stopIndex: number) {
  const d = game.dungeon;
  const c = game.roadStop?.council;
  function check(ok: unknown): asserts ok {
    requireRule(
      ok,
      "INCOMPATIBLE_SAVE",
      "Votación de la compañía incompatible.",
    );
  }
  if (d?.bloodPact)
    check(
      !d.treasure &&
        !d.finale &&
        game.status !== "LOBBY" &&
        !(game.stage === 1 && d.room === 1),
    );
  if (d?.cursedRooms) {
    const current = (game.stage! - 1) * 3 + d.room;
    check(
      d.cursedRooms.every(
        (n, i, rooms) =>
          Number.isInteger(n) &&
          n >= 1 &&
          n <= 8 &&
          n <= current &&
          (i === 0 || n > rooms[i - 1]),
      ),
    );
    check(
      d.cursedRooms.includes(current) ===
        (c?.kind === "curse" && c.result === "passed"),
    );
  }
  if (!c) return;
  check(d?.treasure && d.claimed.length && proposals.includes(c.kind));
  const first = prize(game, d.claimed[0]);
  if (first) check(c.kind === proposal(game, stopIndex, first));
  const voters = new Set(c.votes.map((v) => v.playerId));
  check(
    voters.size === c.votes.length &&
      c.votes.every((v) => d.claimed.includes(v.playerId)),
  );
  check(d.ready.every((id) => voters.has(id)));
  if (voters.size < game.players.length) check(!c.result);
  else if (!majority(game, c)) check(c.result === "declined");
  else if (c.kind === "wager") check(c.result === "won" || c.result === "lost");
  else check(c.result === "passed");
  if (c.kind === "curse" && c.result === "passed") check(d.cursedRooms);
  for (const id of d.claimed) {
    const item = prize(game, id);
    if (c.kind === "curse" && !c.result)
      check(
        item
          ? item.ownerId === id && item.gear
          : d.absent?.includes(id) &&
              game.players.find((p) => p.id === id)?.inventory.every(Boolean),
      );
    if (item)
      check(
        !!item.gear?.cursed === (c.kind === "curse" && c.result === "passed"),
      );
  }
}
