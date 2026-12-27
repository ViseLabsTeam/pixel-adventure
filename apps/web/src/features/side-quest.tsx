import { Check, Coins, Flag, X } from "lucide-react";
import type { GameView } from "@umbral/protocol";
import "./side-quest.css";

const goals = {
  triple: ["Bajas en una ronda", 3],
  support: ["Apoyos ejecutados", 2],
  dodge: ["Esquives del grupo", 2],
  combos: ["Combos activados", 2],
  rescue: ["Rescatá y ganá", 1],
  swift: ["Ganá antes de la R5", 1],
  flawless: ["Jefe sin bajas", 1],
} as const;

type Encounter = Pick<GameView, "dungeon" | "round" | "status">;

export function SideQuest({ game }: { game: Encounter }) {
  const quest = game.dungeon?.quest;
  if (!quest) return null;
  const { progress, kind } = quest;
  const [label, goal] = goals[kind];
  const won = game.dungeon!.treasure;
  const defend = kind === "swift" || kind === "flawless";
  const failed = game.status === "LOST" || ((won || defend) && progress < goal);
  const met = !failed && progress === goal && (won || !defend);
  const Icon = failed ? X : met ? Check : Flag;
  const counter =
    kind === "swift" && !won
      ? "R" + game.round
      : defend
        ? ""
        : progress + "/" + goal;
  const reward = failed
    ? "Fallida"
    : won
      ? "+1 por héroe · máx. 50"
      : "+1 al ganar";
  const detail =
    "Misión opcional · " +
    label +
    " " +
    counter +
    " · " +
    reward +
    (failed ? "" : " · Una moneda por héroe, hasta 50.");
  return (
    <div
      className="side-quest"
      role="status"
      title={detail}
      aria-label={detail}
      data-state={failed ? "failed" : met ? "met" : "pending"}
    >
      <Icon size={14} aria-hidden="true" />
      <span className="side-quest-tag">Opcional</span>
      <span>{label}</span>
      {counter && <b>{counter}</b>}
      <strong>
        {!failed && <Coins size={13} aria-hidden="true" />}
        {reward}
      </strong>
    </div>
  );
}
