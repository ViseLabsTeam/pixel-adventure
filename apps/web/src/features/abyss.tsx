import type { GameView } from "@umbral/protocol";
import { challengeName } from "./challenge";
import "./abyss.css";

export const curses = {
  fury: { name: "Furia", text: "Los enemigos suman 2 de daño directo." },
  hide: { name: "Coraza", text: "Los enemigos ganan un 20% más de vida base." },
  famine: {
    name: "Hambruna",
    text: "Las trampas suman 1 de daño. La curación del descanso baja 10 puntos porcentuales, hasta perder 40.",
  },
} as const;

export function AbyssSigil() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width="32"
      height="32"
      shapeRendering="crispEdges"
      fill="currentColor"
    >
      <path d="M2 2h2v2h2v2h2v2H4V6H2zM22 2h-2v2h-2v2h-2v2h4V6h2zM11 1h2v2h1v2h-4V3h1z" />
      <path d="M7 6h10v2h3v2h2v2h-2v2h-3v2H7v-2H4v-2H2v-2h2V8h3z" />
      <path fill="#21132f" d="M7 8h10v2h2v2h-2v2H7v-2H5v-2h2z" />
      <path fill="#ffc67d" d="M11 7h2v2h1v4h-1v2h-2v-2h-1V9h1z" />
      <path d="M5 17h4v2H5zM15 17h4v2h-4zM10 17h4v3h-1v2h-2v-2h-1z" />
    </svg>
  );
}

export function JourneyPicker({
  abyss,
  onChange,
  disabled,
}: {
  abyss: boolean;
  onChange: (abyss: boolean) => void;
  disabled: boolean;
}) {
  return (
    <div className="journey-picker">
      <div role="group" aria-label="Modo de juego">
        <button
          type="button"
          aria-pressed={!abyss}
          onClick={() => onChange(false)}
          disabled={disabled}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 18 18"
            width="28"
            height="28"
            shapeRendering="crispEdges"
            fill="currentColor"
          >
            <path d="M1 3h2v2h2V3h2v4h4V3h2v2h2V3h2v13h-6v-4h-1v-1H8v1H7v4H1z" />
            <path fill="#281d29" d="M3 8h2v3H3zM13 8h2v3h-2z" />
            <path d="M8 1h5v2h-3v3H8z" />
          </svg>
          Campaña
        </button>
        <button
          type="button"
          aria-pressed={abyss}
          onClick={() => onChange(true)}
          disabled={disabled}
        >
          <AbyssSigil />
          El Abismo Eterno
        </button>
      </div>
      {abyss && (
        <ul aria-label="Encuentros del Abismo">
          <li>
            Descanso <b>cada 3</b>
          </li>
          <li>
            Jefe <b>cada 5</b>
          </li>
          <li>
            Maldición <b>cada 10</b>
          </li>
          <li>
            Jefe exclusivo <b>cada 25</b>
          </li>
        </ul>
      )}
    </div>
  );
}

export function AbyssTactics({ game }: { game: GameView }) {
  if (!game.abyss) return null;
  const {
    wave,
    curses: { fury, hide, famine },
  } = game.abyss;
  const rest = Math.ceil(wave / 3) * 3,
    boss = Math.ceil(wave / 5) * 5;
  return (
    <section className="abyss-tactics">
      <strong>
        Oleada {wave} · {challengeName(game.dungeon?.challenge)}
      </strong>
      <p>
        {boss === wave ? "Oleada de jefe" : "Próximo jefe en la " + boss} ·
        Descanso al superar la {rest}
      </p>
      {fury + hide + famine > 0 && (
        <>
          <b>Maldiciones activas</b>
          <ul>
            {fury > 0 && (
              <li>
                Furia ×{fury} · +{fury * 2} de daño directo de los enemigos
              </li>
            )}
            {hide > 0 && (
              <li>
                Coraza ×{hide} · +{hide * 20}% de vida base de los enemigos
              </li>
            )}
            {famine > 0 && (
              <li>
                Hambruna ×{famine} · +{famine} de daño de trampas y −
                {Math.min(40, 10 * famine)} puntos porcentuales de curación en
                el descanso
              </li>
            )}
          </ul>
        </>
      )}
    </section>
  );
}

const lords = {
  1: {
    line: "¡Cada guardia en pie alimenta mi furia!",
    bonus: "por cada escolta viva",
    wrath: "Grito de la horda",
  },
  2: {
    line: "Cada alma que me entreguen afilará mi marea.",
    bonus: "por cada escolta caída",
    wrath: "Marea de almas",
  },
  3: {
    line: "Con cada ronda, el fuego sube un peldaño.",
    bonus: "por cada ronda completa",
    wrath: "Incendio eterno",
  },
};

// El servidor entrega el nombre y la salud de cada jefe. El retrato
// conserva su familia visual y el texto explica qué potencia su ataque.
export function abyssLord(game: GameView) {
  if (
    !game.abyss ||
    game.abyss.wave % 25 !== 0 ||
    game.dungeon?.room !== 3 ||
    !game.stage
  )
    return;
  const lord = lords[game.stage];
  return {
    ...lord,
    advice: "Suma 1 de daño directo " + lord.bonus + ", hasta +6.",
  };
}
