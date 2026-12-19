import { useEffect, useRef, useState } from "react";
import { classes } from "@umbral/content";
import type { GameView, EnemyView, PlayerView } from "@umbral/protocol";
import { effectSymbols } from "../ui/combat-effects";
import "./elite-combos.css";

const hints = [
  {
    source: "mage",
    finisher: "warrior",
    title: "Explosión de hielo",
    tip: "El Guerrero golpea a un enemigo congelado por el especial del Mago. Causa 6 de daño a los enemigos vecinos.",
  },
  {
    source: "druid",
    finisher: "archer",
    title: "Flecha de zarzas",
    tip: "La Arquera atraviesa al objetivo enredado por el especial de la Druida y alcanza hasta 3 casillas más.",
  },
  {
    source: "bard",
    finisher: "paladin",
    title: "Melodía sagrada",
    tip: "Con el Paladín vivo, el especial del Bardo otorga 8 de escudo al grupo si hace daño.",
  },
] as const;

export function ComboHint({
  player,
  game,
  enemy,
}: {
  player: PlayerView;
  game: GameView;
  enemy?: EnemyView;
}) {
  if (!game.dungeon) return null;
  const pair = hints.find(
    ({ source, finisher }) =>
      (source === player.classId || finisher === player.classId) &&
      [source, finisher].every((id) =>
        game.players.some((p) => p.classId === id && p.hp > 0),
      ),
  );
  const elite = enemy?.elite && effectSymbols[enemy.elite];
  if (!elite && !pair) return null;
  return (
    <details className="combo-hint">
      <summary>
        {elite && <span style={{ color: elite.color }}>★ {elite.name}</span>}
        {pair && <> ✦ {pair.title}</>}
      </summary>
      {elite && <p>{elite.detail}</p>}
      {pair && <p>{pair.tip}</p>}
    </details>
  );
}

const cues = {
  COMBO_ICE: {
    pair: hints[0],
    title: "Explosión de hielo",
    detail: "Mago + Guerrero",
    icon: "freeze",
    color: "#8feaff",
  },
  COMBO_PIERCE: {
    pair: hints[1],
    title: "Flecha de zarzas",
    detail: "Druida + Arquera",
    icon: "root",
    color: "#bcf986",
  },
  COMBO_MELODY: {
    pair: hints[2],
    title: "Melodía sagrada",
    detail: "Bardo + Paladín",
    icon: "melody",
    color: "#ffdd75",
  },
  DETONATE: {
    title: "Estallido",
    detail: "Élite explosivo",
    icon: "explosive",
    color: "#ff9a60",
  },
  RAISE_MINION: {
    title: "De entre los muertos",
    detail: "Élite nigromante",
    icon: "necromancer",
    color: "#e0a9ff",
  },
} as const;
type Notice = { id: string; kind: keyof typeof cues; result?: string };
export function comboResult(events: GameView["events"], index: number) {
  const cue = events[index];
  if (cue.kind === "COMBO_MELODY" && cue.amount)
    return "+" + cue.amount + " de escudo";
  if (cue.kind !== "COMBO_ICE" && cue.kind !== "COMBO_PIERCE") return;
  let damage = 0;
  for (let i = index + 1; events[i]?.kind === "STATUS_DAMAGE"; i++) {
    if (events[i].actorId === cue.actorId) damage += events[i].amount ?? 0;
  }
  return damage ? "+" + damage + " de daño extra" : "Sin blancos extra";
}
export function ComboAnnouncer({
  game,
  reducedMotion,
}: {
  game: GameView;
  reducedMotion: boolean;
}) {
  const previous = useRef(game.events.at(-1)?.id);
  const [notice, setNotice] = useState<Notice>();
  useEffect(() => {
    const from = previous.current;
    previous.current = game.events.at(-1)?.id;
    if (previous.current === from) return;
    // Las revisiones de conexión también pueden traer el historial recortado.
    const index = game.events.findIndex((event) => event.id === from);
    const fresh = game.events.slice(index + 1);
    const cue = fresh.find(
      (event) =>
        Object.hasOwn(cues, event.kind) &&
        (index >= 0 ||
          event.id.startsWith(game.id + ":" + game.revision + ":")),
    );
    if (cue)
      setNotice({
        id: cue.id,
        kind: cue.kind as Notice["kind"],
        result: comboResult(fresh, fresh.indexOf(cue)),
      });
  }, [game.events, game.id, game.revision]);
  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(undefined), 1950);
    return () => window.clearTimeout(timeout);
  }, [notice]);
  if (!notice || game.wheel) return null;
  const cue = cues[notice.kind];
  return (
    <div
      key={notice.id}
      role="status"
      className="combo-announcer"
      data-kind={notice.kind}
      data-still={reducedMotion}
      style={{ color: cue.color }}
    >
      <svg
        viewBox="0 0 48 48"
        width="58"
        height="58"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M24 2L46 24L24 46L2 24Z"
          fill="#101c20"
          stroke="currentColor"
          strokeWidth="2"
        />
        <path
          transform="translate(10 10) scale(1.4)"
          stroke="currentColor"
          strokeWidth="2"
          d={effectSymbols[cue.icon].path}
        />
      </svg>
      <div>
        <small>{cue.detail}</small>
        <strong>{cue.title}</strong>
        {notice.result && <b>{notice.result}</b>}
      </div>
      {"pair" in cue && (
        <span className="combo-duo" aria-hidden="true">
          {[cue.pair.source, cue.pair.finisher].map((id) => (
            <img key={id} alt="" src={classes[id].idlePortrait} />
          ))}
        </span>
      )}
      <div aria-hidden="true" className="combo-motes">
        {Array.from({ length: 12 }, (_, i) => (
          <i key={i} style={{ transform: "rotate(" + i * 30 + "deg)" }} />
        ))}
      </div>
    </div>
  );
}
