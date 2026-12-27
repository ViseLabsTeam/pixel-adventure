import { type ReactNode, useEffect, useRef, useState } from "react";
import { guide } from "@umbral/content";
import type { GameView, PlayerView } from "@umbral/protocol";
import { mimicTiming } from "./mimic";
import "./host-reaction.css";

type Scene = Pick<GameView, "id" | "stage" | "revision" | "roadStop"> & {
  dungeon?: Pick<NonNullable<GameView["dungeon"]>, "treasure" | "room">;
  players: Pick<PlayerView, "id" | "name" | "boon" | "charm">[];
};
type Line = {
  source: "council" | "deal" | "charm";
  text: string;
  delay?: number;
};

const approved = {
  merchant: "Una moneda por otro hechizo. Yo habría pedido dos.",
  curse: "Qué brillo tan hermoso. ¿Ya leyeron la letra chica?",
  altar: "Brindo por su valor. ¿Quién dijo que esto era vino?",
  secret: "Vaya. Había jurado que escondí bien esa llave.",
};
const trades = {
  weapon: "ahora sí van a oírte llegar.",
  chest: "si se abolla, el herrero no devuelve el oro.",
  potion: "agitala antes de perder los estribos.",
  gear: "te queda mejor que al dueño anterior.",
  sacrifice: "el altar acaba de aprender tu nombre.",
  rest: "descansá. Yo vigilo las sombras.",
  might: "hasta las piedras rezan por que fallen.",
  grace: "bailen entre las flechas. Yo llevo el compás.",
  blaze: "la brasa arde más al segundo trago.",
  bark: "vas a necesitar un hacha para sacarte esa corteza.",
  feather: "que esa pluma te haga bailar entre las flechas.",
  toss: "el cuervo lleva la cuenta de cada moneda.",
};
const charms = {
  stride: "cuidado dónde pisás con esas botas.",
  bastion: "que vengan ellos. La piedra sabe esperar.",
  chalice: "no preguntes quién llenó la copa.",
  moon: "cada esquive le roba un rayo a la luna.",
};

// Una sola frase por actualización. El resultado del Consejo tiene prioridad
// si una sincronización trae varias decisiones a la vez.
export function newHostLine(before: Scene, game: Scene): Line | undefined {
  const stop = game.roadStop;
  if (
    !stop ||
    before.id !== game.id ||
    before.revision >= game.revision ||
    !before.dungeon?.treasure ||
    !game.dungeon?.treasure ||
    before.stage !== game.stage ||
    before.dungeon.room !== game.dungeon.room ||
    before.roadStop?.kind !== stop.kind
  )
    return;
  const council = stop.council;
  if (council?.result && !before.roadStop.council?.result) {
    const source = "council";
    if (council.result === "won")
      return {
        source,
        text: "¡Mi oro! Entiendo que prefieran llevarse un recuerdo.",
      };
    if (council.result === "lost")
      return { source, text: "La casa agradece su generosidad." };
    if (council.result === "declined") {
      const yes = council.votes.filter((v) => v.accept).length;
      return {
        source,
        text:
          yes * 2 === council.votes.length
            ? "La mitad con coraje. La otra mitad con memoria."
            : yes
              ? "Tantos héroes y tan pocas ganas de tentar al destino."
              : "¿Ni un solo sí? Me van a arruinar la reputación.",
      };
    }
    if (council.kind !== "wager")
      return { source, text: approved[council.kind] };
  }
  const deal = stop.deals.at(-1);
  if (deal && stop.deals.length > before.roadStop.deals.length) {
    const player = game.players.find((p) => p.id === deal.playerId);
    if (!player) return;
    const { choice } = deal;
    const risk = choice === "risk";
    const comment = risk
      ? player.boon === "bite"
        ? "el cofre también tenía hambre."
        : "¡le arrancaste el premio de entre los dientes!"
      : trades[choice];
    return {
      source: "deal",
      text: player.name + ", " + comment,
      delay: risk ? mimicTiming.end : 0,
    };
  }
  const room = ((game.stage ?? 1) - 1) * 3 + game.dungeon.room;
  const owner = game.players.find(
    (p) =>
      p.charm?.room === room &&
      before.players.some(
        (prev) => prev.id === p.id && prev.charm?.room !== room,
      ),
  );
  if (owner?.charm && council?.result && stop.discovery)
    return {
      source: "charm",
      text: owner.name + ", " + charms[owner.charm.kind],
    };
}

export function HostReaction({
  game,
  children,
}: {
  game: GameView;
  children: ReactNode;
}) {
  const previous = useRef(game);
  const [line, setLine] = useState<Line>();
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (!line) return;
    const expiry = window.setTimeout(() => setLine(undefined), 6400);
    return () => window.clearTimeout(expiry);
  }, [line]);
  useEffect(() => {
    const next = newHostLine(previous.current, game);
    previous.current = game;
    if (!next) return;
    window.clearTimeout(timer.current);
    // El mimético revela el resultado en la mesa antes del comentario.
    if (next.delay)
      timer.current = window.setTimeout(() => setLine(next), next.delay);
    else setLine(next);
  }, [game]);
  if (!line) return children;
  return (
    <aside className="host-reaction" role="status" data-source={line.source}>
      <img src={guide.backdrop} alt="" />
      <div>
        <strong>{guide.name}</strong>«{line.text}»
      </div>
    </aside>
  );
}
