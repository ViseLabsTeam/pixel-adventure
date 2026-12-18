import { useRef, useState } from "react";
import { Check, ChevronRight, LockKeyhole, Star, X } from "lucide-react";
import { classes, levelThresholds, talentTrees } from "@umbral/content";
import type { PlayerView } from "@umbral/protocol";
import "./talent-menu.css";

type Progress = NonNullable<PlayerView["progress"]>;
type Props = {
  treasure?: boolean;
  duringCombat?: boolean;
  player: PlayerView;
  revision: number;
  active: boolean;
  enabled: boolean;
  attackPending: boolean;
  saving: boolean;
  error: string;
  learn: (talentId: string, revision: number) => void;
};

const initial: Progress = { level: 1, xp: 0, points: 0, talents: [] };

export function experience({ level, xp }: Progress) {
  const next = levelThresholds[level];
  const start = levelThresholds[level - 1];
  return {
    text: next === undefined ? `${xp} XP · Máx.` : `${xp}/${next} XP`,
    percent:
      next === undefined
        ? 100
        : Math.max(0, Math.min(100, (100 * (xp - start)) / (next - start))),
  };
}

export function talentOptions(
  classId: PlayerView["classId"],
  progress: Progress,
) {
  return talentTrees[classId].map((branch) => ({
    name: branch.name,
    nodes: branch.nodes.map((node, index) => {
      const previous = branch.nodes[index - 1];
      const learned = progress.talents.includes(node.id);
      const requires =
        previous && !progress.talents.includes(previous.id)
          ? previous.name
          : null;
      return {
        ...node,
        learned,
        requires,
        available: !learned && !requires && progress.points > 0,
      };
    }),
  }));
}

export function TalentMenu({
  treasure,
  duringCombat,
  player,
  revision,
  active,
  enabled,
  attackPending,
  saving,
  error,
  learn,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [selection, setSelection] = useState<{
    id: string;
    revision: number;
  } | null>(null);
  const progress = player.progress ?? initial;
  const { level, points } = progress;
  const xp = experience(progress);
  const pointsText = points === 1 ? "1 punto" : `${points} puntos`;
  const branches = talentOptions(player.classId, progress);
  const selected = branches
    .flatMap((b) => b.nodes)
    .find((n) => n.id === selection?.id);
  const canLearn =
    enabled &&
    active &&
    !attackPending &&
    !saving &&
    (treasure || player.hp > 0) &&
    selection?.revision === revision &&
    selected?.available;

  function message() {
    if (selected?.learned) return "Talento aprendido";
    if (selected?.requires) return "Requiere " + selected.requires;
    if (saving) return "Guardando talento…";
    if (duringCombat) return "Podés aprender talentos en la sala del tesoro.";
    if (!treasure && player.hp <= 0) return "Tu personaje ha caído.";
    if (!points) return "Necesitás 1 punto de talento.";
    if (!active) return "Podés aprender talentos en tu turno.";
    if (attackPending) return "Primero terminá tu ataque.";
    if (!enabled) return "Esperá a que se habiliten los controles.";
    if (selection?.revision !== revision)
      return "La partida cambió. Volvé a elegir el talento.";
    return "La elección dura toda la campaña. Conservás tu acción.";
  }

  return (
    <>
      <button
        type="button"
        className="level-button"
        data-points={points > 0}
        aria-haspopup="dialog"
        aria-label={`Árbol de talentos · Nivel ${level} · ${xp.text} · ${pointsText} de talento`}
        onClick={() => dialog.current?.showModal()}
      >
        <span aria-live="polite" aria-atomic="true">
          Nivel {level}{" "}
          {points > 0 && (
            <b aria-label={pointsText + " de talento"}>+{points}</b>
          )}{" "}
          <ChevronRight size={12} aria-hidden />
        </span>
        <small>{xp.text}</small>
        <span className="xp-track">
          <i style={{ width: xp.percent + "%" }} />
        </span>
      </button>
      <dialog
        ref={dialog}
        className="talent-tree"
        aria-labelledby="talents-title"
        onClose={() => setSelection(null)}
      >
        <header>
          <div>
            <small>
              {classes[player.classId].name} · {player.name}
            </small>
            <h2 id="talents-title">Árbol de talentos</h2>
          </div>
          <button
            type="button"
            aria-label="Cerrar talentos"
            onClick={() => dialog.current?.close()}
          >
            <X size={21} />
          </button>
        </header>
        <div className="talent-summary" role="status">
          <span>Nivel {level}</span>
          <span>{xp.text}</span>
          <b>
            <Star size={14} aria-hidden />
            {pointsText}
          </b>
          <span className="xp-track">
            <i style={{ width: xp.percent + "%" }} />
          </span>
        </div>
        <div className="talent-paths">
          {branches.map((branch) => (
            <section key={branch.name}>
              <h3>{branch.name}</h3>
              {branch.nodes.map((node) => {
                const Icon = node.learned
                  ? Check
                  : node.requires
                    ? LockKeyhole
                    : Star;
                const state = node.learned
                  ? "Aprendido"
                  : node.requires
                    ? "Bloqueado"
                    : node.available
                      ? "Disponible"
                      : "Sin puntos";
                return (
                  <button
                    key={node.id}
                    type="button"
                    aria-pressed={node.id === selected?.id}
                    data-learned={node.learned}
                    data-available={node.available}
                    onClick={() => setSelection({ id: node.id, revision })}
                  >
                    <Icon size={17} aria-hidden />
                    <span>{node.name}</span>
                    <small>{state}</small>
                  </button>
                );
              })}
            </section>
          ))}
        </div>
        <div className="talent-detail" aria-live="polite">
          {selected ? (
            <>
              <h3>{selected.name}</h3>
              <div>{selected.description}</div>
              <strong>{message()}</strong>
              {error && !selected.learned && <div role="alert">{error}</div>}
            </>
          ) : (
            <>
              <h3>Elegí un talento para ver su efecto</h3>
              <div>
                Cada talento cuesta 1 punto y requiere el anterior de su rama.
                Ganás 1 punto por nivel hasta el nivel 6. Podés elegir 5 de los
                6 talentos.
              </div>
              <div>
                {treasure
                  ? "Cada fase superada otorga un nivel de personaje hasta el nivel 6."
                  : "En expediciones por fases, todo el grupo sube al despejar la sala. En mapas abiertos ganás 25 XP por enemigo común o pilar, 50 por centinela y 100 por jefe."}
              </div>
            </>
          )}
        </div>
        {selected && !selected.learned && (
          <button
            type="button"
            className="learn-talent"
            disabled={!canLearn}
            onClick={() => {
              if (canLearn && selection) learn(selected.id, selection.revision);
            }}
          >
            Confirmar · 1 punto
          </button>
        )}
      </dialog>
    </>
  );
}
