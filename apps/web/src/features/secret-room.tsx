import { useRef, useState } from "react";
import { ChevronRight, X } from "lucide-react";
import type { GameView, PlayerView } from "@umbral/protocol";
import "./secret-room.css";

type Kind = NonNullable<PlayerView["charm"]>["kind"];
type Discovery = NonNullable<NonNullable<GameView["roadStop"]>["discovery"]>;
const chambers = {
  crypt: {
    title: "Cripta de los ecos",
    label: "Pasaje secreto",
    text: "Dos guardianes de piedra custodian los pasos de la compañía.",
    offers: ["stride", "bastion"],
  },
  forge: {
    title: "Forja de los juramentos",
    label: "Pasaje del jefe",
    text: "La fragua despierta con la caída del jefe. Elegí qué poder llevarte.",
    offers: ["chalice", "moon"],
  },
  eclipse: {
    title: "Altar del eclipse",
    label: "Evento excepcional",
    text: "Entregá 100 de recurso por una reliquia y 4 monedas. Máximo de 50 monedas.",
    offers: ["chalice", "stride"],
  },
  comet: {
    title: "Pozo de la estrella",
    label: "Evento excepcional",
    text: "Entregá 2 monedas por una reliquia y hasta 150 de recurso.",
    offers: ["moon", "bastion"],
  },
} as const;
const charms = {
  stride: {
    name: "Botas del errante",
    text: "Hasta 5 pasos. Las trampas suman 3 de daño antes de la vulnerabilidad.",
    path: "M4 1h7v8h2v2h2v4H2v-4h2zM5 3v2h5V3zM3 12v1h10v-1z",
  },
  bastion: {
    name: "Escudo de piedra",
    text: "Si no te movés en la formación, recibís 3 menos de daño por golpe directo.",
    path: "M1 2h4V1h6v1h4v8h-2v2h-2v2H9v1H7v-1H5v-2H3v-2H1zM7 4v2H4v2h3v4h2V8h3V6H9V4z",
  },
  chalice: {
    name: "Cáliz de sangre",
    text: "Recuperás hasta 3 PV por cada baja propia. Los enemigos que ya revivieron no cuentan.",
    path: "M1 2h14v5h-3v2H9v4h3v2H4v-2h3V9H4V7H1zM2 3v3h2V3zm10 0v3h2V3zM6 3v3h4V3z",
  },
  moon: {
    name: "Luna hueca",
    text: "Cada vez que esquivás, recuperás hasta 50 de recurso. También funciona al contraatacar.",
    path: "M5 1h5v1H8v2H6v5h2v2h5V9h2v3h-2v2h-3v1H5v-2H3v-2H1V5h2V3h2zm6 1h1v2h2v1h-2v2h-1V5H9V4h2z",
  },
};
function Icon({ kind }: { kind: Kind }) {
  return (
    <svg
      viewBox="0 0 16 16"
      width="32"
      height="32"
      aria-hidden="true"
      shapeRendering="crispEdges"
    >
      <path d={charms[kind].path} fill="currentColor" fillRule="evenodd" />
    </svg>
  );
}

export function EquippedCharm({ kind }: { kind: Kind }) {
  const item = charms[kind];
  return (
    <section className="keepsake">
      <Icon kind={kind} />
      <div>
        <b>{item.name}</b>
        <p>{item.text}</p>
      </div>
    </section>
  );
}

function ChamberArt({ room }: { room: Discovery }) {
  const night = room === "eclipse" || room === "comet";
  return (
    <svg
      viewBox="0 0 160 52"
      className="chamber-art"
      aria-hidden="true"
      shapeRendering="crispEdges"
    >
      <rect width="160" height="52" fill="#0c111d" />
      <path fill="currentColor" opacity=".15" d="M20 9h120v33H20z" />
      {Array.from({ length: 28 }, (_, i) => (
        <rect
          key={i}
          x={8 + ((i * 31) % 142)}
          y={3 + ((i * 17) % 33)}
          width="1"
          height="1"
          fill="currentColor"
          opacity={i % 3 ? ".6" : "1"}
        />
      ))}
      <path fill="#363340" d="M0 43h160v9H0zM55 43v-4h50v4zm6-4v-4h38v4z" />
      <path fill="#181925" d="M0 45h160v2H0zM30 48h24v2H30zm73 0h43v2h-43z" />
      <path
        fill="currentColor"
        d="M57 39h46v1H57zm6-4h34v1H63zM51 43h58v1H51z"
      />
      {[-1, 1].map((s) => (
        <g key={s} transform={"translate(80 0) scale(" + s + " 1)"}>
          <path fill="#292735" d="M30 0h35v5H48v29h6v9H25v-9h5z" />
          <path
            fill="#514555"
            d="M29 5h21v4H29zM32 10h4v22h-4zm-4 24h23v4H28z"
          />
          <path fill="#8f7460" d="M29 9h19v1H29zm-1 29h23v1H28z" />
          <path
            fill="currentColor"
            d="M32 12h2v19h-2zm-11 9v3h2v4h-2v2h-5v-2h-2v-5h2v-4h2v-4h1v6z"
          />
          <path fill="#fff1bf" d="M18 22h1v4h2v3h-5v-4h2z" />
          <path fill="#8f7460" d="M13 30h11v2h-3v3h-2v7h-2v-7h-2v-3h-2z" />
        </g>
      ))}
      {night ? (
        <>
          <circle cx="80" cy="17" r="11" fill="currentColor" />
          <circle
            cx={room === "comet" ? 85 : 80}
            cy="16"
            r="9"
            fill="#100f21"
          />
          <path fill="#fff3db" d="M79 26h2v4h4v1h-4v3h-2v-3h-4v-1h4z" />
        </>
      ) : (
        <>
          <path
            fill="#11101d"
            stroke="currentColor"
            d="M70 34V15h3v-4h4V8h6v3h4v4h3v19z"
          />
          <path
            fill="currentColor"
            d="M79 16h2v3h2v3h2v1h-2v3h-2v3h-2v-3h-2v-3h-2v-1h2v-3h2z"
          />
          <path fill="#fff6dc" d="M79 20h2v5h-2z" />
        </>
      )}
    </svg>
  );
}
export function ChamberBanner({ room }: { room: Discovery }) {
  const c = chambers[room];
  return (
    <p className="chamber-banner" data-room={room}>
      <b>✦ {c.title}</b> · Elegí una reliquia en tu control o seguí de largo.
    </p>
  );
}

export function SecretRoom({
  game,
  player,
  disabled,
  choose,
}: {
  game: GameView;
  player: PlayerView;
  disabled: boolean;
  choose: (kind: Kind) => void;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const [picked, pick] = useState<Kind>();
  const room = game.roadStop?.discovery;
  if (!room || !game.roadStop?.council?.result) return null;
  const c = chambers[room];
  const current = player.charm;
  if (current?.room === (game.stage! - 1) * 3 + game.dungeon!.room)
    return <EquippedCharm kind={current.kind} />;
  const cost =
    room === "comet" && (player.coins ?? 0) < 2
      ? "Necesitás 2 monedas"
      : room === "eclipse" && player.resource < 100
        ? "Necesitás 100 de recurso"
        : "";
  return (
    <div className="secret-room" data-room={room}>
      <button
        type="button"
        className="chamber-door"
        disabled={disabled}
        onClick={() => {
          pick(undefined);
          modal.current?.showModal();
        }}
      >
        <ChamberArt room={room} />
        <span>
          <small>{c.label}</small>
          <b>{c.title}</b>Elegir reliquia · Opcional
        </span>
        <ChevronRight size={19} />
      </button>
      <dialog className="chamber-dialog" ref={modal} aria-label={c.title}>
        <button
          type="button"
          className="chamber-close"
          aria-label="Salir de la sala"
          onClick={() => modal.current?.close()}
        >
          <X size={18} />
        </button>
        <ChamberArt room={room} />
        <small>{c.label}</small>
        <h2>{c.title}</h2>
        <p>{c.text}</p>
        {c.offers.map((k) => (
          <button
            type="button"
            key={k}
            className="chamber-option"
            aria-pressed={picked === k}
            onClick={() => pick(k)}
          >
            <Icon kind={k} />
            <span>
              <b>{charms[k].name}</b>
              {charms[k].text}
            </span>
          </button>
        ))}
        <p>
          {current
            ? "Reemplaza tu reliquia actual · " + charms[current.kind].name
            : "Llevás una hasta cambiarla o terminar la expedición."}
        </p>
        <button
          className="button gold"
          type="button"
          disabled={disabled || !picked || !!cost}
          onClick={() => picked && choose(picked)}
        >
          {cost || "Confirmar reliquia"}
        </button>
        {game.storageError && <p role="alert">Esperando al servidor…</p>}
      </dialog>
    </div>
  );
}
