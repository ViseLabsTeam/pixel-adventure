import type { GameView, PlayerView } from "@umbral/protocol";
import "./road-stop.css";

type Stop = NonNullable<GameView["roadStop"]>;
type Choice = Stop["deals"][number]["choice"];
const stops: Record<
  Stop["kind"],
  { name: string; hint: string; choices: [Choice, string][]; art: string[] }
> = {
  merchant: {
    name: "Mercader errante",
    hint: "La compra va a tu bolsa o al cinturón. Una por viajero.",
    choices: [
      ["potion", "Furia · 1 moneda"],
      ["gear", "Equipo épico · 2 monedas"],
    ],
    art: [
      "..gggggggg..",
      ".rrwwrrwwrr.",
      "rrrwwrrwwrrr",
      "oooooooooooo",
      "..o......o..",
      "..o..gg..o..",
      "..o.ggww.o..",
      ".gggggggggg.",
      ".occoccooco.",
      ".oooooooooo.",
    ],
  },
  altar: {
    name: "Altar maldito",
    hint: "Empezás el próximo combate con el 75% de vida a cambio de +4 de daño durante esa fase.",
    choices: [["sacrifice", "Aceptar el pacto"]],
    art: [
      "...r....r...",
      "..rg....gr..",
      "..rr.rr.rr..",
      "...rgwwgr...",
      "....rwwr....",
      ".....rr.....",
      "..bbbbbbbb..",
      "...vsrrsv...",
      "...svrrvs...",
      ".ssbbbbbbss.",
    ],
  },
  smith: {
    name: "Herrero",
    hint: "Una runa activa por héroe. Grabarla reemplaza la anterior. Solo funciona con la pieza equipada.",
    choices: [
      ["weapon", "Arma · +2 daño"],
      ["chest", "Pecho · +2 defensas"],
    ],
    art: [
      "...wwww.....",
      "..bwbbb.....",
      "..bbsso.....",
      ".....oo.....",
      "....oo...gg.",
      "wwwwwwwwwwww",
      ".bbbbbbbbb..",
      "...ssssss...",
      "....sbbs....",
      "..bbbbbbbb..",
    ],
  },
  camp: {
    name: "Fogata",
    hint: "Descansá para recibir +2 de armadura y resistencia mágica durante la próxima fase.",
    choices: [["rest", "Avivar el fuego"]],
    art: [
      "......r.....",
      ".....rr...g.",
      "..r..rgr....",
      "..rrrgggr...",
      "..rrggggrr..",
      ".rrggwwggrr.",
      ".rrggwwwgrr.",
      "..rrggggrr..",
      ".ooccccccoo.",
      "cco......occ",
    ],
  },
  shrine: {
    name: "Santuario misterioso",
    hint: "La primera elección decide la bendición de todo el grupo para la próxima fase. Acuerden antes de tocar.",
    choices: [
      ["might", "Fuerza · +2 daño"],
      ["grace", "Gracia · +2 esquive"],
    ],
    art: [
      ".....ww.....",
      "..a.awwa.a..",
      "...awwwwb...",
      "..awwwaabb..",
      "...waaaab...",
      "....aaab....",
      ".a...bb..a..",
      "...gggggg...",
      "...sbggbs...",
      ".ssbbbbbbss.",
    ],
  },
  mimic: {
    name: "Cofre mimético",
    hint: "50% de conseguir un arma legendaria para tu clase. Si te muerde, empezás la próxima fase con el 75% de vida.",
    choices: [["risk", "Arriesgarme"]],
    art: [
      "..gggggggg..",
      ".gorggggrog.",
      ".grwwrrwwrg.",
      ".gggggggggg.",
      ".w.w.ww.w.w.",
      ".....rr.....",
      ".w..wrrw..w.",
      ".gggggrrggg.",
      ".goccgrrgog.",
      ".gggggggggg.",
    ],
  },
};
const colors: Record<string, string> = {
  r: "#d94b40",
  a: "#60d8ee",
  b: "#92a6bf",
  s: "#536077",
  v: "#a260cd",
  w: "#fff4cc",
  g: "#ffbe45",
  o: "#ae663e",
  c: "#653531",
};
function Sigil({ art }: { art: string[] }) {
  return (
    <svg
      width="48"
      height="40"
      aria-hidden="true"
      viewBox="0 0 12 10"
      shapeRendering="crispEdges"
    >
      {art.map((row, y) =>
        [...row].map((c, x) =>
          c === "." ? null : (
            <rect
              key={y * 12 + x}
              x={x}
              y={y}
              width={1}
              height={1}
              fill={colors[c]}
            />
          ),
        ),
      )}
    </svg>
  );
}
export function RoadStop({
  game,
  player,
  disabled,
  choose,
}: {
  game: GameView;
  player?: PlayerView;
  disabled: boolean;
  choose: (choice: Choice) => void;
}) {
  const stop = game.roadStop;
  if (!stop) return null;
  const entry = stops[stop.kind];
  const result = stop.deals.find(
    (d) => d.playerId === player?.id || stop.kind === "shrine",
  );
  const requiresSpace = (c: Choice) =>
    ((c === "gear" || c === "risk") && !player?.inventory.includes(null)) ||
    (c === "potion" && !player?.potions.includes(null));
  const canChoose = (c: Choice) =>
    !requiresSpace(c) &&
    ((c !== "weapon" && c !== "chest") ||
      (!!player?.equipment[c] && player.equipment[c] !== player.rune));
  const gear =
    game.stage === 3
      ? "Grebas épicas"
      : game.stage === 2
        ? "Coraza épica"
        : "Arma épica";
  return (
    <section className="road-stop" data-table={!player}>
      <Sigil art={entry.art} />
      <div>
        <small>
          {player ? "ENCUENTRO OPCIONAL" : "ENTRE FASES"}
          {player && " · " + (player.coins ?? 0) + " monedas"}
        </small>
        <h2>{entry.name}</h2>
      </div>
      {player ? (
        <div className="road-offer" aria-live="polite">
          {result ? (
            <strong>✓ {result.result}</strong>
          ) : (
            <>
              <p>{entry.hint}</p>
              {entry.choices.map(([choice, label]) => (
                <button
                  key={choice}
                  className="button"
                  disabled={disabled || !canChoose(choice)}
                  onClick={() => choose(choice)}
                >
                  {choice === "gear" ? gear + " · 2 monedas" : label}
                  {requiresSpace(choice) ? " · Sin espacio" : ""}
                </button>
              ))}
            </>
          )}
        </div>
      ) : (
        <span>
          {result?.result ??
            "Decidí desde tu celular después de abrir el cofre."}
        </span>
      )}
    </section>
  );
}
