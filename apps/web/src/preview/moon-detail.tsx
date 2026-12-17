import { useEffect, useRef, type ReactNode } from "react";
import { Eye, EyeOff, Film, X } from "lucide-react";
import { moonSkills } from "@umbral/content";
import { designs } from "../animation/enemy-designs";
import { paintWatcher, specimens, type Watcher } from "./moon-watchers";

function Portrait({ enemy }: { enemy: Watcher }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current!.getContext("2d")!;
    ctx.clearRect(0, 0, 130, 130);
    ctx.save();
    ctx.translate(65, 87);
    paintWatcher(ctx, enemy, 0);
    ctx.restore();
  }, [enemy]);
  return <canvas ref={canvas} width={130} height={130} aria-hidden />;
}

export function MoonRoster({
  visible,
  toggle,
  inspect,
}: {
  visible: boolean;
  toggle: () => void;
  inspect: (enemy: Watcher) => void;
}) {
  return (
    <div className="moon-roster">
      <button
        data-testid="moon-enemies"
        aria-pressed={visible}
        onClick={toggle}
        title={visible ? "Ocultar enemigos" : "Mostrar enemigos"}
      >
        {visible ? <Eye aria-hidden /> : <EyeOff aria-hidden />} Enemigos
      </button>
      {visible &&
        specimens.map((enemy) => (
          <button
            key={enemy.archetypeId}
            data-testid={"moon-enemy-" + enemy.archetypeId}
            aria-label={enemy.name}
            aria-haspopup="dialog"
            title={enemy.name}
            onClick={() => inspect(enemy)}
          >
            <Portrait enemy={enemy} />
          </button>
        ))}
    </div>
  );
}

function AttackSample({ enemy }: { enemy: Watcher }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current!.getContext("2d")!;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const design = designs[enemy.archetypeId];
    const dx = 70 * enemy.range;
    const started = performance.now();
    let frame = 0;
    function paint(now: number) {
      const ms = reduced.matches ? 650 : (now - started) % 2050;
      ctx.clearRect(0, 0, 480, 230);
      ctx.save();
      ctx.translate(240 - dx / 2, 130);
      ctx.fillStyle = "#10192b";
      ctx.strokeStyle = "#485470";
      for (let i = -4; i <= 6; i++) {
        ctx.fillRect(70 * i - 34, -10, 68, 68);
        ctx.strokeRect(70 * i - 34, -10, 68, 68);
      }
      ctx.fillStyle = "#b8796444";
      ctx.fillRect(dx - 34, -10, 68, 68);
      ctx.strokeStyle = "#f1c88c";
      ctx.lineWidth = 2;
      ctx.strokeRect(dx - 34, -10, 68, 68);
      const attacking = ms < 1100;
      design.draw(
        ctx,
        attacking ? "basic" : "idle",
        attacking ? ms : ms - 1100,
        dx,
        0,
        attacking,
      );
      ctx.restore();
      if (!reduced.matches) frame = requestAnimationFrame(paint);
    }
    function refresh() {
      cancelAnimationFrame(frame);
      paint(performance.now());
    }
    refresh();
    reduced.addEventListener("change", refresh);
    return () => {
      cancelAnimationFrame(frame);
      reduced.removeEventListener("change", refresh);
    };
  }, [enemy]);
  return (
    <canvas
      ref={canvas}
      className="moon-sample"
      width={480}
      height={230}
      aria-label={"Ataque de " + enemy.name}
    />
  );
}

export function MoonDialog({
  close,
  testId,
  children,
}: {
  close: () => void;
  testId: string;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const card = dialog.current!;
    card.showModal();
    return () => card.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      data-testid={testId}
      className="moon-detail"
      aria-labelledby="moon-name"
      onCancel={close}
      onClick={(event) => {
        if (event.target === dialog.current) close();
      }}
    >
      <div>
        <button className="moon-close" aria-label="Cerrar" onClick={close}>
          <X aria-hidden />
        </button>
        {children}
      </div>
    </dialog>
  );
}

export function MoonDetail({
  enemy,
  close,
}: {
  enemy: Watcher;
  close: () => void;
}) {
  const id = enemy.archetypeId;
  return (
    <MoonDialog testId="moon-detail" close={close}>
      <small>
        {id === "selene" ? "Jefa del santuario" : "Enemigo del santuario"}
      </small>
      <h2 id="moon-name">{enemy.name}</h2>
      <AttackSample enemy={enemy} />
      <div className="moon-stats">
        <span>{enemy.maxHp} PV</span>
        <span>Alcance {enemy.range}</span>
        <span>Movimiento {enemy.movement}</span>
      </div>
      <h3>{designs[id].attack}</h3>
      <p>{moonSkills[id]}</p>
      <a
        className="moon-action"
        href={"/animaciones?personaje=" + id + "&animacion=basic"}
      >
        <Film size={16} aria-hidden /> Ver animaciones
      </a>
    </MoonDialog>
  );
}
