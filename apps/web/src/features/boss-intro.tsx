import { useRef, useState, useEffect } from "react";
import { Forecast } from "./field-tactics";
import { EquippedCharm } from "./secret-room";
import type { GameView, PlayerView } from "@umbral/protocol";
import type { Preferences } from "../ui/shared";
import { BossStage } from "./boss-stage";
import { BossPortrait } from "./boss-portrait";
import { AbyssTactics, abyssLord } from "./abyss";
import "./boss-intro.css";

const variants = {
  veil: {
    name: "Velo de ceniza",
    effect: "−3 al daño que recibe a distancia",
    advice:
      "Las habilidades lanzadas a más de una casilla pierden 3 de daño contra el jefe. Acercate en línea recta para atravesar el velo.",
  },
  ruin: {
    name: "Runa de ruina",
    effect: "+3 al daño de sus marcas",
    advice:
      "Las marcas del jefe causan 3 de daño extra en ambas fases. Aturdilo antes de que descargue el área.",
  },
  fury: {
    name: "Furia carmesí",
    effect: "+3 al golpe fuerte",
    advice:
      "Desde media vida, el golpe fuerte suma 3 más de daño. Guardá defensas para la segunda fase.",
  },
};

const legends = {
  host: {
    bust: "host",
    name: "El Anfitrión",
    title: "Coleccionista de almas",
    odd: "Casillas del mismo color que la del Anfitrión",
    even: "Casillas del color opuesto al del Anfitrión",
    line: "Siempre hay lugar en mi mesa. Y en mi colección, para sus almas.",
    wrath: "Deuda de sangre",
    danger: (damage: number) =>
      `Cada marca que acierta roba ${damage} PV y cura al Anfitrión por la vida perdida.`,
  },
  1: {
    bust: "king",
    name: "Rey de los Goblins",
    title: "Soberano de las ruinas",
    odd: "Cruz de tres pasos",
    even: "Diagonales de dos casillas",
    line: "¿Así que quieren mi corona? ¡Vengan a buscarla!",
    wrath: "Quebranto",
    danger: (damage: number) =>
      `Las marcas causan ${damage} de daño y raíces en rondas pares.`,
  },
  2: {
    bust: "selene",
    name: "Selene",
    title: "Reina del eclipse",
    odd: "Anillo a tres pasos",
    even: "Anillo a dos pasos",
    line: "Bajo esta luna, hasta el mar se arrodilla.",
    wrath: "Marea sombría",
    danger: (damage: number) => `Las marcas causan ${damage} de daño y veneno.`,
  },
  3: {
    bust: "varkhul",
    name: "Varkhul",
    title: "Señor de las brasas",
    odd: "Columnas a ambos lados del jefe",
    even: "Filas arriba y abajo del jefe",
    line: "Con el acero de sus armas forjaré sus cadenas.",
    wrath: "Ceniza voraz",
    danger: (damage: number) =>
      `Las marcas causan ${damage} de daño y consumen hasta 50 de recurso.`,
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
  const finale = stage === 3 && game.dungeon.finale;
  const boss = game.enemies.find((e) =>
    finale
      ? e.archetypeId === "host"
      : ["final-boss", "selene", "varkhul"].includes(e.archetypeId),
  );
  if (!boss || !boss.hp) return;
  const escort = stage === 1 && game.enemies.length > 1;
  const legend = legends[finale ? "host" : stage];
  const exclusive = abyssLord(game);
  const variant = game.dungeon.variant;
  const second = boss.hp * 2 <= boss.maxHp;
  const empoweredDamage = variant === "ruin" ? 8 : 5;
  return {
    ...legend,
    exclusive,
    name: exclusive ? boss.name : legend.name,
    wrath: exclusive?.wrath ?? legend.wrath,
    danger: legend.danger(empoweredDamage),
    variant: variant && variants[variant],
    strongMinimum: variant === "fury" ? 9 : 6,
    markDamage: second ? empoweredDamage : empoweredDamage - 1,
    escort,
    stunned: boss.effects?.some((effect) => effect.kind === "stun"),
    guards: game.enemies.filter((e) => e.hp > 0 && e.archetypeId === "goblin")
      .length,
    minions: game.enemies.filter((e) => e.hp > 0 && e !== boss).length,
    stage,
    hp: boss.hp,
    maxHp: boss.maxHp,
    second,
  };
}

export function BossHealth({
  game,
  announce = false,
}: {
  game: GameView;
  announce?: boolean;
}) {
  const boss = getBoss(game);
  if (!boss) return null;
  return (
    <div
      className="boss-health"
      data-boss={boss.bust}
      data-fury={boss.second}
      data-exclusive={!!boss.exclusive}
    >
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
        {boss.variant && (
          <small className="boss-variant" data-variant={game.dungeon?.variant}>
            <strong>{boss.variant.name}</strong> · {boss.variant.effect}
          </small>
        )}
        {boss.exclusive && (
          <small className="abyss-bonus">{boss.exclusive.advice}</small>
        )}
        {announce && (
          <small className="boss-pattern">
            {boss.stunned
              ? "Aturdido · Ataque de área interrumpido"
              : "⚠ " +
                (game.round % 2 ? boss.odd : boss.even) +
                " · " +
                boss.markDamage +
                " de daño"}
          </small>
        )}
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
        data-exclusive={!!boss.exclusive}
        data-still={preferences.reducedMotion || resuming}
        ref={intro}
        aria-labelledby="boss-name"
        aria-describedby="boss-line"
        onCancel={(e) => e.preventDefault()}
      >
        <BossStage lord={boss.bust} still={preferences.reducedMotion} />
        <div className="boss-level">
          {game.abyss ? (
            <>
              Oleada {game.abyss.wave} <span>◆</span>{" "}
              {boss.exclusive ? "Señor del Abismo" : "Jefe"}
            </>
          ) : boss.bust === "host" ? (
            <>
              Epílogo <span>◆</span> La última mano
            </>
          ) : (
            <>
              Nivel {boss.stage} <span>◆</span>{" "}
              {boss.stage === 3 ? "El trono de obsidiana" : "Sala del jefe"}
            </>
          )}
        </div>
        <div className="boss-script">
          <div className="boss-portrait">
            <BossPortrait bust={boss.bust} />
          </div>
          <div>
            <span>{boss.variant?.name ?? boss.title}</span>
            <h1 id="boss-name">{boss.name}</h1>
            <p id="boss-line">
              «
              {boss.exclusive
                ? boss.exclusive.line
                : boss.escort
                  ? "¡Guardias, cubran a su rey! Mi magia guiará sus golpes."
                  : boss.line}
              »
            </p>
            {boss.variant && (
              <small
                className="boss-variant"
                data-variant={game.dungeon?.variant}
              >
                {boss.variant.effect}
              </small>
            )}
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

function PartyDifficulty({ game }: { game: GameView }) {
  const difficulty = game.dungeon?.difficulty;
  const squad = game.dungeon?.formation;
  if (!difficulty) {
    return (
      <p>
        <b>Dificultad base</b>{" "}
        {game.players.length > 2
          ? "Esta sala conserva su dificultad original."
          : squad
            ? "La tropa ligera numerada tiene la mitad de la vida base. El desafío elegido se aplica a todos."
            : "Con dos viajeros, los enemigos conservan su vida y ataque normales."}
      </p>
    );
  }
  return (
    <section className="party-difficulty">
      <table>
        <caption>Dificultad para {difficulty.players} viajeros</caption>
        <thead>
          <tr>
            <th scope="col">Rival</th>
            <th scope="col">Vida</th>
            <th scope="col">Ataque</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">{squad ? "Tropa original" : "Enemigos"}</th>
            <td>+{difficulty.enemyHpPercent - 100}%</td>
            <td>
              {difficulty.enemyAttack ? "+" + difficulty.enemyAttack : "Base"}
            </td>
          </tr>
          {squad && (
            <tr>
              <th scope="row">Tropa ligera</th>
              <td>50% base</td>
              <td>
                {difficulty.enemyAttack ? "+" + difficulty.enemyAttack : "Base"}
              </td>
            </tr>
          )}
          <tr>
            <th scope="row">Jefes</th>
            <td>+{difficulty.bossHpPercent - 100}%</td>
            <td>+{difficulty.bossAttack}</td>
          </tr>
        </tbody>
      </table>
      <p>
        El daño extra solo se aplica a golpes directos. El ajuste se mantiene si
        alguien cae o se desconecta.
      </p>
    </section>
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
            : game.abyss
              ? "El Abismo"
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
        <AbyssTactics game={game} />
        {player.charm && <EquippedCharm kind={player.charm.kind} />}
        {game.field && (
          <Forecast
            field={game.field}
            playerId={player.id}
            enemies={game.enemies}
            name={(id) => game.players.find((p) => p.id === id)?.name}
          />
        )}
        {boss && (
          <>
            <BossHealth game={game} />
            {boss.minions > 0 && (
              <p>
                <b>Objetivo</b> Derrotá al jefe para ganar el combate. Toda su
                escolta cae con él.
              </p>
            )}
            {boss.variant && <p>{boss.variant.advice}</p>}
            <p>
              <b>Golpe directo</b> Frená en verde para esquivar. Si aparece el
              centro azul, acertá ahí para esquivar y contraatacar. Al llegar a
              media vida, el jefe usa un golpe devastador, con menos margen para
              esquivarlo y un mínimo de {boss.strongMinimum} de daño antes de la
              protección.
            </p>
            {boss.escort && boss.minions > 0 && (
              <p>
                <b>Brujería real</b> Cada goblin cuerpo a cuerpo en pie reduce
                en 2 el daño de tus ataques al rey. Aturdí al rey antes de la
                fase enemiga para impedir que sume 2 al daño de toda su escolta.
              </p>
            )}
            <p>
              <b>Ataque de área · Marcas de esta ronda</b>{" "}
              {game.round % 2 ? boss.odd : boss.even}. {boss.markDamage} de
              daño.
            </p>
            {boss.bust === "host" && (
              <p>
                <b>Tablero de apuestas</b> En rondas impares marca su color y en
                pares el opuesto. Contá hasta cuatro pasos en horizontal y
                vertical. Los muros frenan las marcas y su propia casilla queda
                libre.
                {["hardcore", "tontin"].includes(
                  game.dungeon?.challenge ?? "",
                ) && " Si cae un viajero, toda la compañía pierde."}
              </p>
            )}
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
          <b>
            {danger
              ? game.plan
                ? "¡Interrumpí el ataque!"
                : "¡Salí de la marca!"
              : "Casillas marcadas"}
          </b>{" "}
          {game.plan && "Los triángulos rojos aparecen al cerrar la formación."}{" "}
          Reciben daño al inicio de la fase enemiga. Aturdí o eliminá al
          atacante para cancelar su golpe.
        </p>
        {game.dungeon?.formation && (
          <>
            {game.plan && (
              <>
                <p>
                  <b>Posición · 20 s</b> Todos eligen en paralelo. Avanzá hasta
                  cuatro pasos o quedate. Usá el inventario antes de confirmar.
                  Las trampas ocultas se disparan una sola vez al caer en la
                  casilla, no al pasar por ella. La cruz marrón señala una
                  trampa gastada.
                </p>
                <p>
                  <b>Ataque · 20 s</b> Elegí una habilidad y un rival. Apenas
                  todos confirmen, la mesa resuelve en orden. Si se acaba el
                  tiempo, mantenés tu posición o atacás al rival más cercano con
                  el básico si hay tiro.
                </p>
                <p>
                  <b>Riesgo</b> La arquera, el mago y el nigromante reciben un
                  25% más de daño, el bardo un 15% más. Protegelos de los
                  flancos.
                </p>
              </>
            )}
            <p>
              <b>Formación enemiga</b> Tres rivales por viajero, incluidos los
              jefes, más los refuerzos de dificultad. Los tanques te cierran el
              paso y los tiradores buscan distancia.
            </p>
            <p>
              <b>Pícaros</b> Suman 2 al golpe si otro enemigo te encierra por el
              lado opuesto. Cubrí la espalda de tus aliados.
            </p>
            <p>
              <b>Soportes</b> Potencian a tanques, pícaros y tiradores hasta
              tres casillas sin muros. El apoyo no se acumula. Aturdí al soporte
              o separá a su grupo.
            </p>
          </>
        )}
        <PartyDifficulty game={game} />
        {game.dungeon?.challenge === "historia" && (
          <p>
            <b>Historia</b> Rivales con un 25% menos de vida y −2 al daño
            directo. Las trampas conservan todo su daño.
          </p>
        )}
        {game.dungeon?.balance === 2 &&
          game.stage === 1 &&
          game.dungeon.room === 1 &&
          (game.dungeon.challenge ?? "normal") === "normal" && (
            <p>
              <b>Primera sala</b> En Normal, las tropas tienen −2 al daño de
              golpes directos antes de aplicar la vulnerabilidad. Las trampas
              conservan todo su daño.
            </p>
          )}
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
