import type {
  Action,
  Ability,
  Content,
  Dice,
  Enemy,
  Game,
  Player,
  Point,
} from "./index";
import { addEvent, damagePlayer } from "./combat";
import { suddenDeath } from "./dungeon";
import { requireRule } from "./rule-error";
import { findEffect } from "./status-effects";
import { clearPath, distance, same, ultimateTargets } from "./targeting";
import { incomingStrike } from "./tactical-balance";
import { canBreak, captureFront, type Front } from "./battlefield";
import { assistTarget, inAssistRange, type Assist } from "./assists";
import type { RoundTally } from "./round-summary";

export type BattleOrder =
  | Assist
  | { kind: "attack"; targetId: string; ability: Ability }
  | { kind: "paladin"; ability: "special" | "ultimate" }
  | { kind: "revive"; targetId: string }
  | ({ kind: "break" } & Point)
  | { kind: "pass" };
export type PlanAction =
  | ({ type: "PLAN_MOVE" } & Point)
  | { type: "PLAN_ATTACK"; order: BattleOrder }
  | { type: "ADVANCE_PLAN" };
export interface BattlePlan {
  tally?: RoundTally;
  front?: Front[];
  step: "position" | "attack" | "resolve";
  since: number;
  moves: (Point & { playerId: string; moved?: true })[];
  orders: { playerId: string; order: BattleOrder }[];
  usedPotions: string[];
  boosts?: string[];
  interceptors?: string[];
  traps: Point[];
  sprung: Point[];
}

const living = (g: Game) => g.players.filter((p) => p.hp > 0 && !p.crossed);
const key = ({ x, y }: Point) => x + "," + y;
const adjacent = ({ x, y }: Point) => [
  { x: x + 1, y },
  { x: x - 1, y },
  { x, y: y + 1 },
  { x, y: y - 1 },
];
function floor(g: Game, cell: Point) {
  return (
    Number.isInteger(cell.x) &&
    Number.isInteger(cell.y) &&
    cell.x >= 0 &&
    cell.x < g.map.width &&
    cell.y >= 0 &&
    cell.y < g.map.height &&
    !g.map.walls.some((w) => same(w, cell))
  );
}
function open(g: Game, cell: Point) {
  return (
    floor(g, cell) &&
    !g.players.some((p) => p.hp && same(p, cell)) &&
    !g.enemies.some((e) => e.hp && same(e, cell))
  );
}
function canRevive(g: Game, p: Player, ally: Player) {
  return (
    ally !== p &&
    !ally.hp &&
    !ally.crossed &&
    distance(p, ally) <= 1 &&
    [ally, ...adjacent(p)].some((cell) => open(g, cell))
  );
}
// Los destinos reservados no se pueden elegir dos veces. Los caminos se
// calculan desde la misma foto inicial y no dependen del orden de llegada.
function destinations(g: Game, p: Player) {
  const cells: Point[] = [{ x: p.x, y: p.y }];
  const seen = new Set([key(p)]);
  if (findEffect(p, "root")) return cells;
  let start = 0;
  const steps =
    (p.charm?.kind === "stride" ? 5 : 4) +
    (g.plan?.boosts?.includes(p.id) ? 2 : 0);
  for (let step = 0; step < steps; step++) {
    const end = cells.length;
    for (; start < end; start++)
      for (const next of adjacent(cells[start])) {
        if (seen.has(key(next)) || !open(g, next)) continue;
        seen.add(key(next));
        cells.push(next);
      }
  }
  return cells;
}
export function planView(g: Game, playerId: string | null) {
  const plan = g.plan;
  if (!plan) return undefined;
  const player = living(g).find((p) => p.id === playerId);
  const ready = (plan.step === "position" ? plan.moves : plan.orders)
    .map((item) => item.playerId)
    .filter((id) => g.players.some((p) => p.id === id && p.hp > 0));
  const order = plan.orders.find((o) => o.playerId === playerId)?.order;
  return {
    step: plan.step,
    since: plan.since,
    ready,
    moves: plan.moves,
    sprung: plan.sprung,
    ...(plan.boosts && { boosts: plan.boosts }),
    ...(player &&
      plan.step === "attack" &&
      !order && {
        reviveTargets: g.players
          .filter((p) => canRevive(g, player, p))
          .map((p) => p.id),
        assistTargets: living(g)
          .filter((p) => p !== player && inAssistRange(g, player, p, "boost"))
          .map((p) => p.id),
      }),
    options:
      player && plan.step === "position" && !ready.includes(player.id)
        ? destinations(g, player).filter(
            (cell) => !plan.moves.some((m) => same(m, cell)),
          )
        : [],
    ...(order && { order }),
    potionUsed: !!playerId && plan.usedPotions.includes(playerId),
  };
}

function trapCount(game: Game) {
  if (game.labNoTraps && game.labDamage) return 0;
  const d = game.dungeon!;
  return (
    game.players.length +
    d.room +
    (d.challenge && d.challenge !== "normal" && d.challenge !== "historia"
      ? 2
      : 1)
  );
}
export function beginPlan(game: Game, dice: Dice) {
  const pool: Point[] = [];
  for (let x = 2; x < game.map.width - 1; x++)
    for (let y = 0; y < game.map.height; y++)
      if (open(game, { x, y })) pool.push({ x, y });
  const traps: Point[] = [];
  for (let i = 0; i < trapCount(game); i++) {
    const roll = dice(pool.length);
    requireRule(
      Number.isInteger(roll) && roll >= 1 && roll <= pool.length,
      "INVALID_ROLL",
      "No se pudieron preparar las trampas.",
    );
    traps.push(pool.splice(roll - 1, 1)[0]);
  }
  game.plan = {
    front: captureFront(game),
    step: "position",
    since: game.revision,
    moves: [],
    orders: [],
    traps,
    sprung: [],
    usedPotions: [],
  };
}
export function restartPlan(game: Game) {
  const { traps, sprung, boosts } = game.plan!;
  game.plan = {
    front: captureFront(game),
    step: "position",
    since: game.revision,
    moves: [],
    orders: [],
    traps,
    sprung,
    ...(boosts && { boosts }),
    usedPotions: [],
  };
}

function land(game: Game, player: Player, move: Point) {
  if (same(player, move)) return;
  player.x = move.x;
  player.y = move.y;
  const plan = game.plan!;
  const index = plan.traps.findIndex((p) => same(p, move));
  if (index < 0) return;
  plan.sprung.push(plan.traps.splice(index, 1)[0]);
  const damage =
    10 +
    (player.charm?.kind === "stride" ? 3 : 0) +
    (game.abyss?.curses.famine ?? 0) +
    game.stage! * 2 +
    game.dungeon!.room +
    Math.floor(player.stats.maxHp * 0.1);
  const incoming = incomingStrike(game, player, damage);
  const lost = damagePlayer(player, incoming, game, {
    kind: "Trampa",
    ...(incoming > damage && {
      note: "Vulnerabilidad +" + (incoming - damage),
    }),
  });
  addEvent(
    game,
    "TRAP",
    `¡Trampa! ${player.name} pierde ${lost} PV.`,
    undefined,
    { targetId: player.id, amount: lost },
  );
}

function finishPositions(g: Game) {
  const plan = g.plan!;
  for (const hero of living(g)) {
    const move = plan.moves.find((m) => m.playerId === hero.id);
    if (!move) plan.moves.push({ playerId: hero.id, x: hero.x, y: hero.y });
    else if (!same(hero, move)) {
      move.moved = true;
      land(g, hero, move);
    }
    if (!hero.hp && (suddenDeath(g) || !living(g).length)) {
      g.status = "LOST";
      g.activePlayerId = null;
      g.turnDeadlineAt = null;
      g.turnRemainingMs = 0;
      delete g.plan;
      addEvent(
        g,
        "LOST",
        "La trampa selló el destino de la compañía.",
        undefined,
        { targetId: hero.id },
      );
      return;
    }
  }
  g.activePlayerId = living(g)[0].id;
  g.phase = "ACTION";
  delete plan.boosts;
  plan.step = "attack";
  plan.since = g.revision + 1;
  addEvent(g, "POSITIONED", "Formación cerrada. Elijan sus ataques.");
}

function inReach(g: Game, p: Player, e: Enemy, a: Ability) {
  return a === "ultimate"
    ? ultimateTargets(g, p, e).valid
    : e.hp > 0 && distance(p, e) <= p.stats.range && clearPath(g, p, e);
}
function closest(g: Game, p: Player, ability: Ability) {
  return g.enemies
    .filter((e) => inReach(g, p, e, ability))
    .sort((a, b) => distance(p, a) - distance(p, b))[0];
}
function canPay(p: Player, ability: Ability, c: Content) {
  const cost =
    ability === "ultimate"
      ? c.resource.ultimateCost
      : ability === "special"
        ? c.resource.specialCost
        : 0;
  return p.resource >= cost;
}
function legal(g: Game, p: Player, o: BattleOrder, c: Content) {
  if (o.kind === "pass") return true;
  if (o.kind === "assist") return !!assistTarget(g, p, o);
  if (o.kind === "break") return canBreak(g, p, o);
  if (o.kind === "revive") {
    const ally = g.players.find((a) => a.id === o.targetId);
    return !!ally && canRevive(g, p, ally);
  }
  if (!canPay(p, o.ability, c)) return false;
  if (o.kind === "paladin")
    return (
      p.classId === "paladin" &&
      (o.ability === "special" ||
        g.enemies.some(
          (e) =>
            e.hp && Math.max(Math.abs(e.x - p.x), Math.abs(e.y - p.y)) === 1,
        ))
    );
  return (
    o.kind === "attack" &&
    (p.classId !== "paladin" || o.ability === "basic") &&
    g.enemies.some((e) => e.id === o.targetId && inReach(g, p, e, o.ability))
  );
}
function finishOrders(g: Game) {
  const plan = g.plan!;
  for (const { playerId } of plan.moves) {
    const hero = g.players.find((p) => p.id === playerId)!;
    if (plan.orders.some((o) => o.playerId === hero.id)) continue;
    // Un caído por trampa figura como pase incluso si luego lo reviven.
    const target = hero.hp ? closest(g, hero, "basic") : undefined;
    plan.orders.push({
      playerId: hero.id,
      order: target
        ? { kind: "attack", ability: "basic", targetId: target.id }
        : { kind: "pass" },
    });
  }
  plan.step = "resolve";
  plan.since = g.revision + 1;
  addEvent(g, "ORDERS_READY", "¡A las armas! Se resuelven las órdenes.");
}

export function commitPlan(
  input: Game,
  actorId: string | null,
  action: PlanAction,
  content: Content,
) {
  const g = structuredClone(input),
    plan = g.plan!;
  delete g.trickUntil;
  delete g.bossIntroUntil;
  const party = living(g);
  if (action.type === "ADVANCE_PLAN") {
    requireRule(
      actorId === null,
      "FORBIDDEN",
      "Solo el reloj cierra la etapa.",
    );
    if (plan.step === "position") finishPositions(g);
    else finishOrders(g);
  } else {
    const p = party.find((hero) => hero.id === actorId);
    requireRule(p, "FORBIDDEN", "Solo los héroes en pie pueden confirmar.");
    const move = action.type === "PLAN_MOVE";
    requireRule(
      plan.step === (move ? "position" : "attack"),
      "WRONG_PHASE",
      "Esa etapa ya terminó.",
    );
    requireRule(
      !(move ? plan.moves : plan.orders).some((o) => o.playerId === p.id),
      "ALREADY_PLANNED",
      "Ya confirmaste tu elección.",
    );
    if (move) {
      requireRule(
        destinations(g, p).some((cell) => same(cell, action)) &&
          !plan.moves.some((m) => same(m, action)),
        "BLOCKED_PATH",
        "Casilla ocupada o fuera de alcance. Elegí otra.",
      );
      plan.moves.push({ playerId: p.id, x: action.x, y: action.y });
      if (plan.moves.length === party.length) finishPositions(g);
    } else {
      requireRule(
        legal(g, p, action.order, content),
        "INVALID_TARGET",
        "Revisá el objetivo, el alcance y el recurso.",
      );
      plan.orders.push({
        playerId: p.id,
        order: structuredClone(action.order),
      });
      if (plan.orders.length === party.length) finishOrders(g);
    }
  }
  g.revision++;
  return g;
}

export function nextOrder(g: Game, c: Content): Action {
  const p = g.players.find((p) => p.id === g.activePlayerId)!;
  const order = g.plan!.orders.find((o) => o.playerId === p.id)?.order;
  // Un héroe revivido durante la ejecución no tenía una orden esta ronda.
  if (
    g.actionUsed ||
    !order ||
    order.kind === "pass" ||
    order.kind === "break" ||
    order.kind === "assist"
  )
    return { type: "END_TURN" };
  const valid = legal(g, p, order, c);
  if (order.kind === "attack") {
    const targetId = valid ? order.targetId : closest(g, p, order.ability)?.id;
    if (targetId && (valid || legal(g, p, { ...order, targetId }, c)))
      return { type: "ATTACK", ability: order.ability, targetId };
  } else if (valid) {
    return order.kind === "paladin"
      ? { type: "CAST_PALADIN", ability: order.ability }
      : { type: "REVIVE", targetId: order.targetId };
  }
  return { type: "END_TURN" };
}

// Esta orden se ejecuta al cerrar el turno del héroe y no abre ruleta.
// Si alguien derribó el muro antes, el segundo héroe simplemente pasa.
export function breakWall(game: Game, actor: Player) {
  if (game.plan?.step !== "resolve" || game.actionUsed) return;
  const order = game.plan.orders.find((o) => o.playerId === actor.id)?.order;
  if (order?.kind !== "break" || !canBreak(game, actor, order)) return;
  const index = game.map.walls.findIndex((w) => same(w, order));
  const [wall] = game.map.walls.splice(index, 1);
  (game.dungeon!.broken ??= []).push(wall);
  addEvent(game, "WALL_BREAK", actor.name + " derriba el muro.", undefined, {
    actorId: actor.id,
    path: [wall],
  });
}

export function validatePlan(g: Game, content: Content) {
  const plan = g.plan;
  const check = (ok: unknown) =>
    requireRule(
      ok,
      "INCOMPATIBLE_SAVE",
      "La planificación guardada no corresponde a la ronda.",
    );
  check(!g.tactical || g.dungeon);
  check(
    !!plan === (!!g.tactical && g.status === "ACTIVE" && !g.dungeon?.treasure),
  );
  if (!plan) return;
  check(
    g.dungeon?.formation === 2 &&
      plan.since > 0 &&
      plan.since <= g.revision &&
      !g.pendingAttack,
  );
  const { moves, orders, traps, sprung, step, usedPotions } = plan;
  const front = plan.front;
  if (front !== undefined)
    check(
      Array.isArray(front) &&
        front.length === g.enemies.length &&
        g.enemies.every((enemy) =>
          front.some(
            (entry) =>
              entry?.enemyId === enemy.id &&
              ["N", "E", "S", "W"].includes(entry.facing),
          ),
        ),
    );
  else check(!g.dungeon?.broken);
  const players = living(g);
  check(players.some((p) => p.id === g.activePlayerId));
  const validIds = (ids: string[]) =>
    new Set(ids).size === ids.length &&
    ids.every((id) => g.players.some((p) => p.id === id));
  check(
    validIds(moves.map((m) => m.playerId)) &&
      validIds(orders.map((o) => o.playerId)) &&
      validIds(usedPotions),
  );
  // Mientras resuelve la compañía solo se pueden haber activado apoyos
  // de puestos anteriores. En una esquiva ya terminaron todos los héroes.
  const slot = (id: string) => g.players.find((p) => p.id === id)!.slot;
  const turn = g.enemySequence ? Infinity : slot(g.activePlayerId!);
  if (plan.boosts)
    check(
      step !== "attack" &&
        g.players.length > 1 &&
        plan.boosts.length > 0 &&
        validIds(plan.boosts) &&
        (step === "position"
          ? g.round > 1
          : plan.boosts.every((id) =>
              orders.some(
                ({ order, playerId }) =>
                  slot(playerId) < turn &&
                  order.kind === "assist" &&
                  order.mode === "boost" &&
                  order.targetId === id,
              ),
            )),
    );
  if (plan.interceptors)
    check(
      step === "resolve" &&
        plan.interceptors.length > 0 &&
        validIds(plan.interceptors) &&
        plan.interceptors.every(
          (id, i, ids) =>
            slot(id) < turn &&
            (!i || slot(ids[i - 1]) < slot(id)) &&
            orders.some(
              ({ playerId, order }) =>
                playerId === id &&
                order.kind === "assist" &&
                order.mode === "intercept",
            ),
        ),
    );
  const all = [...traps, ...sprung];
  check(
    all.length === trapCount(g) &&
      new Set(all.map(key)).size === all.length &&
      all.every(
        (pt) =>
          floor(g, pt) &&
          pt.x >= 2 &&
          pt.x < g.map.width - 1 &&
          !g.dungeon?.broken?.some((w) => same(w, pt)),
      ),
  );
  check(
    new Set(moves.map(key)).size === moves.length &&
      moves.every((m) => floor(g, m)),
  );
  if (step !== "resolve") {
    check(!g.wheel && !g.actionUsed && g.activePlayerId === players[0]?.id);
    if (step === "position")
      check(
        !orders.length &&
          moves.length < players.length &&
          moves.every((m) => {
            const p = players.find((hero) => hero.id === m.playerId);
            return (
              !m.moved && p && destinations(g, p).some((cell) => same(cell, m))
            );
          }),
      );
    else
      check(
        players.every((p) =>
          moves.some((m) => m.playerId === p.id && same(m, p)),
        ) && orders.length < players.length,
      );
  }
  for (const { order, playerId } of orders) {
    const hero = g.players.find((p) => p.id === playerId)!;
    check(moves.some((m) => m.playerId === playerId));
    if (step === "attack") check(hero.hp && legal(g, hero, order, content));
    if (
      step === "resolve" &&
      !g.actionUsed &&
      g.activePlayerId === playerId &&
      "ability" in order
    )
      check(canPay(hero, order.ability, content));
    if (order.kind === "attack")
      check(
        g.enemies.some((e) => e.id === order.targetId) &&
          (hero.classId !== "paladin" || order.ability === "basic"),
      );
    if (order.kind === "paladin") check(hero.classId === "paladin");
    if (order.kind === "assist" && step === "resolve") {
      const from = moves.find((m) => m.playerId === playerId)!;
      const to = moves.find((m) => m.playerId === order.targetId);
      check(to && to !== from && inAssistRange(g, from, to, order.mode));
    }
    if (order.kind === "break" && step === "resolve") {
      // Después de resolver órdenes el enemigo puede desplazar al héroe.
      // Su alcance se comprueba desde la posición que confirmó.
      const move = moves.find((m) => m.playerId === playerId)!;
      check(
        front &&
          distance(move, order) <= hero.stats.range &&
          ((g.dungeon?.broken?.some((w) => same(w, order)) &&
            clearPath(g, move, order)) ||
            canBreak(g, { ...hero, x: move.x, y: move.y }, order)),
      );
    }
    if (order.kind === "revive")
      check(
        order.targetId !== playerId &&
          g.players.some((p) => p.id === order.targetId),
      );
  }
  if (step === "resolve") {
    check(orders.length > 0 && moves.length === orders.length);
    check(
      players.every((p) =>
        orders.some(
          ({ playerId, order }) =>
            playerId === p.id ||
            (order.kind === "revive" && order.targetId === p.id),
        ),
      ),
    );
    if (g.wheel?.kind === "attack") {
      const pending = nextOrder(g, content);
      check(
        pending.type === "CAST_PALADIN"
          ? pending.ability === "ultimate" && g.wheel.ability === "ultimate"
          : pending.type === "ATTACK" &&
              pending.ability === g.wheel.ability &&
              pending.targetId === g.wheel.enemyId,
      );
    }
  }
}
