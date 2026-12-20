import { useCallback, useEffect, useRef, useState } from "react";
import { classes, combatPresentation } from "@umbral/content";
import type { GameView } from "@umbral/protocol";
import { battleSpeed } from "@umbral/protocol";
import { DiceRoll } from "../ui/dice-roll";

type GameEvent = GameView["events"][number];
type Roll = {
  event: GameEvent;
  revision: number;
  kind: "movement" | "d20" | "d6" | "attack";
  actorName: string;
  actorLabel: string;
  portrait?: string;
  result: string;
};

export function isRoll(event: GameEvent) {
  return (
    ["DICE", "ATTACK_D20", "ATTACK_MISS_ROLL", "ATTACK_D6"].includes(
      event.kind,
    ) ||
    (Boolean(event.actorId && event.targetId) &&
      ["ENEMY", "MISS"].includes(event.kind))
  );
}

export function describeDamage(
  game: Pick<GameView, "id" | "events">,
  event: GameEvent,
  targetName?: string,
) {
  const amount = event.amount ?? 0;
  if ((event.kind === "ATTACK_D6" || event.surprise) && event.actorId) {
    // IDs encode campaign, revision, sequence and kind. Reactions may appear
    // between individual hits, and the D6 already carries the combined damage.
    const prefix = event.id.slice(
      0,
      event.id.indexOf(":", game.id.length + 1) + 1,
    );
    const start = game.events.findIndex((item) => item.id === event.id);
    const targets = new Set<string>();
    if (start >= 0 && prefix) {
      for (const item of game.events.slice(start + 1)) {
        if (!item.id.startsWith(prefix) || item.actorId !== event.actorId)
          continue;
        if (item.kind === "ATTACK_D6") break;
        if (item.kind === "ATTACK" && item.targetId) targets.add(item.targetId);
      }
    }
    if (targets.size > 1)
      return `${amount} de daño total · ${targets.size} enemigos`;
  }
  return `${amount} de daño a ${targetName ?? "su objetivo"}`;
}

function describeRoll(game: GameView, event: GameEvent): Roll {
  const player = game.players.find((item) => item.id === event.actorId);
  const enemy = game.enemies.find((item) => item.id === event.actorId);
  const target = [...game.players, ...game.enemies].find(
    (item) => item.id === event.targetId,
  );
  const kind =
    event.kind === "DICE"
      ? "movement"
      : event.dice?.length === 2
        ? "attack"
        : event.kind === "ATTACK_D6"
          ? "d6"
          : ["ATTACK_D20", "ATTACK_MISS_ROLL"].includes(event.kind)
            ? "d20"
            : "attack";
  return {
    event,
    revision: game.revision,
    kind,
    actorName: player?.name ?? enemy?.name ?? event.text.split(":")[0],
    actorLabel: player ? classes[player.classId].name : "Enemigo",
    portrait: player ? classes[player.classId].portrait : undefined,
    result:
      kind === "movement"
        ? event.text.split(": ").slice(1).join(": ") || event.text
        : event.outcome === "dodge"
          ? `${target?.name ?? "El objetivo"} esquivó el ataque.`
          : ["MISS", "ATTACK_MISS_ROLL"].includes(event.kind)
            ? "El ataque falló"
            : event.surprise
              ? "Sorpresa ×1,50 · " + describeDamage(game, event, target?.name)
              : kind === "d20"
                ? "Impactó. Ahora tirá el D6."
                : describeDamage(game, event, target?.name),
  };
}

function RollCard({
  speed,
  roll,
  reveal,
  reducedMotion,
  onFinished,
}: {
  speed: number;
  roll: Roll;
  reveal: boolean;
  reducedMotion: boolean;
  onFinished: () => void;
}) {
  const [resolved, setResolved] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const markResolved = useCallback(() => setResolved(true), []);

  useEffect(() => {
    if (!resolved) return;
    const leaveTimer = window.setTimeout(() => setLeaving(true), 900 / speed);
    const finishTimer = window.setTimeout(
      onFinished,
      combatPresentation.rollResultMs / speed,
    );
    return () => {
      window.clearTimeout(leaveTimer);
      window.clearTimeout(finishTimer);
    };
  }, [resolved, onFinished, speed]);

  return (
    <div
      className={`table-dice-spotlight ${leaving ? "leaving" : ""} ${reducedMotion ? "reduced" : ""}`}
      data-testid="table-dice"
      data-event-kind={roll.event.kind}
      role="status"
      aria-live="polite"
    >
      {roll.portrait && (
        <img className="table-dice-portrait" src={roll.portrait} alt="" />
      )}
      <div className="table-dice-content">
        <span className="eyebrow">
          {roll.actorLabel} ·{" "}
          {
            {
              movement: "Movimiento",
              d20: "Ataque",
              d6: "Daño",
              attack: "Ataque y daño",
            }[roll.kind]
          }
        </span>
        <strong>{roll.actorName} lanza los dados</strong>
        <DiceRoll
          speed={speed}
          event={roll.event}
          kind={roll.kind}
          reveal={reveal}
          reducedMotion={reducedMotion}
          onResolved={markResolved}
        />
        <p className={resolved ? "revealed" : ""}>
          {resolved ? roll.result : "El destino aún no está escrito"}
        </p>
      </div>
    </div>
  );
}

export function TableDiceSpotlight({
  game,
  resultHidden,
  reducedMotion,
}: {
  game: GameView;
  resultHidden: boolean;
  reducedMotion: boolean;
}) {
  const previousIds = useRef(new Set(game.events.map((event) => event.id)));
  const [queue, setQueue] = useState<Roll[]>([]);
  const finish = useCallback(() => setQueue((current) => current.slice(1)), []);

  useEffect(() => {
    const fresh = game.events.filter(
      (event) => !previousIds.current.has(event.id) && isRoll(event),
    );
    previousIds.current = new Set(game.events.map((event) => event.id));
    if (fresh.length)
      setQueue((current) => [
        ...current,
        ...fresh.map((event) => describeRoll(game, event)),
      ]);
  }, [game.events]);

  const roll = queue[0];
  if (!roll) return null;
  const reveal =
    game.revision > roll.revision ||
    (roll.kind === "attack" ? !resultHidden : true);
  return (
    <RollCard
      speed={game.tactical ? battleSpeed : 1}
      key={roll.event.id}
      roll={roll}
      reveal={reveal}
      reducedMotion={reducedMotion}
      onFinished={finish}
    />
  );
}
