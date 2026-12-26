import { useState } from "react";
import { classes } from "@umbral/content";
import { MenuIcon } from "./menu-icon";
import type { TrainingOptions } from "./training-wheel";
import "./battle-plan.css";

// Escena de práctica fija. J1 parte de A2 y J2 ya reservó C1 desde A1.
const destinations = {
  B1: { steps: 2, distance: 4 },
  D1: { steps: 4, distance: 2 },
  B2: { steps: 1, distance: 3 },
  C2: { steps: 2, distance: 2 },
  D2: { steps: 3, distance: 1 },
} as const;
type Destination = keyof typeof destinations;

export function TrainingPlan({
  moving,
  move,
  attack,
  chance,
}: {
  moving: boolean;
  move: (distance: TrainingOptions["distance"]) => void;
  attack: () => void;
  chance: number;
}) {
  const [cell, choose] = useState<Destination>();
  const [aimed, aim] = useState(false);
  const destination = cell && destinations[cell];
  const distance = destination?.distance;
  const inRange = distance !== undefined && distance <= classes.archer.range;
  const archer = <img src={classes.archer.portrait} alt="Vos · Arquera" />;
  const ally = <img src={classes.paladin.portrait} alt="J2 · Paladín" />;
  const target = <MenuIcon name="target" />;

  function tile(name: Destination) {
    const { steps } = destinations[name];
    if (!moving) {
      const here = name === cell;
      return (
        <span className="plan-cell" data-content={here ? "me" : "floor"}>
          {here ? archer : null}
        </span>
      );
    }
    return (
      <button
        type="button"
        className="plan-cell"
        data-content="free"
        data-selected={cell === name}
        aria-pressed={cell === name}
        aria-label={name + " · " + steps + (steps === 1 ? " paso" : " pasos")}
        onClick={() => choose(name)}
      >
        {name}
      </button>
    );
  }

  return (
    <>
      <div className="training-party">
        <span>J1 · Vos</span>
        <span>✓ J2 · {moving ? "Reservó C1" : "Ataque listo"}</span>
      </div>
      <div
        className="training-board plan-map"
        role="group"
        aria-label={moving ? "Elegí tu destino" : "Elegí tu objetivo"}
      >
        <span className="plan-cell" data-content={moving ? "ally" : "floor"}>
          {moving && ally}
        </span>
        {tile("B1")}
        <span className="plan-cell" data-content={moving ? "reserved" : "ally"}>
          {moving ? "J2" : ally}
        </span>
        {tile("D1")}
        <span className="plan-cell" />
        <span className="plan-cell" data-content={moving ? "me" : "floor"}>
          {moving && archer}
        </span>
        {tile("B2")}
        {tile("C2")}
        {tile("D2")}
        {moving ? (
          <span
            className="plan-cell"
            data-content="foe"
            role="img"
            aria-label="Blanco en E2"
          >
            {target}
          </span>
        ) : (
          <button
            type="button"
            className="plan-cell"
            data-content="foe"
            data-hit="true"
            data-selected={aimed}
            aria-label="Elegir blanco en E2"
            aria-pressed={aimed}
            onClick={() => aim(true)}
          >
            {target}
          </button>
        )}
      </div>
      <div className="training-score" role="status">
        {moving
          ? !destination
            ? "Acercate al blanco · Alcance de 3 casillas"
            : !inRange
              ? "Fuera de alcance. Probá una casilla más cerca."
              : destination.steps +
                (destination.steps === 1 ? " paso" : " pasos") +
                " · Blanco a " +
                distance +
                (distance === 1 ? " casilla" : " casillas")
          : aimed
            ? classes.archer.attack + " · " + chance + "% de impacto"
            : "Básico · Tocá el blanco con borde dorado"}
      </div>
      <div className="training-controls">
        {moving ? (
          <button
            type="button"
            className="button gold"
            disabled={!inRange}
            onClick={() => distance && distance !== 4 && move(distance)}
          >
            {cell ? "Mover a " + cell : "Elegí una casilla"}
          </button>
        ) : (
          <button
            type="button"
            className="button gold"
            disabled={!aimed}
            onClick={attack}
          >
            Confirmar ataque
          </button>
        )}
      </div>
    </>
  );
}
