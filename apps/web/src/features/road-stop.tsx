import type { GameView, PlayerView } from "@umbral/protocol";
import { roadPrices } from "@umbral/content";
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
      ["potion", "Poción de furia"],
      ["gear", "Equipo épico"],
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
    hint: "Elegí una pieza para grabar la runa. Solo te da su poder mientras la llevás equipada.",
    choices: [
      ["weapon", "Arma"],
      ["chest", "Pecho"],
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
  alchemist: {
    name: "Alquimista lunar",
    hint: "Entregá 100 de recurso por una mezcla personal para la próxima fase.",
    choices: [
      ["blaze", "Brasa"],
      ["bark", "Corteza"],
    ],
    art: [
      "....gggg....",
      "....bwwb..a.",
      ".a..b..b....",
      "...bw..sb...",
      "..bw.avvsb..",
      ".bwaavvvvsb.",
      ".bwaavvavsb.",
      ".bvvvvavvsb.",
      "..bssssssb..",
      "...bbbbbb...",
    ],
  },
  raven: {
    name: "Cuervo de la fortuna",
    hint: "Usá una moneda para comprar la pluma o arriesgala. Si apostás, tenés un 50% de ganar dos monedas netas y un 50% de perder una.",
    choices: [
      ["feather", "Comprar pluma"],
      ["toss", "Apostar"],
    ],
    art: [
      "......ssss..",
      ".....svvws..",
      ".....ssssggg",
      "....bsssss..",
      "...bvvssss..",
      "..bvvsssss..",
      ".bvvsssss.g.",
      "bssssss..gwg",
      "...o.o...ggg",
      "..oo.oo..ooo",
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
function coins(amount: number) {
  return amount + (amount === 1 ? " moneda" : " monedas");
}

const power = {
  weapon: "+2 de daño",
  chest: "+2 de armadura y resistencia mágica",
};

function Offer({
  choice,
  label,
  game,
  player,
  disabled,
  choose,
}: {
  choice: Choice;
  label: string;
  game: GameView;
  player: PlayerView;
  disabled: boolean;
  choose: (choice: Choice) => void;
}) {
  const full =
    ((choice === "gear" || choice === "risk") &&
      !player.inventory.includes(null)) ||
    (choice === "potion" && !player.potions.includes(null));
  const onClick = () => choose(choice);
  if (
    choice === "blaze" ||
    choice === "bark" ||
    choice === "feather" ||
    choice === "toss"
  ) {
    const brew = choice === "blaze" || choice === "bark";
    const balance = player.coins ?? 0;
    const missing = 100 - player.resource;
    const block = brew
      ? missing > 0 &&
        (missing === 1 ? "Falta " : "Faltan ") + missing + " de recurso"
      : balance < 1
        ? "Falta 1 moneda"
        : choice === "toss" && balance > 48 && "Monedero sin espacio";
    const benefit = {
      blaze: "+2 de daño",
      bark: "+2 de armadura y resistencia mágica",
      feather: "+2 de esquive en la próxima fase",
      toss: "50% · +2 monedas o −1 moneda",
    }[choice];
    return (
      <button
        className="button road-trade"
        disabled={disabled || !!block}
        onClick={onClick}
      >
        <span>
          {label}
          <small>{benefit}</small>
        </span>
        <span>
          {brew ? "100 de recurso" : "1 moneda"}
          <small>
            {block ||
              (brew
                ? "Quedan " + (player.resource - 100)
                : choice === "toss"
                  ? "Saldo · " + (balance + 2) + " o " + (balance - 1)
                  : "Saldo · " + (balance - 1))}
          </small>
        </span>
      </button>
    );
  }
  if (
    choice !== "weapon" &&
    choice !== "chest" &&
    choice !== "gear" &&
    choice !== "potion"
  ) {
    return (
      <button className="button" disabled={disabled || full} onClick={onClick}>
        {label}
        {full ? " · Sin espacio" : ""}
      </button>
    );
  }
  const price = roadPrices[choice];
  const missing = price - (player.coins ?? 0);
  const smith = choice === "weapon" || choice === "chest";
  const piece = smith ? player.equipment[choice] : undefined;
  const block =
    smith && !piece
      ? "Sin equipar"
      : piece && piece === player.rune
        ? "Runa grabada"
        : full
          ? "Sin espacio"
          : missing > 0
            ? (missing === 1 ? "Falta " : "Faltan ") + coins(missing)
            : "";
  const gear =
    game.stage === 3
      ? "Grebas épicas"
      : game.stage === 2
        ? "Coraza épica"
        : "Arma épica";
  return (
    <button
      className="button road-trade"
      disabled={disabled || !!block}
      onClick={onClick}
    >
      <span>
        {piece ? game.items[piece].name : choice === "gear" ? gear : label}
        <small>
          {smith
            ? label + " · " + power[choice]
            : choice === "gear"
              ? "Equipo de tu clase"
              : "+6 PV y +3 de daño por 2 turnos"}
        </small>
      </span>
      <span>
        {block || (smith ? "Grabar" : "Comprar")}
        <small>{coins(price)}</small>
        {!block && <small>Saldo · {-missing}</small>}
      </span>
    </button>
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
  const c = stop.council;
  const pact =
    c?.result === "passed" && (c.kind === "altar" || c.kind === "curse");
  const hint =
    game.tactical && stop.kind === "altar"
      ? `+4 de daño durante la próxima fase. Entrás con el ${pact ? 36 : 60}% de vida.`
      : game.tactical && stop.kind === "mimic"
        ? `50% de ganar un arma legendaria. Una mordida te quita hasta 2 monedas y entrás con el ${pact ? 27 : 45}% de vida.`
        : entry.hint;
  const result = stop.deals.find(
    (d) => d.playerId === player?.id || stop.kind === "shrine",
  );
  const rune =
    stop.kind === "smith" && player?.rune ? game.items[player.rune] : undefined;
  const heading = (
    <>
      <Sigil art={entry.art} />
      <span className="road-title">
        <small>{player ? "ENCUENTRO OPCIONAL" : "ENTRE FASES"}</small>
        <strong>{entry.name}</strong>
      </span>
    </>
  );
  if (player) {
    return (
      <details
        className="road-stop road-visit"
        data-table="false"
        data-kind={stop.kind}
        open={result ? true : undefined}
      >
        <summary>{heading}</summary>
        <div className="road-offer" aria-live="polite">
          {result ? (
            <strong data-bite={player.boon === "bite"}>
              {result.choice === "toss"
                ? "D2 · "
                : player.boon === "bite"
                  ? "✦ "
                  : "✓ "}
              {result.result}
              {rune &&
                (result.choice === "weapon" || result.choice === "chest") && (
                  <small>
                    {power[result.choice]} ·{" "}
                    {player.equipment[result.choice] === rune.id
                      ? "Activa"
                      : "Equipá la pieza para activarla"}
                  </small>
                )}
            </strong>
          ) : (
            <>
              {(stop.kind === "smith" ||
                stop.kind === "merchant" ||
                stop.kind === "raven") && (
                <span className="road-balance">{coins(player.coins ?? 0)}</span>
              )}
              {stop.kind === "alchemist" && (
                <strong>Recurso actual · {player.resource}</strong>
              )}
              <p>{hint}</p>
              {game.tactical &&
                c &&
                !c.result &&
                (c.kind === "altar" || c.kind === "curse") &&
                (stop.kind === "mimic" || stop.kind === "altar") && (
                  <p className="road-warning">
                    Si gana el pacto grupal, el costo se acumula. Te queda un{" "}
                    {stop.kind === "mimic" ? 27 : 36}% de vida si asumís ambos
                    riesgos.
                  </p>
                )}
              {rune && (
                <p className="road-warning">
                  La nueva runa reemplaza la de {rune.name}.
                </p>
              )}
              {entry.choices.map(([choice, label]) => (
                <Offer
                  key={choice}
                  choice={choice}
                  label={label}
                  game={game}
                  player={player}
                  disabled={disabled}
                  choose={choose}
                />
              ))}
            </>
          )}
        </div>
      </details>
    );
  }
  return (
    <section className="road-stop" data-table="true" data-kind={stop.kind}>
      {heading}
      <span className="road-status">
        {stop.kind === "mimic"
          ? stop.deals.length === game.players.length
            ? "Todo el grupo desafió al mimético."
            : "Tocá «Arriesgarme» en tu control para desafiarlo."
          : stop.kind === "smith"
            ? "Runas grabadas · " +
              stop.deals.length +
              " de " +
              game.players.length
            : (result?.result ??
              "Decidí desde tu celular después de abrir el cofre.")}
      </span>
    </section>
  );
}
