import { useRef } from "react";
import { Info } from "lucide-react";
import type { EnemyView, GameView } from "@umbral/protocol";

type Preview = NonNullable<GameView["targets"][string]["ultimate"]>;

export function UltimatePreview({
  name,
  preview,
  enemies,
}: {
  name: string;
  preview: Preview;
  enemies: EnemyView[];
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const count = preview.targetIds.length;
  const label = count === 1 ? "1 enemigo" : count + " enemigos";
  return (
    <>
      <button
        className="ultimate-preview"
        aria-haspopup="dialog"
        aria-label={`Ver alcance de ${name} · ${label}`}
        onClick={() => dialog.current?.showModal()}
      >
        <Info size={13} aria-hidden="true" />
        {label}
      </button>
      <dialog
        className="status-guide"
        ref={dialog}
        aria-labelledby="ultimate-title"
      >
        <header>
          <h2 id="ultimate-title">{name}</h2>
          <button className="button" onClick={() => dialog.current?.close()}>
            Cerrar
          </button>
        </header>
        <section>
          <h3>
            {label} · {preview.chance}% de acierto
          </h3>
          {preview.targetIds.map((id, index) => {
            const enemy = enemies.find((item) => item.id === id);
            return (
              <p key={id}>
                {index + 1}.{" "}
                {enemy
                  ? `${enemy.name} · ${enemy.hp}/${enemy.maxHp} PV`
                  : "Fuera de tu percepción"}
              </p>
            );
          })}
        </section>
      </dialog>
    </>
  );
}
