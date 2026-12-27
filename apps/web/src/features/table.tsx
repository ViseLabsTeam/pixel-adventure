import { travelerName, turnSeconds } from "../ui/party";
import { lazy, Suspense, useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { classes } from "@umbral/content";
import type { Session } from "@umbral/protocol";
import { Health, type Preferences, CopyButton } from "../ui/shared";
import { ResourceBar } from "../ui/resource-bar";
import { Recovery } from "./recovery";
import type { CampaignConnection } from "../connection/use-campaign";
import { useImpactPresentation } from "../ui/use-impact-presentation";
import { ComboAnnouncer } from "./elite-combos";
import { SignalNotice } from "./field-signals";
import { TableDiceSpotlight } from "./table-dice-spotlight";
import { CombatWheel } from "./combat-wheel";
import { PauseButton } from "./expedition-pause";
import { challengeName } from "./challenge";
import { actionIcon, recentActionEvents } from "./table-chronicle";
import { SideQuest } from "./side-quest";
import { RoundSummary } from "./round-summary";
import { TableNotice } from "./battle-alerts";
import { expeditionObjective } from "./expedition-objective";
import { BossHealth, getBoss } from "./boss-intro";
import {
  configureTableSounds,
  preloadTableSounds,
  stopTableSounds,
  tableSoundReady,
  unlockTableSound,
} from "../ui/table-sound";
import { useInvitation } from "../connection/use-invitation";
import { InvitationAddress, missingLocalAddress } from "./invitation-address";

const GameBoard = lazy(() => import("../board/game-board"));

export function Table({
  onFinalStrike,
  connection,
  session,
  preferences,
  onHome,
  onSettings,
}: {
  connection: CampaignConnection;
  onFinalStrike: () => void;
  session: Session;
  preferences: Preferences;
  onHome: () => void;
  onSettings: () => void;
}) {
  const { game } = connection;
  const [menuOpen, setMenuOpen] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(() =>
    game ? turnSeconds(game) : 0,
  );
  const invitation = useInvitation(game);
  const [audioReady, setAudioReady] = useState(tableSoundReady);

  useEffect(() => {
    configureTableSounds(preferences);
    if (preferences.tableSound) {
      preloadTableSounds();
      setAudioReady(tableSoundReady());
    } else setAudioReady(false);
  }, [preferences.tableSound, preferences.volume]);

  useEffect(() => {
    let mounted = true;
    const unlock = () => {
      if (tableSoundReady()) return;
      void unlockTableSound().then((ready) => {
        if (mounted) setAudioReady(ready);
      });
    };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      mounted = false;
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      stopTableSounds();
    };
  }, []);

  useEffect(() => {
    if (!game) return;
    const receivedAt = performance.now();
    const update = () =>
      setSecondsLeft(turnSeconds(game, performance.now() - receivedAt));
    update();
    const timer = window.setInterval(update, 200);
    return () => window.clearInterval(timer);
  }, [game?.serverNow, game?.turnDeadlineAt, game?.turnRemainingMs]);

  useEffect(() => {
    if (!menuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [menuOpen]);

  const { prior, resultHidden, attackInFlight } = useImpactPresentation(game);
  if (!game) return null;
  const { joinUrl } = invitation;

  const movementRolling = Boolean(
    game.animationPending &&
      prior &&
      game.events.some(
        (event) =>
          event.kind === "DICE" &&
          !prior.events.some((old) => old.id === event.id),
      ),
  );
  const visibleEvents =
    (resultHidden || movementRolling) && prior ? prior.events : game.events;
  const actionEvents = recentActionEvents(visibleEvents);
  const visibleGame = attackInFlight && prior ? prior : game;
  const objective = expeditionObjective(visibleGame);
  const active = game.players.find(
    (player) => player.id === game.activePlayerId,
  );
  const planning =
    game.plan && game.plan.step !== "resolve" ? game.plan : undefined;
  const showSummary = !!(
    planning &&
    game.roundSummary &&
    !game.wheel &&
    !game.paused &&
    !connection.animating &&
    !attackInFlight &&
    !resultHidden
  );
  const count = game.players.filter((p) => p.hp > 0 && !p.crossed).length;
  const movementLabel = planning
    ? planning.ready.length + "/" + count + " LISTOS"
    : game.wheel
      ? game.wheel.kind === "attack"
        ? "RULETA DE IMPACTO"
        : game.wheel.ability === "ultimate"
          ? "ESQUIVÁ EL GOLPE FUERTE"
          : "RULETA DE ESQUIVE"
      : game.plan
        ? "RESOLVIENDO ÓRDENES"
        : movementRolling
          ? "DADOS GIRANDO"
          : game.phase === "MOVEMENT"
            ? game.movementRoll === null && game.movementMode !== "EXPLORATION"
              ? "MOVIMIENTO · TIRADA PENDIENTE"
              : `MOVIMIENTO · ${game.movementLeft} CASILLAS`
            : connection.animating
              ? "ESPERANDO ANIMACIÓN"
              : game.actionUsed
                ? "ACCIÓN REALIZADA"
                : "FASE DE ACCIÓN";

  return (
    <main className="table-view" data-large-party={game.players.length > 4}>
      <section className="board-panel" aria-label="Mapa compartido">
        <Suspense
          fallback={<div className="loading">Desplegando el tablero…</div>}
        >
          <GameBoard
            key={(game.stage ?? 0) + "-" + (game.dungeon?.room ?? 0)}
            game={game}
            visionView={attackInFlight && prior ? prior : game}
            preferences={preferences}
            onAnimationComplete={connection.animationComplete}
            onFinalStrike={onFinalStrike}
          />
        </Suspense>
        <SignalNotice game={visibleGame} />
        <ComboAnnouncer
          game={visibleGame}
          reducedMotion={preferences.reducedMotion}
        />
        <TableDiceSpotlight
          game={game}
          resultHidden={resultHidden}
          reducedMotion={preferences.reducedMotion}
        />
        {game.wheel && !game.paused && (
          <CombatWheel
            key={game.revision}
            game={game}
            wheel={game.wheel}
            wheelOrigin={connection.wheelOrigin}
          />
        )}
      </section>

      <header className="table-hud" aria-label="Estado de la mesa">
        <div
          className="table-turn-summary"
          data-urgent={game.turnDeadlineAt !== null && secondsLeft <= 5}
        >
          <span className="table-round">
            {game.abyss && (
              <span className="abyss-wave">Oleada {game.abyss.wave} · </span>
            )}
            {game.encounterMode === "EXPLORATION" ? "EXPLORACIÓN · " : ""}RONDA{" "}
            {game.round}
            {game.dungeon &&
              !game.abyss &&
              " · " + challengeName(game.dungeon.challenge)}
          </span>
          <strong>
            {game.status === "WON"
              ? "ENCUENTRO COMPLETADO"
              : game.status === "LOST"
                ? "EXPEDICIÓN TERMINADA"
                : planning
                  ? planning.step === "position"
                    ? "I · POSICIÓN"
                    : "II · ATAQUE"
                  : game.wheel?.kind === "dodge"
                    ? "FASE ENEMIGA"
                    : `TURNO DE ${active ? travelerName(active, game.players.length) : "—"}`}
          </strong>
          {game.status === "ACTIVE" && (
            <>
              <span
                className="turn-countdown"
                role="timer"
                aria-label="Tiempo restante del turno"
                aria-live="off"
              >
                {game.plan?.step === "resolve" && !game.wheel
                  ? "EN CURSO"
                  : game.wheel && game.animationPending
                    ? "EN GUARDIA"
                    : game.turnDeadlineAt === null
                      ? `PAUSA · 00:${String(secondsLeft).padStart(2, "0")}`
                      : `00:${String(secondsLeft).padStart(2, "0")}`}
              </span>
              <span className="table-movement" title={movementLabel}>
                {movementLabel}
              </span>
              {connection.connected &&
                !connection.error &&
                !connection.animating &&
                !resultHidden &&
                !attackInFlight && (
                  <TableNotice game={game} secondsLeft={secondsLeft} />
                )}
            </>
          )}
        </div>

        <section className="party-bar" aria-label="Personajes de la partida">
          {game.players.map((player) => {
            const shownPlayer =
              attackInFlight && prior
                ? (prior.players.find((old) => old.id === player.id) ?? player)
                : player;
            const {
              hp,
              stats: { maxHp },
            } = shownPlayer;
            const playerState = player.crossed
              ? "EN LA PUERTA"
              : !game.onlinePlayerIds.includes(player.id)
                ? "SIN CONEXIÓN"
                : planning
                  ? hp <= 0
                    ? "CAÍDO"
                    : planning.ready.includes(player.id)
                      ? "✓ LISTO"
                      : "ELIGIENDO"
                  : player.id === active?.id
                    ? "SU TURNO"
                    : classes[player.classId].name;
            return (
              <article
                data-away={!game.onlinePlayerIds.includes(player.id)}
                key={player.id}
                data-fallen={hp <= 0}
                data-hero={player.classId}
                className={
                  (
                    planning
                      ? planning.ready.includes(player.id)
                      : player.id === active?.id
                  )
                    ? "active"
                    : ""
                }
                data-player-id={player.id}
                aria-label={`${travelerName(player, game.players.length)}, ${playerState}, ${hp} de ${maxHp} de vida`}
              >
                <img
                  src={classes[player.classId].portrait}
                  alt=""
                  draggable={false}
                />
                <div className="table-player-details">
                  <div className="table-player-heading">
                    <h2 title={player.name}>
                      {travelerName(player, game.players.length)}
                    </h2>
                    <span title={playerState}>{playerState}</span>
                  </div>
                  <Health hp={hp} max={maxHp} />
                  <div className="party-vitals">
                    <small>
                      {hp} / {maxHp} VIDA
                    </small>
                    <small
                      className="party-level"
                      title={`${shownPlayer.progress?.xp ?? 0} XP`}
                    >
                      Nv. {shownPlayer.progress?.level ?? 1}
                    </small>
                  </div>
                  <ResourceBar
                    classId={player.classId}
                    value={shownPlayer.resource}
                    compact
                  />
                </div>
              </article>
            );
          })}
        </section>

        <div className="table-tools">
          <button
            className="table-menu-toggle icon-button"
            aria-label={
              menuOpen ? "Cerrar opciones de la mesa" : "Opciones de la mesa"
            }
            aria-controls="table-menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          {session.role === "COORDINATOR" && (
            <PauseButton connection={connection} />
          )}
        </div>
      </header>

      {getBoss(visibleGame) ? (
        <BossHealth game={visibleGame} announce />
      ) : (
        objective && (
          <div className="table-objective" role="status">
            <strong>{objective.short}</strong> · {objective.detail}
          </div>
        )
      )}
      {connection.error && (
        <div className="table-alert" role="alert">
          {connection.error}
          <button onClick={connection.retry}>Reintentar</button>
        </div>
      )}

      {(actionEvents.length > 0 ||
        visibleGame.dungeon?.quest ||
        showSummary) && (
        <section className="table-chronicle" aria-label="Crónica de la mesa">
          {visibleGame.dungeon?.quest ? (
            <SideQuest game={visibleGame} />
          ) : (
            <span className="eyebrow">CRÓNICA DE LA MESA</span>
          )}
          {showSummary && <RoundSummary game={visibleGame} />}
          {(!showSummary || planning?.step !== "position") && (
            <ol className="event-log" aria-live="polite">
              {actionEvents.map((event) => (
                <li key={event.id}>
                  <span aria-hidden="true">{actionIcon(event)}</span>
                  <p>
                    {event.text}
                    {event.dice && (
                      <small>DADOS · {event.dice.join(" + ")}</small>
                    )}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </section>
      )}

      {menuOpen && (
        <button
          className="table-menu-backdrop"
          aria-label="Cerrar opciones de la mesa"
          onClick={() => setMenuOpen(false)}
        />
      )}
      <aside id="table-menu" className="table-menu" hidden={!menuOpen}>
        <h2>Opciones de la mesa</h2>
        <div className="table-code">
          MESA {game.mode === "ONLINE" ? "ONLINE" : "LOCAL"} <b>{game.code}</b>
        </div>
        {joinUrl && <CopyButton text={joinUrl} label="Copiar invitación" />}
        {session.role === "COORDINATOR" && (
          <InvitationAddress invitation={invitation} mode={game.mode} />
        )}
        {!joinUrl && (
          <p role="alert">
            {game.mode === "ONLINE"
              ? "Ingresá la dirección HTTPS del enlace temporal."
              : missingLocalAddress}
          </p>
        )}
        {session.role === "COORDINATOR" && (
          <Recovery game={game} session={session} />
        )}
        <button
          className="button small"
          onClick={() => {
            setMenuOpen(false);
            onSettings();
          }}
        >
          Configuración
        </button>
        {preferences.tableSound && preferences.volume > 0 && !audioReady && (
          <button
            className="button small"
            onClick={() => void unlockTableSound().then(setAudioReady)}
          >
            Activar sonido de la mesa
          </button>
        )}
        <button className="button small" onClick={onHome}>
          Volver al inicio
        </button>
        <div className="table-menu-meta">
          <span>Autoguardado · revisión {game.revision}</span>
          <span>✦ Enemigo · ▰ Cofre · ✧ Fuente · ◇ Salida</span>
        </div>
      </aside>
    </main>
  );
}
