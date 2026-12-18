import { useEffect, useState, type CSSProperties } from "react";
import {
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Swords,
  Shield,
  Sparkles,
  Backpack,
  Gift,
  Hand,
  Shirt,
  Footprints,
  FlaskConical,
  Crosshair,
  Wind,
  WandSparkles,
  MoveHorizontal,
  Eye,
  EyeOff,
} from "lucide-react";
import {
  classes,
  equipmentSlots,
  abilities,
  combatPresentation,
} from "@umbral/content";
import type { Session, GameView } from "@umbral/protocol";
import type { CampaignConnection } from "../connection/use-campaign";
import { ResourceBar } from "../ui/resource-bar";
import { Health } from "../ui/shared";
import { useImpactPresentation } from "../ui/use-impact-presentation";
import { DieButtonArt } from "../ui/die-button-art";
import { DiceRoll } from "../ui/dice-roll";
import { InventoryDialog, type InventorySelection } from "./inventory-dialog";
import { GearReward, rarityName } from "./gear-info";
import { siteActions } from "./site-actions";
import { StatusGuide, StatusBadges } from "./status-guide";
import { PassiveGuide } from "./passive-guide";
import { TalentMenu } from "./talent-menu";
import { UltimatePreview } from "./ultimate-preview";
import { combatNotice } from "./combat-notice";
import { Tactics, inDanger } from "./boss-intro";
import "./stealth.css";
import { perceivedEnemies, perceptionRange } from "./perceived-enemies";
import { expeditionObjective } from "./expedition-objective";
import type { Preferences } from "../ui/shared";

type Ability = NonNullable<GameView["pendingAttack"]>["ability"];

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
  const [target, setTarget] = useState("");
  const [selectedAbility, setSelectedAbility] = useState<Ability>("basic");
  const [view, setView] = useState<"character" | "inventory">("character");
  const [inventorySelection, setInventorySelection] =
    useState<InventorySelection | null>(null);
  useEffect(() => {
    setInventorySelection(null);
  }, [game?.revision, game?.activePlayerId]);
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
  const actor = game?.players.find((player) => player.id === session.playerId);
  const enemiesInRange =
    actor && game ? perceivedEnemies(actor, game.enemies) : [];
  const enemyIdsInRange = enemiesInRange.map((enemy) => enemy.id);
  useEffect(() => {
    if (!game || !actor || attackInFlight || game.pendingAttack) return;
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
    game?.pendingAttack?.targetId,
  ]);
  if (!game) return null;
  const player = game.players.find((p) => p.id === session.playerId);
  if (!player) return <p>No encontramos tu personaje.</p>;
  const current = game.players.find((p) => p.id === game.activePlayerId),
    active = current?.id === player.id && game.status === "ACTIVE";
  const enabled =
    active &&
    connected &&
    !pending &&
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
  const stats = [
    { label: "Precisión", value: shownPlayer.stats.accuracy, Icon: Crosshair },
    { label: "Esquive", value: shownPlayer.stats.dodge, Icon: Eye },
    { label: "Agilidad", value: shownPlayer.stats.agility, Icon: Wind },
    { label: "Defensa física", value: shownPlayer.stats.defense, Icon: Shield },
    {
      label: "Resistencia mágica",
      value: shownPlayer.stats.resistance,
      Icon: Sparkles,
    },
    { label: "Alcance", value: shownPlayer.stats.range, Icon: MoveHorizontal },
    {
      label: "Daño físico",
      value: shownPlayer.stats.physicalDamage ?? classInfo.demoDamage.physical,
      Icon: Swords,
    },
    {
      label: "Daño mágico",
      value: shownPlayer.stats.magicDamage ?? classInfo.demoDamage.magic,
      Icon: WandSparkles,
    },
  ];
  const itemIcon = (
    item: GameView["items"][string] | undefined,
    slot = item?.slot,
  ) =>
    item?.heal ? (
      <FlaskConical />
    ) : slot === "gloves" ? (
      <Hand />
    ) : slot === "pants" || slot === "boots" ? (
      <Footprints />
    ) : slot === "chest" ? (
      <Shirt />
    ) : slot === "weapon" ? (
      player.classId === "mage" ? (
        <WandSparkles />
      ) : player.classId === "archer" ? (
        <Crosshair />
      ) : player.classId === "paladin" ? (
        <Shield />
      ) : (
        <Swords />
      )
    ) : (
      <Shield />
    );
  return (
    <main className="controller" data-hero={player.classId}>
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
          <Swords size={16} /> Personaje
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
      </nav>
      <div
        id="panel-character"
        className="controller-screen character-screen"
        role="tabpanel"
        aria-labelledby="tab-character"
        hidden={view !== "character"}
      >
        <div
          className={`turn-banner ${active ? "my-turn" : ""}`}
          data-danger={inDanger(visibleGame, shownPlayer)}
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
                        : `Turno de ${current?.name ?? "la mesa"}`}
            </strong>
            <small>
              RONDA {game.round} ·{" "}
              {player.crossed
                ? "ESPERANDO AL GRUPO"
                : connection.animating
                  ? "ESPERANDO A QUE TERMINE"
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
                <h1 title={player.name}>{player.name}</h1>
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
            <div className="stat-grid" aria-label="Estadísticas del personaje">
              {stats.map(({ label, value, Icon }) => (
                <div
                  className="stat-entry"
                  key={label}
                  title={`${label}: ${value}`}
                >
                  <Icon size={13} aria-hidden="true" />
                  <span>{label}</span>
                  <b>{value}</b>
                  <i
                    className="stat-meter"
                    style={
                      {
                        "--stat-fill": `${Math.min(value, 10) * 10}%`,
                      } as CSSProperties
                    }
                  />
                </div>
              ))}
            </div>
          </div>
          <img
            src={classInfo.idlePortrait}
            alt={classes[player.classId].name}
          />
          <ResourceBar classId={player.classId} value={shownPlayer.resource} />
        </section>
        <div className="control-columns">
          <section
            className="panel movement-panel"
            data-ready={active && game.phase === "MOVEMENT"}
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
            <div className="dpad">
              <button
                className="up"
                aria-label="Mover arriba"
                disabled={!canMove}
                onClick={() => command({ type: "MOVE_STEP", direction: "UP" })}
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
          <section className="panel attack-panel" data-ready={canAct}>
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
            <div className="attack-name">
              <Swords />
              <div>
                <h3>
                  {selectedAbility === "basic"
                    ? classes[player.classId].attack
                    : abilities[player.classId][selectedAbility]}
                </h3>
                <small>
                  {selectedAbility === "ultimate" && !paladinAbility
                    ? "Consultá el alcance en Estados"
                    : `Alcance: ${player.stats.range} ${player.stats.range === 1 ? "casilla" : "casillas"}`}
                </small>
              </div>
            </div>
            <label className="field-label">
              {paladinAbility ? "Efecto de la habilidad" : "Elegí un objetivo"}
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
                  const shot = aim(shownTargets[enemy.id], selectedAbility);
                  return (
                    <button
                      key={enemy.id}
                      disabled={!!game.pendingAttack}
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
                          {enemy.hp}/{enemy.maxHp} vida
                          <StatusBadges entity={enemy} />
                        </small>
                      </span>
                      <b>
                        {shot?.valid
                          ? `${shot.chance}%`
                          : selectedAbility === "ultimate"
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
            <div className="special-actions">
              {(["special", "ultimate"] as const).map((ability) => (
                <button
                  key={ability}
                  className={`button ability-button ${selectedAbility === ability ? "selected" : ""}`}
                  aria-pressed={selectedAbility === ability}
                  disabled={
                    !canAct ||
                    !!game.pendingAttack ||
                    (player.classId !== "paladin" &&
                      selectedAbility !== ability &&
                      (!enemyIdsInRange.includes(target) ||
                        !aim(game.targets[target], ability)?.valid)) ||
                    (player.classId === "paladin" &&
                      ability === "ultimate" &&
                      nearbyEnemies.length === 0) ||
                    player.resource < (ability === "special" ? 100 : 300)
                  }
                  onClick={() =>
                    setSelectedAbility(
                      selectedAbility === ability ? "basic" : ability,
                    )
                  }
                >
                  <Sparkles size={16} />
                  <span>
                    {abilities[player.classId][ability]}
                    <small>
                      {ability === "special"
                        ? "Especial · consume 1/3"
                        : "Ulti · consume 3/3"}
                    </small>
                  </span>
                </button>
              ))}
            </div>
            {paladinAbility && (
              <button
                className="button primary"
                disabled={!canCastPaladin}
                onClick={() =>
                  command({
                    type: "CAST_PALADIN",
                    ability:
                      selectedAbility === "ultimate" ? "ultimate" : "special",
                  })
                }
              >
                Activar {abilities.paladin[selectedAbility]}
              </button>
            )}
            {(!paladinAbility || canRollDamage) && (
              <div className="attack-dice-pair" aria-label="Dados de ataque">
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
        <section className="panel potion-panel" aria-label="Pociones">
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
                  <span>{usable ? item.name : `Poción ${index + 1}`}</span>
                </button>
              );
            })}
          </div>
        </section>
      </div>
      <div
        id="panel-inventory"
        className="controller-screen inventory-screen"
        role="tabpanel"
        aria-labelledby="tab-inventory"
        hidden={view !== "inventory"}
      >
        <section className="panel inventory">
          <div className="panel-heading">
            <h2>
              <Backpack size={18} /> Inventario
            </h2>
            {shownPlayer.gearReward ? (
              <GearReward
                key={shownPlayer.gearReward.level}
                reward={shownPlayer.gearReward}
                player={shownPlayer}
                items={game.items}
                enabled={
                  enabled &&
                  player.hp > 0 &&
                  !game.pendingAttack &&
                  !attackInFlight
                }
                claim={(level) =>
                  command({ type: "CLAIM_GEAR", level }, game.revision)
                }
              />
            ) : (
              <span>
                {player.inventory.filter(Boolean).length} / 4 ESPACIOS
              </span>
            )}
          </div>
          <div className="bag-grid">
            {player.inventory.map((id, index) => {
              const item = id ? game.items[id] : undefined;
              return (
                <button
                  key={index}
                  className={`bag-slot ${item ? "filled" : ""}`}
                  data-rarity={item && (item.gear?.rarity ?? "common")}
                  aria-haspopup="dialog"
                  title={
                    item
                      ? `${item.name} · ${item.allowedClasses.map((id) => classes[id].name).join(", ")}`
                      : "Espacio vacío"
                  }
                  disabled={!item}
                  onClick={() =>
                    item &&
                    setInventorySelection({
                      origin: "bag",
                      itemId: item.id,
                      revision: game.revision,
                    })
                  }
                >
                  <span className="bag-index">0{index + 1}</span>
                  {item ? itemIcon(item) : <PlusMark />}
                  <span>{item?.name ?? "Vacío"}</span>
                  {item && <small>{rarityName(item.gear)} · Ver detalle</small>}
                </button>
              );
            })}
          </div>
          <div className="panel-heading equipment-title">
            <h3>Equipo</h3>
            <span>TOCÁ UNA PIEZA PARA VER SUS BONOS</span>
          </div>
          <div className="equipment-stage">
            <div className="inventory-portrait" aria-hidden="true">
              <img src={classInfo.idlePortrait} alt="" />
            </div>
            <div className="equipment-column">
              <div className="equipment-grid">
                {Object.entries(equipmentSlots).map(([slot, label]) => {
                  const id =
                      player.equipment[slot as keyof typeof equipmentSlots],
                    item = id ? game.items[id] : undefined;
                  return (
                    <button
                      className={`equipment-slot equipment-slot-${slot} ${item ? "filled" : ""}`}
                      key={slot}
                      disabled={!item}
                      aria-haspopup="dialog"
                      data-rarity={item && (item.gear?.rarity ?? "common")}
                      onClick={() =>
                        item &&
                        setInventorySelection({
                          origin: "equipment",
                          slot: slot as keyof typeof equipmentSlots,
                          itemId: item.id,
                          revision: game.revision,
                        })
                      }
                    >
                      <span>
                        {slot === "weapon" && player.classId === "paladin"
                          ? "Escudo"
                          : label}
                      </span>
                      {itemIcon(item, slot as keyof typeof equipmentSlots)}
                      <b>
                        {item && player.rune === item.id && "✦ "}
                        {item?.name ?? "Sin equipar"}
                      </b>
                      {item && <small>{rarityName(item.gear)}</small>}
                    </button>
                  );
                })}
              </div>
              {(player.equipment.gloves || player.equipment.pants) && (
                <div className="legacy-equipment">
                  {(["gloves", "pants"] as const).map((slot) => {
                    const id = player.equipment[slot],
                      item = id ? game.items[id] : undefined;
                    return item ? (
                      <button
                        key={slot}
                        aria-haspopup="dialog"
                        onClick={() =>
                          setInventorySelection({
                            origin: "equipment",
                            slot,
                            itemId: item.id,
                            revision: game.revision,
                          })
                        }
                      >
                        {slot === "gloves" ? "Guantes" : "Piernas"} ·{" "}
                        {item.name}
                      </button>
                    ) : null;
                  })}
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
      <div className="controller-footer">
        <span role="status" className={notice ? "combat-notice" : undefined}>
          {notice ||
            (lastDice
              ? `Últimos dados: ${lastDice.join(" · ")}`
              : "Los dados esperan su momento.")}
        </span>
        <button
          className="button gold"
          disabled={!enabled}
          onClick={() => command({ type: "END_TURN" })}
        >
          Finalizar turno <ArrowRight size={16} />
        </button>
      </div>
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
function PlusMark() {
  return <span className="empty-plus">+</span>;
}
