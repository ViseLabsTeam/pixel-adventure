import { useEffect, useRef, useState } from "react";
import { classes } from "@umbral/content";
import type { GameView, EnemyView, PlayerView } from "@umbral/protocol";
import { effectSymbols } from "../ui/combat-effects";
import "./elite-combos.css";

const hints = [
  {
    source: "mage",
    finisher: "warrior",
    effect: "freeze",
    title: "Explosión de hielo",
    tip: "El Guerrero golpea a un enemigo congelado por el especial del Mago. Causa 6 de daño a los enemigos vecinos.",
  },
  {
    source: "druid",
    finisher: "archer",
    effect: "root",
    title: "Flecha de zarzas",
    tip: "La Arquera atraviesa al objetivo enredado por el especial de la Druida y alcanza hasta 3 casillas más.",
  },
  {
    source: "bard",
    finisher: "paladin",
    effect: null,
    title: "Melodía sagrada",
    tip: "Con el Paladín vivo, el especial del Bardo otorga 8 de escudo al grupo si hace daño.",
  },
  {
    source: "warrior",
    finisher: "bard",
    effect: "burn",
    title: "Acorde de brasas",
    tip: "La ulti del Guerrero quema. El básico o la ulti del Bardo consume la quemadura y suma 6 de daño al blanco y 3 a cada enemigo contiguo en cruz.",
  },
  {
    source: "archer",
    finisher: "paladin",
    effect: "mark",
    title: "Juicio celeste",
    tip: "El especial de la Arquera marca. El básico o la ulti del Paladín consume la marca y suma 5 de daño al blanco y 4 al enemigo visible más cercano a dos casillas o menos.",
  },
  {
    source: "warrior",
    finisher: "necromancer",
    effect: "sunder",
    title: "Fractura espectral",
    tip: "El especial del Guerrero rompe la armadura. Si el blanco sobrevive al básico o la ulti del Nigromante, consume la rotura y recibe 9 de daño extra.",
  },
  {
    source: "archer",
    finisher: "druid",
    effect: "bleed",
    title: "Flor de sangre",
    tip: "La ulti de la Arquera causa sangrado. Si el blanco sobrevive al básico o la ulti de la Druida, consume el sangrado y recibe 5 de daño extra. La Arquera recupera los PV que pierde el blanco con ese daño.",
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
  // Solo mostramos estados que ya existen en el tablero público. Una orden
  // de otro viajero aún sin resolver nunca anticipa una combinación.
  const pairs = hints.flatMap((pair) => {
    const { source, finisher, effect } = pair;
    if (effect && effect !== "freeze" && effect !== "root" && !game.field)
      return [];
    if (player.classId !== source && player.classId !== finisher) return [];
    const origin = enemy?.effects?.find((e) => e.kind === effect)?.sourceId;
    const caster =
      game.players.find((p) => p.classId === source && p.id === origin) ??
      game.players.find((p) => p.classId === source && p.hp > 0);
    if (
      !caster ||
      !game.players.some((p) => p.classId === finisher && p.hp > 0)
    )
      return [];
    const primed =
      player.classId === finisher &&
      enemy &&
      enemy.hp > 0 &&
      enemy.effects?.some((e) => e.kind === effect && e.sourceId === caster.id);
    return caster.hp > 0 || primed ? [{ ...pair, primed }] : [];
  });
  const ready = pairs.find((p) => p.primed);
  const first = ready ?? pairs[0];
  const elite = enemy?.elite && effectSymbols[enemy.elite];
  if (!elite && !first) return null;
  return (
    <details className="combo-hint">
      <summary>
        {elite && <span style={{ color: elite.color }}>★ {elite.name}</span>}
        {first && (
          <span data-primed={!!ready}>
            {" "}
            ✦ {first.title}
            {ready && " · Preparado"}
            {pairs.length > 1 && " +" + (pairs.length - 1)}
          </span>
        )}
      </summary>
      {elite && <p>{elite.detail}</p>}
      {pairs.map((pair) => (
        <p key={pair.title}>
          {pairs.length > 1 && (
            <strong data-primed={!!pair.primed}>{pair.title} · </strong>
          )}
          {pair.tip}
        </p>
      ))}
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
  COMBO_EMBERS: {
    pair: hints[3],
    title: hints[3].title,
    detail: "Guerrero + Bardo",
    icon: "burn",
    color: "#ff9a56",
  },
  COMBO_JUDGMENT: {
    pair: hints[4],
    title: hints[4].title,
    detail: "Arquera + Paladín",
    icon: "mark",
    color: "#afeaff",
  },
  COMBO_SHATTER: {
    pair: hints[5],
    title: hints[5].title,
    detail: "Guerrero + Nigromante",
    icon: "sunder",
    color: "#e1b4ff",
  },
  COMBO_BLOOM: {
    pair: hints[6],
    title: hints[6].title,
    detail: "Arquera + Druida",
    icon: "bleed",
    color: "#ffabb4",
  },
  ASSIST_GUARD: {
    title: "Protección",
    detail: "Apoyo",
    icon: "melody",
    color: "#ffda7b",
  },
  ASSIST_INTERCEPT: {
    title: "Intercepción",
    detail: "Apoyo",
    icon: "armored",
    color: "#afeaff",
  },
  ASSIST_BOOST: {
    title: "Impulso",
    detail: "Apoyo",
    icon: "root",
    color: "#aff9c1",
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
  if (cue.kind.startsWith("ASSIST_")) return cue.text;
  if (cue.kind === "COMBO_MELODY" && cue.amount)
    return "+" + cue.amount + " de escudo";
  if (!cue.kind.startsWith("COMBO_")) return;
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
  if (!notice || (game.wheel && !notice.kind.startsWith("ASSIST_")))
    return null;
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
