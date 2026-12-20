import { travelerName } from "../ui/party";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Swords,
  Backpack,
  BookOpen,
  Gift,
  FlaskConical,
  EyeOff,
} from "lucide-react";
import { classes, abilities, combatPresentation } from "@umbral/content";
import type { Session, GameView } from "@umbral/protocol";
import type { CampaignConnection } from "../connection/use-campaign";
import { ResourceBar } from "../ui/resource-bar";
import { Health } from "../ui/shared";
import { useImpactPresentation } from "../ui/use-impact-presentation";
import { DieButtonArt } from "../ui/die-button-art";
import { DiceRoll } from "../ui/dice-roll";
import { InventoryDialog, type InventorySelection } from "./inventory-dialog";
import { HeroInventory, HeroSheet } from "./hero-journal";
import { SkillBar } from "./skill-bar";
import { Rescue } from "./rescue";
import { CombatWheel } from "./combat-wheel";
import { ComboHint } from "./elite-combos";
import { useControlHaptics } from "./use-control-haptics";
import { siteActions } from "./site-actions";
import { StatusGuide, StatusBadges } from "./status-guide";
import { PassiveGuide } from "./passive-guide";
import { TalentMenu } from "./talent-menu";
import { UltimatePreview } from "./ultimate-preview";
import { combatNotice } from "./combat-notice";
import { Tactics, inDanger } from "./boss-intro";
import { BattlePlan, planTitle } from "./battle-plan";
import "./stealth.css";
import { TurnClock, WatchPanel, outOfRange, turnAdvice } from "./turn-guidance";
import "./control-grimoire.css";
import { perceivedEnemies, perceptionRange } from "./perceived-enemies";
import { expeditionObjective } from "./expedition-objective";
import type { Preferences } from "../ui/shared";

type Ability = NonNullable<GameView["pendingAttack"]>["ability"];

const roleNames = {
  tank: "Tanque",
  rogue: "Pícaro",
  ranged: "Tirador",
  support: "Soporte",
  boss: "Jefe",
};

function aim(info: GameView["targets"][string] | undefined, ability: Ability) {
  return ability === "ultimate" ? info?.ultimate : info;
}

export function Controller({
  connection,
  session,
  preferences,
}: {
  connection: CampaignConnection;
  session: Session;
  preferences: Preferences;
}) {
  const { game, connected, pending, command, select } = connection;
  // El ancla pertenece al estado recibido y sobrevive al cambio de pestaña.
  const receivedAt = useMemo(() => performance.now(), [game?.serverNow]);
  useControlHaptics(
    connection,
    session.playerId,
    preferences.vibration !== false,
  );
  const [target, setTarget] = useState("");
  const [selectedAbility, setSelectedAbility] = useState<Ability>("basic");
  const [view, setView] = useState<"character" | "inventory" | "sheet">(
    "character",
  );
  const actor = game?.players.find((player) => player.id === session.playerId);
  // Las reservas de otros viajeros actualizan la revisión mientras miramos
  // la bolsa. Conservar la selección sólo dentro de la misma preparación
  // y si todas las piezas siguen en sus casillas originales.
  const preparation =
    actor &&
    game?.plan?.step === "position" &&
    !game.plan.ready.includes(actor.id)
      ? JSON.stringify([
          game.id,
          game.plan.since,
          actor.id,
          actor.equipment,
          actor.inventory,
          actor.potions,
        ])
      : undefined;
  const [inventorySelection, setInventorySelection] = useState<
    (InventorySelection & { preparation?: string }) | null
  >(null);
  useEffect(() => {
    setInventorySelection((previous) =>
      previous && game && preparation && previous.preparation === preparation
        ? { ...previous, revision: game.revision }
        : null,
    );
  }, [game?.revision, game?.activePlayerId, preparation]);
  useEffect(() => {
    if (game?.plan) setView("character");
  }, [game?.plan?.since]);
  const { prior, resultHidden, attackInFlight } = useImpactPresentation(game);
  const newRoll =
    game && (game.animationPending || game.animationUntil > game.serverNow)
      ? [...game.events]
          .reverse()
          .find(
            (event) =>
              event.id.startsWith(`${game.id}:${game.revision}:`) &&
              event.actorId === session.playerId &&
              ["DICE", "ATTACK_D20", "ATTACK_MISS_ROLL", "ATTACK_D6"].includes(
                event.kind,
              ),
          )
      : undefined;
  const [recentRoll, setRecentRoll] = useState<
    GameView["events"][number] | null
  >(null);
  const [resolvedRollId, setResolvedRollId] = useState<string | null>(null);
  const [dismissedRollId, setDismissedRollId] = useState<string | null>(null);
  useEffect(
    () => setSelectedAbility("basic"),
    [game?.activePlayerId, game?.round],
  );
  useEffect(() => {
    const attack = game?.pendingAttack;
    if (attack?.actorId === session.playerId) {
      setSelectedAbility(attack.ability);
      setTarget(attack.targetId);
    }
  }, [
    game?.pendingAttack?.targetId,
    game?.pendingAttack?.actorId,
    game?.pendingAttack?.ability,
    session.playerId,
  ]);
  useEffect(() => {
    if (!resolvedRollId) return;
    const timer = window.setTimeout(
      () => setDismissedRollId(resolvedRollId),
      combatPresentation.rollResultMs,
    );
    return () => window.clearTimeout(timer);
  }, [resolvedRollId]);
  useEffect(() => {
    if (!game || game.activePlayerId !== session.playerId) {
      setRecentRoll(null);
    } else if (newRoll) {
      setRecentRoll(newRoll);
    }
  }, [game?.activePlayerId, newRoll?.id, session.playerId]);
  const enemiesInRange =
    actor && game ? perceivedEnemies(actor, game.enemies) : [];
  const enemyIdsInRange = enemiesInRange.map((enemy) => enemy.id);
  const exhausted = !!game?.dungeon && game.actionUsed && !game.pendingAttack;
  const locked = !!game?.wheel || exhausted || !!game?.paused;
  useEffect(() => {
    if (
      !game ||
      game.plan ||
      !actor ||
      attackInFlight ||
      game.pendingAttack ||
      locked
    )
      return;
    const next =
      actor.classId === "paladin" && selectedAbility !== "basic"
        ? ""
        : enemyIdsInRange.includes(target)
          ? target
          : (enemyIdsInRange[0] ?? "");
    if (next !== target) setTarget(next);
    if (
      game.activePlayerId === actor.id &&
      game.selectedTarget !== (next || null)
    )
      select(next || null);
  }, [
    game?.revision,
    game?.activePlayerId,
    game?.selectedTarget,
    actor?.x,
    actor?.y,
    enemyIdsInRange.join("|"),
    selectedAbility,
    attackInFlight,
    locked,
    game?.pendingAttack?.targetId,
  ]);
  if (!game) return null;
  const player = game.players.find((p) => p.id === session.playerId);
  if (!player) return <p>No encontramos tu personaje.</p>;
  const current = game.players.find((p) => p.id === game.activePlayerId),
    active = current?.id === player.id && game.status === "ACTIVE";
  const preparing =
    game.plan?.step === "position" && !game.plan.ready.includes(player.id);
  const enabled =
    (game.plan ? preparing : active) &&
    connected &&
    !pending &&
    !locked &&
    !connection.animating &&
    !game.storageError;
  const canMove = enabled && game.phase === "MOVEMENT" && game.movementLeft > 0,
    canAct = enabled && !game.actionUsed;
  const canRollMovement =
    enabled &&
    game.phase === "MOVEMENT" &&
    game.movementRoll === null &&
    game.movementMode !== "EXPLORATION";
  const canRollAttack =
    canAct &&
    !game.pendingAttack &&
    !(player.classId === "paladin" && selectedAbility !== "basic") &&
    enemyIdsInRange.includes(target) &&
    !!aim(game.targets[target], selectedAbility)?.valid &&
    player.resource >=
      (selectedAbility === "special"
        ? 100
        : selectedAbility === "ultimate"
          ? 300
          : 0);
  const paladinAbility =
    player.classId === "paladin" && selectedAbility !== "basic";
  const nearbyEnemies = game.enemies.filter(
    (enemy) =>
      enemy.hp > 0 &&
      Math.max(Math.abs(enemy.x - player.x), Math.abs(enemy.y - player.y)) ===
        1,
  );
  const canCastPaladin =
    paladinAbility &&
    canAct &&
    !game.pendingAttack &&
    player.resource >= (selectedAbility === "special" ? 100 : 300) &&
    (selectedAbility === "special" || nearbyEnemies.length > 0);
  const canRollDamage =
    enabled && !!game.pendingAttack && game.pendingAttack.actorId === player.id;
  const combinedAttack =
    !!game.dungeon &&
    !game.pendingAttack &&
    (!paladinAbility || selectedAbility === "ultimate");
  const canRollBoth = paladinAbility ? canCastPaladin : canRollAttack;
  const selectedItem = inventorySelection
    ? game.items[inventorySelection.itemId]
    : undefined;
  const replacedId = selectedItem?.slot
    ? player.equipment[selectedItem.slot]
    : null;
  const shownRoll =
    newRoll ?? (game.activePlayerId === player.id ? recentRoll : null);
  const movementRolling = newRoll?.kind === "DICE";
  const visibleEvents =
    (movementRolling || resultHidden) && prior ? prior.events : game.events;
  const lastDice = [...visibleEvents].reverse().find((e) => e.dice)?.dice;
  const notice =
    resultHidden || (shownRoll && shownRoll.id !== dismissedRollId)
      ? ""
      : combatNotice(game, player.id);
  const shownEnemies =
    attackInFlight && prior
      ? perceivedEnemies(player, prior.enemies)
      : enemiesInRange;
  const shownPlayer =
    attackInFlight && prior
      ? (prior.players.find((old) => old.id === player.id) ?? player)
      : player;
  const shownTargets = attackInFlight && prior ? prior.targets : game.targets;
  const visibleGame = attackInFlight && prior ? prior : game;
  const stealth = visibleGame.stealth;
  const watching = visibleGame.enemies.some(
    (enemy) => enemy.vision?.state === "alert",
  );
  const preview =
    !paladinAbility && selectedAbility === "ultimate"
      ? shownTargets[target]?.ultimate
      : undefined;
  const nearby = siteActions(game, player);
  const classInfo = classes[player.classId];
  const objective = expeditionObjective(attackInFlight && prior ? prior : game);
  const danger = inDanger(visibleGame, shownPlayer);
  const waiting = !active && game.status === "ACTIVE";
  const selectedEnemy = shownEnemies.find((enemy) => enemy.id === target);
  const advice = turnAdvice(game, shownPlayer, selectedAbility, selectedEnemy, {
    roll: canRollMovement,
    move: canMove,
    attack: canRollBoth,
    damage: canRollDamage,
    danger,
    waiting,
    busy:
      !connected || !!pending || connection.animating || !!game.storageError,
  });
  return (
    <main
      className="controller grimoire"
      data-hero={player.classId}
      data-planned={!!game.plan}
    >
      {game.wheel?.playerId === player.id &&
        !game.paused &&
        connected &&
        !game.storageError &&
        !(pending && connection.error) && (
          <CombatWheel
            key={game.revision}
            game={game}
            wheel={game.wheel}
            wheelOrigin={connection.wheelOrigin}
            disabled={!!pending}
            rejected={!!connection.error && !pending}
            onStop={(frameMs) =>
              command({ type: "STOP_WHEEL", frameMs }, game.revision)
            }
          />
        )}
      <nav
        className="controller-tabs"
        role="tablist"
        aria-label="Secciones del control"
      >
        <button
          id="tab-character"
          role="tab"
          aria-selected={view === "character"}
          aria-controls="panel-character"
          onClick={() => setView("character")}
        >
          <Swords size={16} /> {game.plan ? "Combate" : "Personaje"}
        </button>
        <button
          id="tab-inventory"
          role="tab"
          aria-selected={view === "inventory"}
          aria-controls="panel-inventory"
          onClick={() => setView("inventory")}
        >
          {shownPlayer.gearReward ? (
            <Gift
              size={16}
              className="gear-gift"
              aria-label="Recompensa disponible"
            />
          ) : (
            <Backpack size={16} />
          )}{" "}
          Inventario
          <small>{player.inventory.filter(Boolean).length}/4</small>
        </button>
        <button
          id="tab-sheet"
          role="tab"
          aria-selected={view === "sheet"}
          aria-controls="panel-sheet"
          onClick={() => setView("sheet")}
        >
          <BookOpen size={16} /> Ficha
        </button>
      </nav>
      {game.plan ? (
        <BattlePlan
          key={game.plan.since}
          game={game}
          player={player}
          receivedAt={receivedAt}
          connection={connection}
          hidden={view !== "character"}
          notice={notice}
          inventory={() => setView("inventory")}
        />
      ) : (
        <div
          id="panel-character"
          className="controller-screen character-screen"
          role="tabpanel"
          aria-labelledby="tab-character"
          hidden={view !== "character"}
        >
          <div
            className={`turn-banner ${active ? "my-turn" : ""}`}
            data-danger={danger}
          >
            <span className="live-dot" aria-hidden="true" />
            <div>
              <strong>
                {player.crossed
                  ? "Cruzaste la puerta"
                  : connection.animating
                    ? "Animación en curso"
                    : game.status === "WON"
                      ? "Encuentro completado"
                      : game.status === "LOST"
                        ? "La expedición ha caído"
                        : active
                          ? "Es tu turno"
                          : current
                            ? game.players.length > 4
                              ? `Juega J${current.slot + 1}`
                              : `Juega ${current.name}`
                            : "Turno de la mesa"}
              </strong>
              <small>
                RONDA {game.round} ·{" "}
                {player.crossed
                  ? "ESPERANDO AL GRUPO"
                  : connection.animating
                    ? "ESPERANDO A QUE TERMINE"
                    : game.wheel
                      ? game.wheel.kind === "attack"
                        ? "IMPACTO"
                        : "ESQUIVE"
                      : game.actionUsed
                        ? "ACCIÓN REALIZADA"
                        : game.phase === "MOVEMENT"
                          ? "MOVIMIENTO"
                          : "ACCIÓN"}
              </small>
            </div>
            {visibleGame.dungeon ? (
              <Tactics game={visibleGame} player={shownPlayer} />
            ) : (
              <span className="pill" title={objective?.detail}>
                {objective?.short ?? `#${player.slot + 1}`}
              </span>
            )}
            <StatusGuide
              stage={game.stage}
              lunarSites={game.stage === 2 && game.chests.length > 0}
              player={shownPlayer}
              enemies={shownEnemies}
              perception={stealth !== undefined}
            />
            <PassiveGuide
              player={shownPlayer}
              players={game.players}
              enemies={shownEnemies}
            />
          </div>
          {shownRoll && shownRoll.id !== dismissedRollId && (
            <div
              className="character-dice-overlay"
              data-testid="character-dice-overlay"
            >
              <DiceRoll
                key={shownRoll.id}
                event={shownRoll}
                kind={
                  shownRoll.kind === "DICE"
                    ? "movement"
                    : shownRoll.dice?.length === 2
                      ? "attack"
                      : shownRoll.kind === "ATTACK_D6"
                        ? "d6"
                        : "d20"
                }
                reveal
                reducedMotion={preferences.reducedMotion}
                onResolved={() => setResolvedRollId(shownRoll.id)}
              />
            </div>
          )}
          <section className={`character-card ${player.classId}`}>
            <div className="character-copy">
              <div className="hero-identity">
                <div>
                  <span className="eyebrow">{classInfo.name}</span>
                  <h1 title={player.name}>
                    {travelerName(player, game.players.length)}
                  </h1>
                </div>
                <TalentMenu
                  duringCombat={!!game.dungeon}
                  player={shownPlayer}
                  revision={game.revision}
                  active={active}
                  enabled={
                    !game.dungeon &&
                    enabled &&
                    player.hp > 0 &&
                    !game.pendingAttack
                  }
                  attackPending={!!game.pendingAttack}
                  saving={pending?.action.type === "LEARN_TALENT"}
                  error={connection.error}
                  learn={(talentId, revision) =>
                    command({ type: "LEARN_TALENT", talentId }, revision)
                  }
                />
              </div>
              <p>{classes[player.classId].title}</p>
              <Health hp={shownPlayer.hp} max={shownPlayer.stats.maxHp} label />
            </div>
            <img
              src={classInfo.idlePortrait}
              alt={classes[player.classId].name}
            />
            <ResourceBar
              classId={player.classId}
              value={shownPlayer.resource}
            />
          </section>

          <div
            className="turn-advice"
            data-danger={danger}
            data-active={active}
          >
            <span role="status">
              {danger ? "! " : "✦ "}
              {advice}
            </span>
            {view === "character" && (
              <TurnClock game={game} receivedAt={receivedAt} />
            )}
          </div>
          {waiting ? (
            <WatchPanel game={visibleGame} player={shownPlayer} />
          ) : (
            <>
              <div className="control-columns">
                <section
                  className="panel movement-panel"
                  data-ready={canRollMovement || canMove}
                >
                  <div className="panel-heading">
                    <h2
                      data-sight={
                        stealth === undefined
                          ? undefined
                          : stealth
                            ? "hidden"
                            : watching
                              ? "alert"
                              : "searching"
                      }
                    >
                      {player.effects?.some((e) => e.kind === "root")
                        ? "Raíces"
                        : stealth !== undefined
                          ? stealth
                            ? "Sigilo"
                            : watching
                              ? "¡Alerta!"
                              : "Buscando"
                          : game.encounterMode === "EXPLORATION"
                            ? "Exploración"
                            : "Movimiento"}
                    </h2>
                    <span>{game.movementLeft} CASILLAS</span>
                  </div>
                  <button
                    className="dice-button"
                    data-recommended={
                      canRollMovement && (!canRollBoth || danger)
                    }
                    aria-label="Tirar movimiento D6"
                    disabled={!canRollMovement}
                    onClick={() => command({ type: "ROLL_MOVEMENT" })}
                  >
                    <DieButtonArt
                      sides={6}
                      enabled={canRollMovement}
                      reducedMotion={preferences.reducedMotion}
                    />
                    <span className="die-button-label">
                      {game.movementMode === "EXPLORATION"
                        ? "Sin tirada"
                        : game.movementRoll === null || movementRolling
                          ? "Tirar D6"
                          : `D6: ${game.movementRoll}`}
                    </span>
                  </button>
                  <div
                    className="dpad"
                    data-recommended={canMove && (!canRollBoth || danger)}
                  >
                    <button
                      className="up"
                      aria-label="Mover arriba"
                      disabled={!canMove}
                      onClick={() =>
                        command({ type: "MOVE_STEP", direction: "UP" })
                      }
                    >
                      <ArrowUp />
                    </button>
                    <button
                      className="left"
                      aria-label="Mover izquierda"
                      disabled={!canMove}
                      onClick={() =>
                        command({ type: "MOVE_STEP", direction: "LEFT" })
                      }
                    >
                      <ArrowLeft />
                    </button>
                    <span className="dpad-center">✦</span>
                    <button
                      className="right"
                      aria-label="Mover derecha"
                      disabled={!canMove}
                      onClick={() =>
                        command({ type: "MOVE_STEP", direction: "RIGHT" })
                      }
                    >
                      <ArrowRight />
                    </button>
                    <button
                      className="down"
                      aria-label="Mover abajo"
                      disabled={!canMove}
                      onClick={() =>
                        command({ type: "MOVE_STEP", direction: "DOWN" })
                      }
                    >
                      <ArrowDown />
                    </button>
                  </div>
                </section>
                <section
                  className="panel attack-panel"
                  data-ready={canRollBoth || canRollDamage}
                >
                  <div className="panel-heading">
                    <h2>Tu acción</h2>
                    {preview?.valid ? (
                      <UltimatePreview
                        name={abilities[player.classId].ultimate}
                        preview={preview}
                        enemies={shownEnemies}
                      />
                    ) : (
                      <span>UNA POR TURNO</span>
                    )}
                  </div>
                  <label className="field-label">
                    {paladinAbility
                      ? "Efecto de la habilidad"
                      : "Elegí un objetivo"}
                  </label>
                  {paladinAbility && (
                    <p className="muted">
                      {selectedAbility === "special"
                        ? "Aumenta tu armadura y resistencia mágica un 75%. Los aliados vivos a una casilla al activar reciben un 25%, sin diagonales. No causa daño."
                        : "Daña a los enemigos en las ocho casillas alrededor de tu personaje." +
                          (stealth ? " Sigilo ×1,50 sin D6." : "")}
                    </p>
                  )}
                  {!paladinAbility && (
                    <div className="target-list">
                      {shownEnemies.map((enemy) => {
                        const shot = aim(
                          shownTargets[enemy.id],
                          selectedAbility,
                        );
                        return (
                          <button
                            key={enemy.id}
                            disabled={locked || !!game.pendingAttack}
                            aria-pressed={target === enemy.id}
                            className={target === enemy.id ? "selected" : ""}
                            onClick={() => {
                              if (game.pendingAttack) return;
                              setTarget(enemy.id);
                              select(enemy.id);
                            }}
                          >
                            <span>
                              {enemy.vision?.state === "alert"
                                ? "! "
                                : enemy.vision?.state === "searching"
                                  ? "? "
                                  : ""}
                              {enemy.name}
                              <small>
                                {enemy.role && roleNames[enemy.role] + " · "}
                                {enemy.hp}/{enemy.maxHp} vida
                                {enemy.supportBonus &&
                                  ` · Apoyo +${enemy.supportBonus}`}
                                <StatusBadges entity={enemy} />
                              </small>
                            </span>
                            <b>
                              {shot?.valid
                                ? `${shot.chance}%`
                                : selectedAbility === "ultimate" ||
                                    !outOfRange(shownPlayer, enemy)
                                  ? "Sin tiro"
                                  : "Lejos"}
                            </b>
                          </button>
                        );
                      })}
                      {shownEnemies.length === 0 && (
                        <p className="muted">
                          {game.enemies.some((enemy) => enemy.hp > 0)
                            ? `No percibís enemigos a ${perceptionRange} casillas.`
                            : "El patio está despejado."}
                        </p>
                      )}
                    </div>
                  )}
                  <ComboHint
                    player={shownPlayer}
                    game={game}
                    enemy={selectedEnemy}
                  />
                  <SkillBar
                    player={shownPlayer}
                    selected={selectedAbility}
                    select={setSelectedAbility}
                    disabled={!canAct || !!game.pendingAttack}
                  />
                  {paladinAbility && !combinedAttack && (
                    <button
                      className="button primary"
                      disabled={!canCastPaladin}
                      onClick={() =>
                        command({
                          type: "CAST_PALADIN",
                          ability:
                            selectedAbility === "ultimate"
                              ? "ultimate"
                              : "special",
                        })
                      }
                    >
                      Activar {abilities.paladin[selectedAbility]}
                    </button>
                  )}
                  {combinedAttack && (
                    <button
                      type="button"
                      className="attack-die combined-attack"
                      data-recommended={
                        canRollBoth && !(danger && (canMove || canRollMovement))
                      }
                      aria-label={`Tirar D20 y D6 para ${selectedAbility === "basic" ? classInfo.attack : abilities[player.classId][selectedAbility]}`}
                      disabled={!canRollBoth}
                      onClick={() =>
                        command(
                          paladinAbility
                            ? { type: "CAST_PALADIN", ability: "ultimate" }
                            : {
                                type: "ATTACK",
                                targetId: target,
                                ability: selectedAbility,
                              },
                          game.revision,
                        )
                      }
                    >
                      <DieButtonArt
                        sides={20}
                        enabled={canRollBoth}
                        reducedMotion={preferences.reducedMotion}
                      />
                      <DieButtonArt
                        sides={6}
                        enabled={canRollBoth}
                        reducedMotion={preferences.reducedMotion}
                      />
                      <span>Tirar D20 + D6</span>
                    </button>
                  )}
                  {!combinedAttack && (!paladinAbility || canRollDamage) && (
                    <div
                      className="attack-dice-pair"
                      aria-label="Dados de ataque"
                    >
                      {!paladinAbility && (
                        <button
                          className="die-button attack-die"
                          aria-label={`Tirar D20 para ${selectedAbility === "basic" ? "ataque básico" : selectedAbility === "special" ? "especial" : "ulti"}`}
                          disabled={!canRollAttack}
                          onClick={() =>
                            command({
                              type: "ATTACK",
                              targetId: target,
                              ability: selectedAbility,
                            })
                          }
                        >
                          <DieButtonArt
                            sides={20}
                            enabled={canRollAttack}
                            reducedMotion={preferences.reducedMotion}
                          />
                          <span>D20 · ataque</span>
                        </button>
                      )}
                      {stealth && !canRollDamage ? (
                        <div
                          className="surprise-bonus"
                          aria-label="Ataque sorpresa. Si impactás, daño por 1,50 sin tirar el D6."
                        >
                          <EyeOff size={18} aria-hidden />
                          <strong>×1,50</strong>
                          <span>Sin D6</span>
                        </div>
                      ) : (
                        <button
                          className="die-button attack-die"
                          aria-label="Tirar D6 para calcular el daño"
                          disabled={!canRollDamage}
                          onClick={() => command({ type: "ROLL_ATTACK_D6" })}
                        >
                          <DieButtonArt
                            sides={6}
                            enabled={canRollDamage}
                            reducedMotion={preferences.reducedMotion}
                          />
                          <span>D6 · daño</span>
                        </button>
                      )}
                    </div>
                  )}
                  {nearby.length > 0 && active && !game.actionUsed && (
                    <div
                      className={
                        game.stage === 2
                          ? "nearby-actions lunar-actions"
                          : "nearby-actions"
                      }
                      aria-label="Interacciones disponibles"
                    >
                      {nearby.map((object) => (
                        <button
                          key={object.id}
                          className="button small"
                          title={object.description}
                          disabled={!canAct || object.disabled}
                          onClick={() =>
                            command({ type: "INTERACT", targetId: object.id })
                          }
                        >
                          {object.label}
                        </button>
                      ))}
                    </div>
                  )}
                </section>
              </div>
              <section
                className="panel potion-panel"
                data-tonic={!!player.tonic}
                aria-label="Pociones"
              >
                <div className="panel-heading">
                  <h2>Pociones{player.tonic ? " · Furia +3" : ""}</h2>
                  <span>{player.potions.filter(Boolean).length} / 4</span>
                </div>
                <div className="quick-items" aria-label="Consumibles rápidos">
                  {player.potions.map((id, index) => {
                    const item = id ? game.items[id] : undefined;
                    const usable =
                      !!item && (item.heal > 0 || item.restoreResource > 0);
                    return (
                      <button
                        key={index}
                        disabled={!canAct || !usable}
                        onClick={() =>
                          item &&
                          setInventorySelection({
                            origin: "potion",
                            itemId: item.id,
                            revision: game.revision,
                          })
                        }
                        title={
                          usable
                            ? `Usar ${item.name}`
                            : `Espacio ${index + 1} sin consumible`
                        }
                      >
                        <FlaskConical size={15} aria-hidden="true" />
                        <span>
                          {usable ? item.name : `Poción ${index + 1}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            </>
          )}
        </div>
      )}
      <div
        id="panel-inventory"
        className="controller-screen journal-screen"
        role="tabpanel"
        aria-labelledby="tab-inventory"
        hidden={view !== "inventory"}
      >
        <HeroInventory
          game={visibleGame}
          player={shownPlayer}
          onSelect={(selection) =>
            setInventorySelection({ ...selection, preparation })
          }
          enabled={
            enabled && player.hp > 0 && !game.pendingAttack && !attackInFlight
          }
          claim={(level) =>
            command({ type: "CLAIM_GEAR", level }, game.revision)
          }
        />
      </div>
      <div
        id="panel-sheet"
        className="controller-screen journal-screen"
        role="tabpanel"
        aria-labelledby="tab-sheet"
        hidden={view !== "sheet"}
      >
        {view === "sheet" && (
          <HeroSheet game={visibleGame} player={shownPlayer} />
        )}
      </div>
      {game.plan ? (
        view !== "character" && (
          <div className="plan-return">
            <span>
              {preparing
                ? game.plan.potionUsed
                  ? "Poción usada"
                  : "Prepará tu equipo"
                : "Solo consulta"}
            </span>
            {game.plan.step !== "resolve" && (
              <TurnClock game={game} receivedAt={receivedAt} />
            )}
            <button className="button" onClick={() => setView("character")}>
              {planTitle[game.plan.step]} <ArrowRight size={16} />
            </button>
          </div>
        )
      ) : (
        <div className="controller-footer">
          {view !== "character" && (
            <TurnClock game={game} receivedAt={receivedAt} />
          )}
          {visibleGame.dungeon &&
          visibleGame.status === "ACTIVE" &&
          (!notice || (active && !game.actionUsed && !game.pendingAttack)) &&
          visibleGame.players.some((p) => p.hp === 0 && !p.crossed) ? (
            <Rescue
              key={visibleGame.revision}
              game={visibleGame}
              player={shownPlayer}
              enabled={canAct && !attackInFlight && !game.pendingAttack}
              revive={(targetId, revision) =>
                command({ type: "REVIVE", targetId }, revision)
              }
            />
          ) : (
            <span
              role="status"
              className={notice ? "combat-notice" : undefined}
            >
              {notice ||
                (lastDice
                  ? `Últimos dados: ${lastDice.join(" · ")}`
                  : active
                    ? "Tu turno"
                    : "En espera")}
            </span>
          )}
          <button
            className="button end-turn"
            disabled={!enabled}
            onClick={() => command({ type: "END_TURN" })}
          >
            {game.wheel?.kind === "dodge"
              ? "Fase enemiga"
              : active && exhausted
                ? "Pasando turno"
                : "Finalizar turno"}{" "}
            <ArrowRight size={16} />
          </button>
        </div>
      )}
      {inventorySelection && selectedItem && (
        <InventoryDialog
          key={inventorySelection.itemId}
          selection={inventorySelection}
          item={selectedItem}
          rune={player.rune}
          equipment={player.equipment}
          items={game.items}
          replacedItem={
            inventorySelection.origin === "bag" && replacedId
              ? game.items[replacedId]
              : undefined
          }
          bagPosition={player.inventory.indexOf(inventorySelection.itemId)}
          hasSpace={player.inventory.includes(null)}
          plan={game.plan}
          enabled={
            canAct &&
            !game.pendingAttack &&
            player.hp > 0 &&
            inventorySelection.revision === game.revision &&
            (inventorySelection.origin !== "bag" ||
              selectedItem.allowedClasses.includes(player.classId))
          }
          onCancel={() => setInventorySelection(null)}
          onConfirm={(action) => {
            command(action, inventorySelection.revision);
            setInventorySelection(null);
          }}
        />
      )}
    </main>
  );
}
