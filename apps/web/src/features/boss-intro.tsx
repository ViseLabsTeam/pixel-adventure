import { useRef, useState, useEffect } from "react";
import type { GameView, PlayerView } from "@umbral/protocol";
import type { Preferences } from "../ui/shared";
import { BossStage } from "./boss-stage";
import { BossPortrait } from "./boss-portrait";
import "./boss-intro.css";

const legends = {
  1: {
    bust: "king",
    name: "Rey de los Goblins",
    title: "Soberano de las ruinas",
    odd: "Cruz de tres pasos",
    even: "Diagonales de dos casillas",
    line: "¿Así que quieren mi corona? ¡Vengan a buscarla!",
    wrath: "Quebranto",
    danger: "Las marcas causan 5 de daño y raíces en rondas pares.",
  },
  2: {
    bust: "selene",
    name: "Selene",
    title: "Reina del eclipse",
    odd: "Anillo a tres pasos",
    even: "Anillo a dos pasos",
    line: "Bajo esta luna, hasta el mar se arrodilla.",
    wrath: "Marea sombría",
    danger: "Las marcas causan 5 de daño y veneno.",
  },
  3: {
    bust: "varkhul",
    name: "Varkhul",
    title: "Señor de las brasas",
    odd: "Columnas a ambos lados del jefe",
    even: "Filas arriba y abajo del jefe",
    line: "Con el acero de sus armas forjaré sus cadenas.",
    wrath: "Ceniza voraz",
    danger: "Las marcas causan 5 de daño y consumen hasta 50 de recurso.",
  },
} as const;
export function getBoss(game: GameView) {
  if (
    game.dungeon?.room !== 3 ||
    game.dungeon.treasure ||
    game.status !== "ACTIVE"
  )
    return;
  const stage = game.stage ?? 1;
  const boss = game.enemies.find((e) =>
    ["final-boss", "selene", "varkhul"].includes(e.archetypeId),
  );
  if (!boss || !boss.hp) return;
  const escort = stage === 1 && game.enemies.length > 1;
  return {
    ...legends[stage],
    escort,
    stunned: boss.effects?.some((effect) => effect.kind === "stun"),
    guards: game.enemies.filter((e) => e.hp > 0 && e.archetypeId === "goblin")
      .length,
    minions: game.enemies.filter((e) => e.hp > 0 && e !== boss).length,
    stage,
    hp: boss.hp,
    maxHp: boss.maxHp,
    second: boss.hp * 2 <= boss.maxHp,
  };
}

export function BossHealth({ game }: { game: GameView }) {
  const boss = getBoss(game);
  if (!boss) return null;
  return (
    <div className="boss-health" data-boss={boss.bust} data-fury={boss.second}>
      <BossPortrait bust={boss.bust} />
      <div>
        <div>
          <strong>{boss.name}</strong>
          <span>{boss.second ? boss.wrath : "I"}</span>
          <b>
            {boss.hp} / {boss.maxHp}
          </b>
        </div>
        <div
          className="boss-meter"
          role="meter"
          aria-label={"Vida de " + boss.name}
          aria-valuemin={0}
          aria-valuemax={boss.maxHp}
          aria-valuenow={boss.hp}
        >
          <div style={{ width: (boss.hp * 100) / boss.maxHp + "%" }} />
        </div>
        {boss.escort && (
          <small className="royal-ward">
            {boss.guards
              ? "Guardia real −" + boss.guards * 2 + " de daño"
              : "Sin protección"}
            {boss.minions
              ? boss.stunned
                ? " · Brujería interrumpida"
                : " · Brujería +2 al ataque de la escolta"
              : " · Escolta derrotada"}
          </small>
        )}
      </div>
    </div>
  );
}

export function BossIntro({
  game,
  preferences,
}: {
  game: GameView;
  preferences: Preferences;
}) {
  const boss = getBoss(game);
  const until = game.bossIntroUntil ?? 0;
  const remaining = Math.max(0, until - game.serverNow);
  const [resuming] = useState(remaining < 4000);
  const [finished, setFinished] = useState<number>();
  const [banner, setBanner] = useState(false);
  const previous = useRef(boss?.second);
  const intro = useRef<HTMLDialogElement>(null);
  const show = boss && remaining > 0 && finished !== until;
  const second = boss?.second;
  useEffect(() => {
    if (!show) return;
    const dialog = intro.current!;
    dialog.showModal();
    return () => dialog.close();
  }, [show]);
  useEffect(() => {
    if (!show) return;
    const timer = window.setTimeout(() => setFinished(until), remaining);
    return () => window.clearTimeout(timer);
  }, [show, remaining, until]);
  useEffect(() => {
    if (game.animationPending) return;
    if (second && previous.current === false) setBanner(true);
    previous.current = second;
  }, [second, game.animationPending]);
  useEffect(() => {
    if (!banner) return;
    const timer = window.setTimeout(() => setBanner(false), 3100);
    return () => window.clearTimeout(timer);
  }, [banner]);

  if (!boss) return null;
  if (show)
    return (
      <dialog
        className="boss-intro"
        data-boss={boss.bust}
        data-still={preferences.reducedMotion || resuming}
        ref={intro}
        aria-labelledby="boss-name"
        aria-describedby="boss-line"
        onCancel={(e) => e.preventDefault()}
      >
        <BossStage lord={boss.bust} still={preferences.reducedMotion} />
        <div className="boss-level">
          Nivel {boss.stage} <span>◆</span>{" "}
          {boss.stage === 3 ? "El trono de obsidiana" : "Sala del jefe"}
        </div>
        <div className="boss-script">
          <div className="boss-portrait">
            <BossPortrait bust={boss.bust} />
          </div>
          <div>
            <span>{boss.title}</span>
            <h1 id="boss-name">{boss.name}</h1>
            <p id="boss-line">
              «
              {boss.escort
                ? "¡Guardias, cubran a su rey! Mi magia guiará sus golpes."
                : boss.line}
              »
            </p>
          </div>
        </div>
      </dialog>
    );
  return banner && second ? (
    <div className="boss-wrath" data-boss={boss.bust} role="status">
      <strong>
        {boss.name} · {boss.wrath}
      </strong>
      {boss.danger}
    </div>
  ) : null;
}

export function inDanger(game: GameView, player: PlayerView) {
  return (
    player.hp > 0 &&
    !!game.dangerTiles?.some((t) => t.x === player.x && t.y === player.y)
  );
}

export function Tactics({
  game,
  player,
}: {
  game: GameView;
  player: PlayerView;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const boss = getBoss(game);
  const danger = inDanger(game, player);
  return (
    <>
      <button
        className="tactics-toggle"
        data-danger={danger}
        onClick={() => modal.current?.showModal()}
        aria-label={
          danger
            ? "Tu casilla está en peligro. Ver tácticas"
            : "Ver tácticas de combate"
        }
      >
        {danger ? "⚠ Peligro" : "Tácticas"}
        <small>
          {boss
            ? boss.hp + "/" + boss.maxHp
            : "N" + game.stage + " · F" + game.dungeon?.room}
        </small>
      </button>
      <dialog ref={modal} className="tactics-guide" aria-label="Tácticas">
        <form method="dialog">
          <h2>Tácticas</h2>
          <button className="button" aria-label="Cerrar tácticas">
            Cerrar
          </button>
        </form>
        {boss && (
          <>
            <BossHealth game={game} />
            {boss.escort && boss.minions > 0 && (
              <p>
                <b>Brujería real</b> Cada guardia en pie reduce en 2 el daño de
                tus ataques al rey. Aturdí al rey antes de la fase enemiga para
                impedir que sume 2 al daño de los guardias y del arquero.
              </p>
            )}
            <p>
              <b>Marcas de esta ronda</b>{" "}
              {game.round % 2 ? boss.odd : boss.even}.{" "}
              {boss.second ? "5 de daño." : "4 de daño."}
            </p>
            <p>
              <b>
                {boss.second
                  ? boss.wrath
                  : "Al llegar a media vida · " + boss.wrath}
              </b>{" "}
              {boss.danger}
            </p>
          </>
        )}
        <p>
          <b>{danger ? "¡Salí de la marca!" : "Casillas marcadas"}</b> Reciben
          daño al inicio de la fase enemiga. Aturdí o eliminá al atacante para
          cancelar su golpe.
        </p>
        <p>
          <b>Flanqueo</b> Atacá desde una casilla contigua con un aliado vivo al
          otro lado del enemigo para sumar 3 de daño. Solo en línea recta.
        </p>
        <p>
          <b>Sinergia</b> Sumás 2 de daño si otro viajero congeló o provocó al
          enemigo.
        </p>
        <p>
          <b>Intercepción</b> Guerrero y paladín atacan automáticamente al
          enemigo que se acerca cuerpo a cuerpo, una vez por ronda.
        </p>
        <p>
          <b>Fuego</b> El básico del mago y la ulti del guerrero suman 3 contra
          espectros y sauces. Pierden 3 contra criaturas de fuego.
        </p>
        <p>
          <b>Hielo</b> El especial del mago suma 3 contra criaturas de fuego y
          pierde 3 contra espectros y sauces.
        </p>
        <p>
          <b>Rayo</b> La ulti del mago suma 3 contra el centinela, el guardián
          de cristal y el carcelero de hierro. Pierde 3 contra espectros.
        </p>
        <small>El turno continúa mientras leés.</small>
      </dialog>
    </>
  );
}
