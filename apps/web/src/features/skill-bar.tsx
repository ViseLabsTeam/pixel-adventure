import { classes, abilities } from "@umbral/content";
import type { GameView, PlayerView } from "@umbral/protocol";
import "./skill-bar.css";

type Ability = NonNullable<GameView["pendingAttack"]>["ability"];
const actions = ["basic", "special", "ultimate"] as const;
const labels = { basic: "Básico", special: "Especial", ultimate: "Ulti" };
export const skillCost = { basic: 0, special: 100, ultimate: 300 } as const;
export function skillName(id: PlayerView["classId"], ability: Ability) {
  return ability === "basic" ? classes[id].attack : abilities[id][ability];
}

// Siluetas sobre una cuadrícula de 16 px. El mismo glifo identifica cada técnica.
const blade = "M14 1h1v4L7 13l-4-4z";
const grip = "M3 7l6 6-1 1-2-2-3 3H1v-2l3-3-2-2z";
const shield = "M1 3L8 1l7 2v5l-2 4-5 4-5-4-2-4z";
const bolt = "M8 1h6L9 7h4L3 16l3-7H2z";
const star = "M8 0l2 6 6 2-6 2-2 6-2-6-6-2 6-2z";
const arrow = "M8 0l4 5H9v6l2 2v3l-3-2-3 2v-3l2-2V5H4z";
const note = "M6 3l8-2v11l-2 2H9l-1-2 2-2h2V5L8 6v7l-2 2H3l-2-2 2-3h3z";
const leaf = "M14 1v6l-2 4-4 2H5l-3 3-1-1 3-4V8l3-4z";
const cross = "M7 4h2v3h3v2H9v4H7V9H4V7h3z";
const stamps: Record<
  PlayerView["classId"],
  Record<Ability, [string, string]>
> = {
  warrior: {
    basic: [blade, grip + "M7 10l7-7v2l-6 6z"],
    special: [
      "M1 14L8 2l6-1-6 6zM6 15l6-9 4-1-4 5z",
      "M1 8l2-5 5-2zM10 15l5-6-1 4z",
    ],
    ultimate: [
      "M8 0l4 6V4l3 5-1 4-4 3H5l-4-4V6l3 3 2-3z",
      "M8 6l3 6-1 3H6l-2-3 2 1z",
    ],
  },
  paladin: {
    basic: [shield, "M3 5l5-2v10l-4-3z"],
    special: [shield, cross],
    ultimate: [
      "M7 0h2v8l-1 5-1-5zM0 4l5 3 1 4-5-3zM16 4l-5 3-1 4 5-3z",
      "M0 11l8 3 8-3-2 4H2zM3 2h2v2H3zM11 2h2v2h-2z",
    ],
  },
  mage: {
    basic: [
      "M1 15l2-6 2-1 1-4 5-3 4 3-1 6-5 2z",
      "M9 3h3l1 3-3 3-3-2zM2 5h2v2H2z",
    ],
    special: [
      "M15 0l-3 9-8 5-2-2 4-8z",
      "M14 2l-4 7-7 4zM1 2h3v3H1zM12 12h2v2h-2z",
    ],
    ultimate: [bolt, "M1 1h2v3H1zM4 3h2v2H4zM13 11h2v3h-2zM10 13h2v2h-2z"],
  },
  archer: {
    basic: [
      "M1 2l6 1 6 6 1 6-2-1-1-4-5-5-4-1z",
      "M10 1h5v5l-2-1L3 15H1v-2L11 3z",
    ],
    special: [arrow, "M2 3l2 4H3v5H1V7H0zM14 3l2 4h-1v5h-2V7h-1z"],
    ultimate: ["M0 2l6 3v5L1 6zM16 2l-6 3v5l5-4z", arrow],
  },
  druid: {
    basic: [leaf, "M3 13l9-9-5 8zM2 2h2v2H2z"],
    special: [
      "M8 0l3 4-2 3v4l4 4H9l-2-2-2 2H1l5-5V7L4 4z",
      "M0 5l4 2 1 4-4-2zM16 3l-4 3-1 5 4-3z",
    ],
    ultimate: [
      "M6 1h4l1 4 4 1v4l-4 1-1 4H6l-1-4-4-1V6l4-1z",
      "M8 4l4 4-4 4-4-4zM1 1h2v2H1zM13 13h2v2h-2z",
    ],
  },
  bard: {
    basic: [note, "M2 2h2v4H2zM1 3h4v2H1z"],
    special: ["M0 2l4 3 4-4 4 4 4-3-3 10H3zM3 13h10v2H3z", "M8 5l2 3-2 2-2-2z"],
    ultimate: [star, bolt],
  },
  necromancer: {
    basic: [
      "M15 1l-2 7-2-2-7 7H1v-3l7-7-1-1z",
      "M14 2l-4 4-1-2zM2 5h3v2H2zM8 11h2v3H8z",
    ],
    special: [
      "M3 1h10v2h2v7h-3v4H4v-4H1V3h2z",
      "M3 5h4v4H3zM9 5h4v4H9zM7 9h2v2H7zM5 12h1v3H5zM8 12h1v3H8zM11 12h1v3h-1z",
    ],
    ultimate: [
      "M6 1h4v2h2v11l-2-2-2 3-2-3-2 2V3h2zM0 6h3v8l-3-3zM13 6h3v5l-3 3z",
      "M5 5h2v3H5zM9 5h2v3H9zM1 3h2v2H1zM13 3h2v2h-2z",
    ],
  },
};
export function SkillBar({
  player,
  selected,
  select,
  disabled,
  showCosts = false,
}: {
  player: PlayerView;
  selected?: Ability;
  select: (key: Ability) => void;
  disabled: boolean;
  showCosts?: boolean;
}) {
  const id = player.classId;
  return (
    <div
      className="special-actions skill-bar"
      role="group"
      aria-label="Habilidad de ataque"
    >
      {actions.map((ability) => {
        const [shape, shine] = stamps[id][ability];
        const cost = skillCost[ability];
        const missing = cost - player.resource;
        const label =
          labels[ability] +
          " · " +
          skillName(id, ability) +
          " · " +
          (cost ? cost + " de recurso" : "sin costo") +
          (showCosts && missing > 0 ? " · Te faltan " + missing : "");
        return (
          <button
            key={ability}
            type="button"
            className="skill-key"
            data-skill={ability}
            aria-label={label}
            title={label}
            aria-pressed={selected === ability}
            disabled={disabled || missing > 0}
            onClick={() => select(ability)}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 16 16"
              shapeRendering="crispEdges"
            >
              <path fill="currentColor" d={shape} />
              <path fill="var(--shine)" d={shine} />
            </svg>
            {showCosts ? (
              <span>
                {labels[ability]}
                <small>
                  {missing > 0
                    ? "Faltan " + missing
                    : cost
                      ? "◆ " + cost
                      : "Gratis"}
                </small>
              </span>
            ) : (
              labels[ability]
            )}
          </button>
        );
      })}
      {!showCosts && selected && (
        <div className="skill-caption" aria-live="polite">
          {skillName(id, selected)} · {skillCost[selected] || "Gratis"}
        </div>
      )}
    </div>
  );
}
