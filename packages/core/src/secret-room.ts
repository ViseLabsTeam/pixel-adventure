import type { Game, Content, Player, Dice } from "./index";
import { addEvent } from "./combat";
import { requireRule } from "./rule-error";

const offers = {
  crypt: ["stride", "bastion"],
  forge: ["moon", "chalice"],
  eclipse: ["chalice", "stride"],
  comet: ["bastion", "moon"],
} as const;
export type Discovery = keyof typeof offers;
export type Charm = { kind: (typeof offers)[Discovery][number]; room: number };
const names = {
  stride: "Botas del errante",
  bastion: "Escudo de piedra",
  moon: "Luna hueca",
  chalice: "Cáliz de sangre",
};

function roomNumber(game: Game) {
  return (game.stage! - 1) * 3 + game.dungeon!.room;
}

// Una oportunidad excepcional en paradas sin sala fija. La tirada se guarda
// con la victoria. Votar y abrir el pasaje nunca consumen azar.
export function discover(game: Game, dice: Dice) {
  const stop = game.roadStop;
  if (!game.tactical || game.labDamage || !stop || !game.dungeon?.treasure)
    return;
  const n = roomNumber(game);
  if (n === 1 || n === 4) stop.discovery = "crypt";
  else if (n === 3 || n === 6) stop.discovery = "forge";
  else {
    const roll = dice(12);
    requireRule(
      Number.isInteger(roll) && roll > 0 && roll <= 12,
      "INVALID_ROLL",
      "El presagio no es válido.",
    );
    if (roll === 11) stop.discovery = "comet";
    if (roll === 12) stop.discovery = "eclipse";
  }
}

function offered(room: Discovery, kind: Charm["kind"]) {
  return (offers[room] as readonly string[]).includes(kind);
}
export function takeCharm(
  game: Game,
  p: Player,
  kind: Charm["kind"],
  content: Content,
) {
  const stop = game.roadStop,
    chamber = stop?.discovery;
  requireRule(
    game.tactical &&
      game.dungeon?.treasure &&
      chamber &&
      game.dungeon.claimed.includes(p.id) &&
      stop.council?.result &&
      !game.dungeon.ready.includes(p.id),
    "STOP_UNAVAILABLE",
    "Abrí el cofre y esperá a que cierre el Consejo.",
  );
  const room = roomNumber(game);
  requireRule(
    p.charm?.room !== room && offered(chamber, kind),
    "INVALID_CHARM",
    "Elegí una sola reliquia de esta sala.",
  );
  if (chamber === "eclipse") {
    requireRule(
      p.resource >= 100,
      "STOP_UNAVAILABLE",
      "Necesitás 100 de recurso para el eclipse.",
    );
    p.resource -= 100;
    p.coins = Math.min(50, (p.coins ?? 0) + 4);
  }
  if (chamber === "comet") {
    requireRule(
      (p.coins ?? 0) >= 2,
      "STOP_UNAVAILABLE",
      "Necesitás 2 monedas para la estrella.",
    );
    p.coins! -= 2;
    p.resource = Math.min(content.resource.max, p.resource + 150);
  }
  p.charm = { kind, room };
  addEvent(
    game,
    "CHARM_TAKEN",
    p.name + " guarda " + names[kind] + ".",
    undefined,
    { actorId: p.id },
  );
}

export function validateDiscovery(game: Game) {
  const discovery = game.roadStop?.discovery;
  if (
    discovery === undefined &&
    !game.players.some((p) => p.charm !== undefined)
  )
    return;
  function check(valid: unknown): asserts valid {
    requireRule(
      valid,
      "INCOMPATIBLE_SAVE",
      "La reliquia no corresponde a la expedición.",
    );
  }
  check(
    game.dungeon && game.tactical && game.status !== "LOBBY" && !game.labDamage,
  );
  const current = roomNumber(game);
  if (discovery !== undefined) {
    check(
      game.dungeon.treasure && current <= 8 && Object.hasOwn(offers, discovery),
    );
    const council = game.roadStop?.council;
    if (current === 3 || current === 6) check(discovery === "forge");
    else if (current === 1 || current === 4) check(discovery === "crypt");
    else
      check(
        discovery === "comet" ||
          discovery === "eclipse" ||
          (discovery === "crypt" &&
            council?.kind === "secret" &&
            council.result === "passed"),
      );
  }
  for (const p of game.players) {
    const c = p.charm;
    if (c === undefined) continue;
    check(
      c &&
        Object.hasOwn(names, c.kind) &&
        Number.isInteger(c.room) &&
        c.room >= 1 &&
        c.room <= 8 &&
        c.room <= current,
    );
    if (c.room === 1 || c.room === 4) check(offered("crypt", c.kind));
    if (c.room === 3 || c.room === 6) check(offered("forge", c.kind));
    if (c.room === current)
      check(
        discovery &&
          game.roadStop?.council?.result &&
          game.dungeon.claimed.includes(p.id) &&
          offered(discovery, c.kind),
      );
  }
}
