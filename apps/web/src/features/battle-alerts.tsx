import { useEffect, useReducer } from "react";
import { HeartPulse, Timer, TriangleAlert, WifiOff } from "lucide-react";
import type {
  Battlefield,
  EnemyView,
  GameView,
  PlayerView,
} from "@umbral/protocol";
import { cellName, same } from "./field-tactics";
import "./battle-alerts.css";

const icons = {
  time: Timer,
  danger: TriangleAlert,
  rescue: HeartPulse,
  offline: WifiOff,
};
type Notice = { kind: keyof typeof icons; text: string };

type Hero = Pick<
  PlayerView,
  "id" | "slot" | "name" | "hp" | "crossed" | "x" | "y"
>;
// La mesa recibe únicamente datos públicos de planificación y presencia.
type TableState = Pick<
  GameView,
  | "status"
  | "paused"
  | "wheel"
  | "animationPending"
  | "storageError"
  | "turnDeadlineAt"
  | "onlinePlayerIds"
  | "dangerTiles"
> & {
  players: Hero[];
  plan?: Pick<NonNullable<GameView["plan"]>, "step" | "ready">;
};
type PhoneState = Omit<TableState, "plan"> &
  Pick<GameView, "serverNow" | "targets"> & {
    plan?: Pick<
      NonNullable<GameView["plan"]>,
      "step" | "ready" | "reviveTargets"
    >;
    enemies: Pick<EnemyView, "id" | "x" | "y" | "hp">[];
    field?: Pick<Battlefield, "threats">;
  };

function choosing(game: TableState) {
  if (
    game.status !== "ACTIVE" ||
    game.paused ||
    game.wheel ||
    game.storageError ||
    game.animationPending ||
    game.turnDeadlineAt === null ||
    !game.plan ||
    game.plan.step === "resolve"
  )
    return;
  return {
    step: game.plan.step,
    ready: game.plan.ready,
    deadline: game.turnDeadlineAt,
  };
}

const standing = (player: Hero) => player.hp > 0 && !player.crossed;
const inArea = (game: TableState, player: Hero) =>
  game.dangerTiles?.some((point) => same(point, player));

function phoneNotice(
  game: PhoneState,
  player: Hero,
  step: "position" | "attack",
  urgent: boolean,
): Notice | undefined {
  if (urgent) {
    const fallback =
      step === "position"
        ? "te quedás en " + cellName(player)
        : game.enemies.some((e) => e.hp > 0 && game.targets[e.id]?.valid)
          ? "hacés un básico"
          : "pasás sin atacar";
    return { kind: "time", text: "Confirmá o " + fallback };
  }
  if (step === "attack" && inArea(game, player))
    return {
      kind: "danger",
      text: "Ataque de área en " + cellName(player) + " · Ver Peligro",
    };

  const reviveTargets =
    step === "attack" ? game.plan?.reviveTargets : undefined;
  const fallen = game.players.find(
    (ally) =>
      !ally.hp &&
      !ally.crossed &&
      (reviveTargets
        ? reviveTargets.includes(ally.id)
        : Math.abs(player.x - ally.x) + Math.abs(player.y - ally.y) <= 1),
  );
  if (fallen)
    return {
      kind: "rescue",
      text:
        "J" +
        (fallen.slot + 1) +
        " cayó en " +
        cellName(fallen) +
        (step === "position" ? " · Quedate cerca" : " · Revisá el auxilio"),
    };
  const strong = game.field?.threats.find(
    (t) => t.kind === "strong" && t.targetId === player.id,
  );
  if (strong) {
    const enemy = game.enemies.find((e) => e.id === strong.enemyId && e.hp > 0);
    if (enemy)
      return {
        kind: "danger",
        text: "Posible golpe fuerte · Rival en " + cellName(enemy),
      };
  }
}

// El reloj visible ya cuenta los segundos. Solo cambia el aviso en los dos
// límites, incluso si no llega otra proyección durante la elección.
function useNoticePhase(due: number) {
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  const ms = due - performance.now();
  const next = ms > 5000 ? due - 5000 : ms > 0 ? due : null;
  useEffect(() => {
    if (next === null) return;
    const timer = window.setTimeout(
      refresh,
      Math.max(0, Math.ceil(next - performance.now())) + 1,
    );
    return () => window.clearTimeout(timer);
  }, [next]);
  return ms <= 0 ? "closed" : ms <= 5000 ? "urgent" : "normal";
}

export function PlanNotice({
  game,
  player,
  receivedAt,
  disabled,
}: {
  game: PhoneState;
  player: Hero;
  receivedAt: number;
  disabled: boolean;
}) {
  const plan = choosing(game);
  const due =
    !disabled && plan && standing(player) && !plan.ready.includes(player.id)
      ? receivedAt + (plan.deadline - game.serverNow)
      : 0;
  const phase = useNoticePhase(due);
  if (!plan || phase === "closed") return null;
  const notice = phoneNotice(game, player, plan.step, phase === "urgent");
  if (!notice) return null;
  const Icon = icons[notice.kind];
  return (
    <div
      className="plan-notice"
      data-notice={notice.kind}
      role="status"
      aria-atomic="true"
    >
      <Icon size={14} aria-hidden />
      <span>{notice.text}</span>
    </div>
  );
}

function tableNotice(game: TableState, secondsLeft: number) {
  const plan = choosing(game);
  if (!plan || secondsLeft <= 0) return;
  const active = game.players.filter(standing);
  const pending = active.filter((p) => !plan.ready.includes(p.id));
  if (!pending.length) return;
  const offline = pending.filter((p) => !game.onlinePlayerIds.includes(p.id));
  if (offline.length)
    return {
      kind: "offline",
      label: "Sin conexión",
      players: offline,
    } as const;
  if (secondsLeft <= 5)
    return {
      kind: "time",
      label: "Falta confirmar",
      players: pending,
    } as const;
  if (plan.step === "attack") {
    const danger = active.filter((p) => inArea(game, p));
    if (danger.length)
      return {
        kind: "danger",
        label: "Ataque de área",
        players: danger,
      } as const;
  }
}

export function TableNotice({
  game,
  secondsLeft,
}: {
  game: TableState;
  secondsLeft: number;
}) {
  const notice = tableNotice(game, secondsLeft);
  if (!notice) return null;
  const { kind, label, players } = notice;
  const Icon = icons[kind];
  const slots = players.map((p) => "J" + (p.slot + 1)).join(" ");
  const text =
    label + " · " + slots + (players.length === 1 ? " " + players[0].name : "");
  return (
    <span
      className="table-plan-notice"
      data-notice={kind}
      role="status"
      aria-atomic="true"
      title={text}
    >
      <Icon size={18} aria-hidden />
      <span>{text}</span>
    </span>
  );
}
