import { travelerName } from "../ui/party";
import { chosenPath } from "./talent-menu";
import { useRef } from "react";
import {
  ShieldPlus,
  Flame,
  Crosshair,
  Orbit,
  Leaf,
  Music,
  Skull,
} from "lucide-react";
import type { EnemyView, PlayerView } from "@umbral/protocol";
import "./status-guide.css";

type GuideProps = {
  player: PlayerView;
  players: PlayerView[];
  enemies: EnemyView[];
};

export const passives = {
  paladin: {
    name: "Juramento de hierro",
    Icon: ShieldPlus,
    color: "#ffda76",
    trigger:
      "Un aliado vivo a una casilla arriba, abajo, a la izquierda o a la derecha recibe un ataque directo.",
    effect:
      "Absorbés el 30% del daño que queda tras su defensa, redondeado al entero más cercano y hasta tus PV actuales. La primera vez por ronda ganás 25 de Fe, hasta un máximo de 300.",
  },
  warrior: {
    name: "Sed de batalla",
    Icon: Flame,
    color: "#ff997d",
    trigger: "Se activa al perder vida y se ajusta cuando recuperás PV.",
    effect:
      "Por cada 10% completo de vida máxima que te falte, infligís un 5% más de daño.",
  },
  archer: {
    name: "Ojo de halcón",
    Icon: Crosshair,
    color: "#b6ed89",
    trigger: "Atacá sin haberte movido. En Posición elegí «Quedarme aquí».",
    effect:
      "Ganás 6 puntos de zona verde en la ruleta (máximo 38%) y hacés un 20% más de daño.",
  },
  druid: {
    name: "Brote vital",
    Icon: Leaf,
    color: "#54e4b7",
    trigger: "Infligí daño con tu ataque básico.",
    effect:
      "Curás hasta 4 PV a quien más vida le falte en el tablero, incluida vos. En caso de empate recibe la cura quien esté primero en el orden de turnos.",
  },
  bard: {
    name: "Compás compartido",
    Icon: Music,
    color: "#ffaf62",
    trigger: "Infligí daño con tu ataque básico.",
    effect:
      "El aliado con menos recurso en el tablero recupera hasta 25 puntos. No podés recibir tu propia bonificación. Los empates se resuelven por orden de turnos.",
  },
  necromancer: {
    name: "Diezmo de almas",
    Icon: Skull,
    color: "#d69aff",
    trigger:
      "Invocá espíritus con el especial o la ulti. Se sacrifican al terminar su última ronda.",
    effect:
      "Recuperás hasta 2 PV por cada espíritu sacrificado, o 4 PV con Custodio del velo. Si caés, los espíritus pierden rondas sin atacar ni curarte.",
  },
  mage: {
    name: "Resonancia elemental",
    Icon: Orbit,
    color: "#94ddff",
    trigger:
      "Acertá con daño para combinar elementos. Al descongelarse, el enemigo conserva escarcha una fase más y ya puede moverse.",
    effect:
      "El hielo incluye congelación y escarcha. Si una serpiente tiene un estado elemental, ese estado tiene prioridad sobre el veneno natural.",
  },
};

const reactions = [
  [
    "Choque térmico",
    "Básico de fuego contra hielo o especial de hielo contra quemadura. Sumás un 50% de daño y consumís el hielo y las llamas. El especial no congela en este caso.",
  ],
  [
    "Superconducción",
    "La ulti de rayos consume el hielo y aturde durante dos fases enemigas.",
  ],
  [
    "Combustión",
    "El básico contra un enemigo en llamas intensifica la quemadura a 6 de daño por fase durante dos fases enemigas.",
  ],
  [
    "Explosión tóxica",
    "El básico contra una serpiente inflige 4 de daño a los demás enemigos en las ocho casillas que la rodean.",
  ],
];

const spells = { basic: "Básico", special: "Especial", ultimate: "Ulti" };

export function LivePassive({ player, players, enemies }: GuideProps) {
  const passive = player.passive;
  if (player.hp <= 0) return <p>Inactiva. Tu personaje ha caído.</p>;
  if (!passive) return <p>Sin datos de la pasiva en esta partida.</p>;
  switch (passive.kind) {
    case "necromancer":
      return (
        <>
          <p>Espíritus aliados · {passive.spirits}</p>
          {enemies.map((e) =>
            e.bound?.sourceId === player.id && e.bound.rounds > 0 ? (
              <p key={e.id}>
                {e.name} ·{" "}
                {e.bound.rounds === 1
                  ? "Última ronda"
                  : e.bound.rounds + " rondas"}
              </p>
            ) : null,
          )}
        </>
      );
    case "paladin": {
      const allies = players.filter((p) => passive.allyIds.includes(p.id));
      return (
        <>
          <p>
            {allies.length
              ? "Protegés a " +
                allies.map((p) => travelerName(p, players.length)).join(", ") +
                "."
              : "Sin aliados a tu lado."}
          </p>
          <p>
            {passive.faithUsed
              ? "Ya usaste la bonificación de Fe de esta ronda."
              : "+25 de Fe disponibles esta ronda."}
          </p>
        </>
      );
    }
    case "warrior":
      return (
        <p>
          +{passive.damagePercent}% de daño con {player.hp}/{player.stats.maxHp}{" "}
          PV.
        </p>
      );
    case "archer":
      return (
        <p>
          {passive.focused
            ? "Activa · +6 puntos de zona verde y +20% de daño."
            : "Inactiva · Sin bonificación de acierto ni daño."}
        </p>
      );
    case "druid":
    case "bard": {
      const target = players.find((p) => p.id === passive.targetId);
      if (!target)
        return (
          <p>
            {passive.kind === "druid"
              ? "Nadie necesita curación."
              : "Ningún aliado puede recuperar recurso."}
          </p>
        );
      const amount =
        passive.kind === "druid"
          ? Math.min(4, target.stats.maxHp - target.hp) + " PV"
          : Math.min(25, 300 - target.resource) + " de recurso";
      return (
        <p>
          {travelerName(target, players.length)} · +{amount} si acertás con
          daño.
        </p>
      );
    }
    case "mage": {
      const options = passive.reactions.flatMap((r) => {
        const target = enemies.find((e) => e.id === r.targetId && e.hp > 0);
        return target
          ? [
              <p key={r.targetId + r.ability}>
                {target.name} · {spells[r.ability]} · {r.name}
              </p>,
            ]
          : [];
      });
      return options.length ? (
        options
      ) : (
        <p>Sin reacciones disponibles contra enemigos visibles.</p>
      );
    }
  }
}

export function PassiveGuide(props: GuideProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { name, Icon, color, trigger, effect } = passives[props.player.classId];
  const path = chosenPath(props.player);
  return (
    <>
      <button
        className="status-toggle"
        aria-label="Info de pasiva"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        <span>
          <Icon size={14} color={color} aria-hidden="true" /> Pasiva
        </span>
      </button>
      <dialog
        className="status-guide passive-guide"
        ref={dialog}
        aria-labelledby="passive-title"
      >
        <header>
          <h2 id="passive-title">
            <Icon size={22} color={color} aria-hidden="true" /> {name}
          </h2>
          <button className="button" onClick={() => dialog.current?.close()}>
            Cerrar
          </button>
        </header>
        <section aria-live="polite" aria-atomic="true">
          <h3>Ahora</h3>
          <LivePassive {...props} />
        </section>
        <section>
          <h3>Cómo se activa</h3>
          <p>{trigger}</p>
          <h3>Efecto base</h3>
          <p>{effect}</p>
        </section>
        {path && (
          <section>
            <h3>✦ Especialización · {path.name}</h3>
            <p>{path.description}</p>
          </section>
        )}
        {props.player.classId === "mage" &&
          reactions.map(([title, detail]) => (
            <section key={title}>
              <h3>{title}</h3>
              <p>{detail}</p>
            </section>
          ))}
      </dialog>
    </>
  );
}
