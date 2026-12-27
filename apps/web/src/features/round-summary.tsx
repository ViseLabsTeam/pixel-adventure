import { useRef, useState } from "react";
import {
  ChevronRight,
  HandHeart,
  HeartPulse,
  Shield,
  Skull,
  Swords,
  X,
} from "lucide-react";
import { classes } from "@umbral/content";
import type { GameView, PlayerView } from "@umbral/protocol";
import "./round-summary.css";

type Summary = NonNullable<GameView["roundSummary"]>;
type Hero = Summary["heroes"][number];
type Stat = Exclude<keyof Hero, "playerId">;
type Party = Pick<PlayerView, "id" | "name" | "slot" | "classId">[];

const highlights = [
  ["damageDealt", "Infligido", Swords],
  ["damageTaken", "Recibido", Shield],
  ["healing", "Curado", HeartPulse],
  ["kills", "Bajas", Skull],
  ["assists", "Apoyos", HandHeart],
] as const;

const columns = [
  ["damageDealt", "Daño infligido"],
  ["damageTaken", "Daño recibido"],
  ["healing", "PV curados"],
  ["kills", "Bajas"],
  ["criticals", "Críticos"],
  ["dodges", "Esquives"],
  ["revives", "Rescates"],
  ["assists", "Apoyos"],
] as const;

function total(summary: Summary, key: Stat) {
  return summary.heroes.reduce((n, hero) => n + hero[key], 0);
}

export function RoundLedger({
  summary,
  players,
}: {
  summary: Summary;
  players: Party;
}) {
  return (
    <div
      className="round-scroll"
      role="region"
      aria-label="Resultados por viajero"
      tabIndex={0}
    >
      <table aria-label={"Resultados de la ronda " + summary.round}>
        <thead>
          <tr>
            <th scope="col">Viajero</th>
            {columns.map(([key, label]) => (
              <th scope="col" key={key}>
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {players.map((player) => {
            const row = summary.heroes.find(
              (hero) => hero.playerId === player.id,
            );
            if (!row) return null;
            return (
              <tr key={player.id}>
                <th scope="row">
                  {player.name}
                  <small>
                    J{player.slot + 1} · {classes[player.classId].name}
                  </small>
                </th>
                {columns.map(([key]) => (
                  <td key={key} data-stat={key} data-zero={row[key] === 0}>
                    {row[key]}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Grupo</th>
            {columns.map(([key]) => (
              <td key={key}>{total(summary, key)}</td>
            ))}
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

function RoundCard({
  summary,
  players,
  planning,
}: {
  summary: Summary;
  players: Party;
  planning: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const label = "Resumen de ronda " + summary.round;
  const numbers = highlights
    .map(([key, title, Icon]) => ({
      key,
      title,
      Icon,
      value: total(summary, key),
    }))
    .filter(({ key, value }) => key !== "assists" || value > 0);
  const description = numbers
    .map(({ title, value }) => title + " " + value)
    .join(" · ");
  return (
    <div className="round-summary">
      <button
        type="button"
        className="round-summary-trigger"
        aria-haspopup="dialog"
        aria-label={"Ver resumen de ronda " + summary.round}
        aria-description={description}
        onClick={() => {
          setOpen(true);
          dialog.current?.showModal();
        }}
      >
        <strong>
          Ronda {summary.round}
          <small>
            Detalle <ChevronRight size={13} aria-hidden />
          </small>
        </strong>
        {numbers.map(({ key, title, Icon, value }) => (
          <span key={key} data-stat={key}>
            <b>
              <Icon size={15} aria-hidden />
              {value}
            </b>
            <small>{title}</small>
          </span>
        ))}
      </button>
      <dialog
        ref={dialog}
        className="round-summary-dialog"
        aria-label={label}
        onClose={() => setOpen(false)}
      >
        <form method="dialog">
          <h2>{label}</h2>
          <button aria-label="Cerrar resumen">
            <X size={20} aria-hidden />
          </button>
        </form>
        <p>
          <b>
            {summary.combos} {summary.combos === 1 ? "combo" : "combos"}
          </b>
          {planning && <span>El reloj de la mesa sigue corriendo.</span>}
        </p>
        {open && <RoundLedger summary={summary} players={players} />}
      </dialog>
    </div>
  );
}

export function RoundSummary({ game }: { game: GameView }) {
  const summary = game.roundSummary;
  if (
    !summary ||
    game.wheel ||
    game.paused ||
    game.animationPending ||
    game.plan?.step === "resolve"
  )
    return null;
  // Un cambio de etapa cierra el diálogo, una confirmación de otro viajero no.
  return (
    <RoundCard
      key={game.id + "-" + summary.round + "-" + game.plan?.since}
      summary={summary}
      players={game.players}
      planning={!!game.plan}
    />
  );
}
