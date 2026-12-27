import type { Game, Player, Content } from "./index";
import { addEvent } from "./combat";
import { prepareWave } from "./dungeon";
import { requireRule } from "./rule-error";

const prices = { heal: 1, mana: 2, weapon: 3, chest: 3 };
type Service = keyof typeof prices;
type Curse = "fury" | "hide" | "famine";
export interface Abyss {
  wave: number;
  curses: Record<Curse, number>;
  votes: { playerId: string; curse: Curse }[];
  purchases: { playerId: string; service: Service }[];
}

export function enableAbyss(game: Game) {
  requireRule(
    game.status === "LOBBY" &&
      !game.players.length &&
      game.tactical &&
      game.dungeon?.room === 1 &&
      game.dungeon.challenge !== "historia" &&
      game.stage === 1 &&
      !game.abyss,
    "WRONG_PHASE",
    "El Abismo comienza en una mesa nueva.",
  );
  game.abyss = {
    wave: 1,
    curses: { fury: 0, hide: 0, famine: 0 },
    votes: [],
    purchases: [],
  };
}

function smith(s: Service): s is "weapon" | "chest" {
  return s === "weapon" || s === "chest";
}
function curse(value: unknown): value is Curse {
  return value === "fury" || value === "hide" || value === "famine";
}

export function validateAbyss(g: Game) {
  const a = g.abyss;
  if (a === undefined) return;
  function check(ok: unknown): asserts ok {
    requireRule(
      ok,
      "INCOMPATIBLE_SAVE",
      "La oleada no corresponde a este intento del Abismo.",
    );
  }
  const d = g.dungeon;
  check(
    a &&
      d &&
      d.challenge !== "historia" &&
      g.tactical &&
      !g.labDamage &&
      !g.roadStop &&
      !d.finale &&
      !d.cursedRooms &&
      !d.bloodPact &&
      g.status !== "WON" &&
      Number.isSafeInteger(a.wave) &&
      a.wave > 0 &&
      (g.status !== "LOBBY" || a.wave === 1),
  );
  check(
    a.curses &&
      [a.curses.fury, a.curses.hide, a.curses.famine].every(
        (n) => Number.isSafeInteger(n) && n >= 0,
      ) &&
      a.curses.fury + a.curses.hide + a.curses.famine ===
        Math.floor((a.wave - 1) / 10),
  );
  check(Array.isArray(a.purchases) && Array.isArray(a.votes));
  check(!g.players.some((p) => p.boon || p.charm));
  if (!d.treasure) {
    check(!a.votes.length && !a.purchases.length);
    return;
  }
  check(g.status === "ACTIVE" && d.claimed.length === g.players.length);
  const seats = new Set(g.players.map((p) => p.id));
  const votes = new Set<string>();
  for (const v of a.votes) {
    check(
      v &&
        a.wave % 10 === 0 &&
        seats.has(v.playerId) &&
        !votes.has(v.playerId) &&
        curse(v.curse),
    );
    votes.add(v.playerId);
  }
  if (a.wave % 10 === 0 && d.ready.length)
    check(
      votes.size > 0 &&
        (d.ready.every((id) => d.absent?.includes(id)) || ballotComplete(g)),
    );
  const used = new Set<string>();
  for (const buy of a.purchases) {
    check(
      buy &&
        a.wave % 3 === 0 &&
        seats.has(buy.playerId) &&
        Object.hasOwn(prices, buy.service),
    );
    const key = buy.playerId + "/" + smith(buy.service);
    check(!used.has(key));
    used.add(key);
    if (smith(buy.service)) {
      const p = g.players.find((p) => p.id === buy.playerId)!;
      check(p.rune && p.rune === p.equipment[buy.service]);
    }
  }
}

// Se llama una vez en la transición de combate a descanso. Los caídos
// vuelven recién en el siguiente despliegue, cuando cada casilla es libre.
export function waveCleared(g: Game) {
  const a = g.abyss!;
  const camp = a.wave % 3 === 0;
  const gold = a.wave % 5 === 0 ? 3 : 1;
  const percent = Math.max(10, 50 - a.curses.famine * 10);
  g.dungeon!.claimed = g.players.map((p) => p.id);
  for (const p of g.players) {
    p.coins = Math.min(50, (p.coins ?? 0) + gold);
    if (camp && p.hp > 0)
      p.hp = Math.min(
        p.stats.maxHp,
        p.hp + Math.ceil((p.stats.maxHp * percent) / 100),
      );
  }
  addEvent(
    g,
    "WAVE_CLEARED",
    `Oleada ${a.wave} superada · +${gold} de oro por viajero.`,
  );
}

export function abyssBuy(
  g: Game,
  p: Player,
  service: Service,
  content: Content,
) {
  const a = g.abyss;
  requireRule(
    a &&
      g.dungeon?.treasure &&
      a.wave % 3 === 0 &&
      Object.hasOwn(prices, service),
    "STOP_UNAVAILABLE",
    "El campamento abre cada tres oleadas.",
  );
  requireRule(
    !a.purchases.some(
      (b) => b.playerId === p.id && smith(b.service) === smith(service),
    ),
    "STOP_USED",
    "Ya visitaste este puesto.",
  );
  const cost = prices[service];
  requireRule((p.coins ?? 0) >= cost, "NO_COINS", "Te faltan monedas.");
  let detail: string;
  if (service === "heal") {
    requireRule(
      p.hp > 0 && p.hp < p.stats.maxHp,
      "INVALID_CHOICE",
      "Solo podés curar a un viajero herido.",
    );
    const hp = Math.min(p.stats.maxHp - p.hp, Math.ceil(p.stats.maxHp * 0.35));
    p.hp += hp;
    detail = "recupera " + hp + " PV";
  } else if (service === "mana") {
    requireRule(
      p.resource < content.resource.max,
      "INVALID_CHOICE",
      "Ya tenés el recurso al máximo.",
    );
    const amount = Math.min(150, content.resource.max - p.resource);
    p.resource += amount;
    detail = "recupera " + amount + " de recurso";
  } else {
    const item = p.equipment[service];
    requireRule(
      item && item !== p.rune,
      "INVALID_CHOICE",
      "Necesitás una pieza equipada sin runa.",
    );
    p.rune = item;
    detail =
      service === "weapon"
        ? "graba la runa del filo"
        : "graba la runa del bastión";
  }
  p.coins = p.coins! - cost;
  a.purchases.push({ playerId: p.id, service });
  addEvent(g, "ABYSS_BUY", p.name + " " + detail + ".", undefined, {
    actorId: p.id,
  });
}

export function abyssVote(g: Game, p: Player, choice: Curse) {
  const a = g.abyss;
  requireRule(
    a && g.dungeon?.treasure && a.wave % 10 === 0 && curse(choice),
    "WRONG_PHASE",
    "No hay una maldición pendiente.",
  );
  requireRule(
    !a.votes.some((v) => v.playerId === p.id),
    "STOP_USED",
    "Ya emitiste tu voto.",
  );
  a.votes.push({ playerId: p.id, curse: choice });
  addEvent(g, "ABYSS_VOTE", p.name + " votó una maldición.", undefined, {
    actorId: p.id,
  });
}

function ballotComplete(g: Game) {
  const votes = g.abyss!.votes;
  return (
    votes.length > 0 &&
    g.players.every(
      (p) =>
        g.dungeon!.absent?.includes(p.id) ||
        votes.some((v) => v.playerId === p.id),
    )
  );
}

// Pluralidad. A igualdad de votos decide el primer asiento que eligió
// una de las opciones empatadas, sin depender de la latencia de los controles.
function verdict(g: Game) {
  const votes = g.abyss!.votes;
  let best = 0;
  let winner: Curse | undefined;
  for (const p of g.players) {
    const c = votes.find((v) => v.playerId === p.id)?.curse;
    if (!c) continue;
    const count = votes.filter((v) => v.curse === c).length;
    if (count > best) {
      best = count;
      winner = c;
    }
  }
  return winner;
}
export function readyWave(g: Game, p: Player, content: Content) {
  const a = g.abyss!;
  const d = g.dungeon!;
  requireRule(
    a.wave % 10 !== 0 ||
      ballotComplete(g) ||
      (d.absent?.includes(p.id) && a.votes.length > 0),
    "WRONG_PHASE",
    "Faltan votos de la compañía.",
  );
  d.ready.push(p.id);
  addEvent(g, "READY", p.name + " está listo.", undefined, { actorId: p.id });
  if (d.ready.length !== g.players.length) return;
  const hp = g.players.map(
    (hero) => hero.hp || Math.ceil(hero.stats.maxHp / 4),
  );
  const next = verdict(g);
  if (next) a.curses[next]++;
  a.wave++;
  a.votes = [];
  a.purchases = [];
  prepareWave(g, content);
  g.players.forEach((hero, i) => {
    hero.hp = hp[i];
  });
  addEvent(g, "ROOM_START", "El Abismo Eterno · Oleada " + a.wave + ".");
}
