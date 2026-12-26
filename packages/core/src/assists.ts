import type { Game, Player, Point } from "./index";
import { addEvent } from "./combat";
import { clearPath, distance } from "./targeting";

const ranges = { guard: 3, intercept: 1, boost: 3 };

export type Assist = {
  kind: "assist";
  mode: keyof typeof ranges;
  targetId: string;
};

export function inAssistRange(
  game: Game,
  actor: Point,
  ally: Point,
  mode: Assist["mode"],
) {
  return distance(actor, ally) <= ranges[mode] && clearPath(game, actor, ally);
}

export function assistTarget(game: Game, actor: Player, order: Assist) {
  return game.players.find(
    (p) =>
      p.id === order.targetId &&
      p.id !== actor.id &&
      p.hp > 0 &&
      !p.crossed &&
      (order.mode !== "guard" || (p.comboShield ?? 0) < 8) &&
      inAssistRange(game, actor, p, order.mode),
  );
}

// Se activa al llegar la iniciativa del ayudante. Nunca se cambia de aliado
// si cae o queda fuera de alcance durante la resolución.
export function assist(game: Game, actor: Player) {
  const plan = game.plan;
  if (plan?.step !== "resolve" || game.actionUsed) return;
  const order = plan.orders.find((o) => o.playerId === actor.id)?.order;
  if (order?.kind !== "assist") return;
  const ally = assistTarget(game, actor, order);
  if (!ally) return;
  const detail = { actorId: actor.id, targetId: ally.id };
  if (order.mode === "guard") {
    const amount = 8 - (ally.comboShield ?? 0);
    ally.comboShield = 8;
    addEvent(
      game,
      "ASSIST_GUARD",
      actor.name +
        " protege a " +
        ally.name +
        " con +" +
        amount +
        " de escudo.",
      undefined,
      { ...detail, amount },
    );
  } else if (order.mode === "boost") {
    if (plan.boosts?.includes(ally.id)) return;
    (plan.boosts ??= []).push(ally.id);
    addEvent(
      game,
      "ASSIST_BOOST",
      actor.name + " impulsa a " + ally.name + " · +2 pasos la próxima ronda.",
      undefined,
      { ...detail, amount: 2 },
    );
  } else {
    (plan.interceptors ??= []).push(actor.id);
    addEvent(
      game,
      "ASSIST_INTERCEPT",
      actor.name + " cubrirá el próximo golpe a " + ally.name + ".",
      undefined,
      detail,
    );
  }
}

// Una sola intercepción por golpe, antes de la pasiva del Paladín.
// Con varios protectores se usa el orden en que actuaron, nunca el de envío.
export function interceptHit(game: Game, target: Player, amount: number) {
  const plan = game.plan;
  if (!amount || !plan?.interceptors) return;
  for (const [i, id] of plan.interceptors.entries()) {
    const order = plan.orders.find((o) => o.playerId === id)?.order;
    if (
      order?.kind !== "assist" ||
      order.mode !== "intercept" ||
      order.targetId !== target.id
    )
      continue;
    const guard = game.players.find(
      (p) => p.id === id && p.hp > 0 && !p.crossed,
    );
    if (!guard || distance(guard, target) !== 1) continue;
    plan.interceptors.splice(i, 1);
    if (!plan.interceptors.length) delete plan.interceptors;
    return { guard, share: amount };
  }
}
