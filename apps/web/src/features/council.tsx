import type { GameView } from "@umbral/protocol";
import { ChamberBanner } from "./secret-room";
import "./council.css";

const offers = {
  merchant: {
    name: "Mercader de la niebla",
    description:
      "Quien tenga una moneda y le falte recurso paga 1 y recupera hasta 100.",
    outcome: "Trato cerrado · Reservas recargadas",
    color: "#ffc361",
    shape: "M4 1h4v1h1v1H8v1H4V3H3V2h1zM3 5h6v1h1v1h1v3h-1v1H2v-1H1V7h1V6h1z",
  },
  altar: {
    name: "Altar de sangre",
    description:
      "Todo el grupo entra con el 75% de vida y gana +3 de daño durante la próxima fase.",
    outcome: "Pacto sellado · +3 de daño",
    color: "#ff8875",
    shape: "M5 0h2v2h1v1h1v3H8v1H4V6H3V3h1V2h1zM1 8h10v1h-1v1h1v1H1v-1h1V9H1z",
  },
  secret: {
    name: "Habitación secreta",
    description:
      "Tras la puerta hay un tesoro. Si entran, cada viajero recibe 2 monedas.",
    outcome: "Tesoro encontrado · +2 monedas por viajero",
    color: "#82ddc8",
    shape: "M4 1h4v1h2v1h1v8H8V4H7V3H5v1H4v7H1V3h1V2h2zM5 8h2v1H5z",
  },
  wager: {
    name: "El dado del Anfitrión",
    description:
      "Una apuesta para todos. 50% de ganar 3 monedas por persona y 50% de perder 1, sin deudas.",
    outcome: "Apuesta cerrada",
    color: "#9acaff",
    shape:
      "M2 1h8v1h1v8h-1v1H2v-1H1V2h1zM3 3v2h2V3zM7 7v2h2V7zM3 7v2h2V7zM7 3v2h2V3z",
  },
  curse: {
    name: "Maldición del umbral",
    description:
      "La pieza del cofre de cada viajero se vuelve legendaria. Equipada da +3 de daño y −2 a ambas defensas. Todos entran con 75% de vida.",
    outcome: "Botín legendario · La maldición queda en la pieza",
    color: "#e7aaff",
    shape:
      "M3 1h6v1h1v1h1v5H9v3H8V9H7v2H5V9H4v2H3V8H1V3h1V2h1zM3 4v2h2V4zM7 4v2h2V4z",
  },
};

const terms = {
  merchant: offers.merchant,
  altar: {
    description:
      "+3 de daño durante la próxima fase. Todo el grupo entra con el 60% de vida. Los riesgos personales se acumulan.",
    outcome: "Pacto sellado · +3 de daño y −40% de vida inicial",
  },
  secret: {
    description:
      "Cada viajero gana 2 monedas y pierde hasta 100 de recurso, incluso si ya lleva 50 monedas. Si no hay otro pasaje, se abre la Cripta de los ecos.",
    outcome: "Puerta abierta · +2 monedas y hasta −100 de recurso",
  },
  wager: {
    description:
      "Una tirada para todos. 50% de ganar 3 monedas y 50% de perder hasta 3 monedas y 100 de recurso por viajero.",
    outcome: offers.wager.outcome,
  },
  curse: {
    description:
      "El botín se vuelve legendario. Equipado da +3 de daño y −2 a ambas defensas. Todos entran con el 60% de vida. Se acumula con riesgos personales.",
    outcome: "Botín maldito · −40% de vida inicial",
  },
};

export type CouncilView = Pick<GameView, "roadStop" | "tactical"> & {
  players: { id: string }[];
};

export function Council({
  game,
  playerId,
  disabled,
  vote,
}: {
  game: CouncilView;
  playerId?: string;
  disabled?: boolean;
  vote?: (accept: boolean) => void;
}) {
  const c = game.roadStop?.council;
  if (!c) return null;
  const offer = offers[c.kind];
  const deal = game.tactical ? terms[c.kind] : offer;
  const mine = c.votes.find((v) => v.playerId === playerId);
  const yes = c.votes.filter((v) => v.accept).length;
  const no = c.votes.length - yes;
  const outcome =
    c.result === "won"
      ? "¡Ganaron! · +3 monedas por viajero"
      : c.result === "lost"
        ? game.tactical
          ? "Apuesta perdida · Hasta −3 monedas y −100 de recurso por viajero"
          : "Gana el Anfitrión · −1 moneda por viajero"
        : c.result === "declined"
          ? (yes === no ? "Empate · " : "") + "Propuesta rechazada"
          : c.result === "passed"
            ? deal.outcome
            : null;
  const votes = c.votes.length + "/" + game.players.length + " votos";
  if (playerId && mine) {
    return (
      <details className="council-ribbon" data-kind={c.kind}>
        <summary>
          <span>{offer.name}</span>
          <span>
            {yes} sí · {no} no
          </span>
          <strong aria-live="polite">
            {outcome ?? votes + " · Esperando al grupo"}
          </strong>
        </summary>
        <p>{deal.description}</p>
        <small>Votaste {mine.accept ? "a favor" : "en contra"}.</small>
      </details>
    );
  }
  return (
    <section
      className="party-council"
      data-table={!playerId}
      data-kind={c.kind}
      aria-label="Votación de la compañía"
    >
      <div className="council-seal">
        <svg aria-hidden="true" viewBox="0 0 12 12" shapeRendering="crispEdges">
          <path fill={offer.color} fillRule="evenodd" d={offer.shape} />
        </svg>
        <h2>{offer.name}</h2>
      </div>
      {!playerId && c.result && game.roadStop?.discovery ? (
        <ChamberBanner room={game.roadStop.discovery} />
      ) : (
        <p>{deal.description}</p>
      )}
      <div className="council-count" aria-live="polite">
        <span>
          {yes} sí · {no} no
        </span>
        <strong>{outcome ?? votes + " · En empate se pasa"}</strong>
      </div>
      {playerId && vote && !mine && !c.result && (
        <div className="council-votes">
          <button
            type="button"
            className="button gold"
            disabled={disabled}
            onClick={() => vote(true)}
          >
            Votar a favor
          </button>
          <button
            type="button"
            className="button"
            disabled={disabled}
            onClick={() => vote(false)}
          >
            Votar en contra
          </button>
        </div>
      )}
    </section>
  );
}
