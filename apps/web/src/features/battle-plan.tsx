import { useState } from "react";
import {
  Check,
  Heart,
  HeartPulse,
  Footprints,
  Swords,
  SkipForward,
  FlaskConical,
  Crosshair,
  Sword,
  Shield,
  Sparkles,
} from "lucide-react";
import type {
  BattleOrder,
  EnemyView,
  GameView,
  PlayerView,
} from "@umbral/protocol";
import { classes, abilities } from "@umbral/content";
import type { CampaignConnection } from "../connection/use-campaign";
import { TurnClock } from "./turn-guidance";
import { BattleMap, cellName, enemyRole, same, type Cell } from "./battle-map";
import { SkillBar } from "./skill-bar";
import { hitHint } from "./field-tactics";
import { Tactics } from "./boss-intro";
import { SignalButton, SignalNotice } from "./field-signals";
import { PassiveGuide } from "./passive-guide";
import { StatusGuide } from "./status-guide";
import { ComboHint } from "./elite-combos";
import { AssistPlan, assistNames } from "./assist-plan";
import { SideQuest } from "./side-quest";
import "./battle-plan.css";

export const planTitle = {
  position: "Posición",
  attack: "Ataque",
  resolve: "Resolución",
};
type Board = { game: GameView; player: PlayerView };
type Controls = Board & { connection: CampaignConnection; disabled: boolean };
type Skill = Extract<BattleOrder, { kind: "attack" }>["ability"];
const distance = (a: Cell, b: Cell) =>
  Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

function MovePlan({
  game,
  player,
  disabled,
  connection,
  inventory,
}: Controls & { inventory: () => void }) {
  const [cell, setCell] = useState<Cell>(player);
  const plan = game.plan!;
  const valid =
    plan.options.some((p) => same(p, cell)) &&
    !plan.moves.some((p) => same(p, cell));
  const staying = same(cell, player);
  const covered = game.field?.cover.some((c) => same(c, cell));
  const incoming = game.field?.threats.filter(
    (t) =>
      t.targetId === player.id && (t.kind === "strike" || t.kind === "strong"),
  ).length;
  const threatened = game.dangerTiles?.some((p) => same(p, cell));
  const nearby = game.enemies.filter(
    (e) => e.hp > 0 && distance(cell, e) <= player.stats.range,
  );
  const rooted = player.effects?.some((e) => e.kind === "root");
  return (
    <>
      <div className="plan-page">
        <p className="plan-lead">
          {rooted
            ? "Raíces · Confirmá tu casilla"
            : plan.boosts?.includes(player.id)
              ? "Impulso aliado · Hasta " +
                (player.charm?.kind === "stride" ? 7 : 6) +
                " pasos"
              : player.charm?.kind === "stride"
                ? "Botas del errante · Hasta 5 pasos"
                : "Elegí en verde · Hasta 4 pasos"}
        </p>
        <BattleMap
          game={game}
          player={player}
          selection={cell}
          move={setCell}
        />
        <div className="plan-legend">
          <span>
            <Shield />
            Tanque
          </span>
          <span>
            <Sword />
            Pícaro
          </span>
          <span>
            <Crosshair />
            Tirador
          </span>
          <span>
            <Sparkles />
            Apoyo
          </span>
        </div>
        <div
          className="plan-feedback"
          data-danger={!valid || threatened}
          role="status"
        >
          {!valid ? (
            "Destino ocupado. Elegí otro."
          ) : (
            <>
              <b>{cellName(cell)}</b> ·{" "}
              {threatened
                ? "¡Ataque de área!"
                : nearby.length +
                  (nearby.length === 1
                    ? " rival cerca"
                    : " rivales cerca")}{" "}
              · Rango {player.stats.range}
              {covered && " · Cobertura −3"}
            </>
          )}
        </div>
        <p className="plan-help">
          {incoming ? "Te apuntan " + incoming + " · Ver Tácticas. " : ""}
          ¡Trampas ocultas al llegar!
          <span> Las áreas de ataque se revelan al cerrar la formación.</span>
        </p>
      </div>
      <footer className="plan-actions">
        <button type="button" onClick={inventory}>
          <FlaskConical size={18} />
          {plan.potionUsed ? "Equipo" : "Poción"}
        </button>
        <button
          type="button"
          className="plan-commit"
          disabled={!valid || disabled}
          onClick={() =>
            connection.command(
              { type: "PLAN_MOVE", x: cell.x, y: cell.y },
              game.revision,
            )
          }
        >
          <Footprints size={18} />
          {staying ? "Quedarme aquí" : "Mover a " + cellName(cell)}
        </button>
      </footer>
    </>
  );
}

function AttackPlan({ game, player, connection, disabled }: Controls) {
  const [supporting, support] = useState(false);
  const canSupport = game.players.some(
    (p) => p.id !== player.id && !!p.hp && !p.crossed,
  );
  const [skill, setSkill] = useState<Skill>("basic");
  const [selected, choose] = useState<string>();
  const [rescue, help] = useState<string>();
  const [wall, selectWall] = useState<Cell>();
  const walls = game.field?.options.find(
    (o) => o.playerId === player.id,
  )?.walls;
  const demolition = walls?.find((w) => same(w, wall));
  const live = game.enemies.filter((e) => e.hp > 0);
  const paladin = player.classId === "paladin" && skill !== "basic";
  const aim = (e: EnemyView) =>
    skill === "ultimate" ? game.targets[e.id]?.ultimate : game.targets[e.id];
  const hittable = (e: EnemyView) => !!aim(e)?.valid;
  const targets = live
    .filter(hittable)
    .sort((a, b) => distance(player, a) - distance(player, b));
  const foe = paladin
    ? undefined
    : (live.find((e) => e.id === selected) ?? targets[0]);
  const preview = foe ? aim(foe) : undefined;
  const splash = skill === "ultimate" && foe && game.targets[foe.id]?.ultimate;
  const adjacent = live.filter(
    (e) => Math.max(Math.abs(player.x - e.x), Math.abs(player.y - e.y)) === 1,
  );
  const fallen = game.players.filter(
    (p) => !p.crossed && !p.hp && distance(p, player) <= 1,
  );
  const ally = fallen.find((a) => a.id === rescue);
  const order: BattleOrder | undefined = demolition
    ? { kind: "break", ...demolition }
    : ally
      ? { kind: "revive", targetId: ally.id }
      : paladin
        ? skill === "special" || adjacent.length
          ? { kind: "paladin", ability: skill }
          : undefined
        : foe && preview?.valid
          ? { kind: "attack", targetId: foe.id, ability: skill }
          : undefined;
  const send = (order: BattleOrder) =>
    connection.command({ type: "PLAN_ATTACK", order }, game.revision);
  if (supporting && canSupport)
    return (
      <AssistPlan
        game={game}
        player={player}
        disabled={disabled}
        send={send}
        back={() => support(false)}
      />
    );
  const area =
    paladin && skill === "ultimate"
      ? adjacent
      : splash && splash.valid
        ? splash.cells
        : undefined;
  return (
    <>
      <div className="plan-page">
        <SkillBar
          player={player}
          selected={skill}
          disabled={disabled}
          select={(s) => {
            setSkill(s);
            selectWall(undefined);
            choose(undefined);
            help(undefined);
          }}
        />
        <BattleMap
          game={game}
          player={player}
          selection={demolition ?? ally ?? foe}
          area={ally || demolition ? undefined : area}
          breakWall={(w) => {
            selectWall(same(w, demolition) ? undefined : w);
            help(undefined);
            setSkill("basic");
          }}
          canAttack={paladin ? undefined : hittable}
          aim={
            paladin
              ? undefined
              : (e) => {
                  choose(e.id);
                  selectWall(undefined);
                  help(undefined);
                }
          }
        />
        <div className="plan-feedback" role="status">
          {demolition ? (
            <>
              <b>Muro {cellName(demolition)}</b> · Usás tu acción para abrir
              paso y quitar cobertura.
            </>
          ) : ally ? (
            "Auxiliar a " + ally.name + " · 30% de vida"
          ) : paladin ? (
            skill === "special" ? (
              "Defensas +75% para vos y +25% para aliados adyacentes"
            ) : adjacent.length ? (
              "Golpe en área · " + adjacent.length + " en alcance"
            ) : (
              "Necesitás un rival junto a vos"
            )
          ) : foe ? (
            <>
              <b>{foe.name}</b>
              <span>
                {" "}
                {foe.hp} PV · {enemyRole(foe)}
                {foe.supportBonus ? " · Apoyo +" + foe.supportBonus : ""}
              </span>
              {preview?.valid ? (
                <strong>
                  {preview.chance}% impacto
                  {hitHint(game.field, player, foe)}
                  {area && " · " + splashCount(foe, game)}
                </strong>
              ) : (
                " · Sin tiro"
              )}
            </>
          ) : walls?.length ? (
            "Tocá un muro agrietado o pasá."
          ) : (
            "Sin blanco válido. Podés pasar."
          )}
        </div>
        {!!fallen.length && (
          <div className="plan-rescue">
            {fallen.map((a) => (
              <button
                type="button"
                aria-pressed={ally?.id === a.id}
                key={a.id}
                onClick={() => {
                  selectWall(undefined);
                  help(a.id === rescue ? undefined : a.id);
                }}
              >
                <HeartPulse size={16} /> Auxiliar a {a.name}
              </button>
            ))}
          </div>
        )}
        {!demolition && !paladin && !!targets.length && (
          <p className="plan-help">
            {walls?.length
              ? "Elegí un rival o un muro agrietado."
              : "Atacá al rival con borde dorado."}
            <span> Si cae antes de tu turno, buscás otro en alcance.</span>
          </p>
        )}
        {!demolition && !ally && (
          <ComboHint game={game} player={player} enemy={foe} />
        )}
      </div>
      <footer
        className={canSupport ? "plan-actions with-assist" : "plan-actions"}
      >
        <button
          type="button"
          disabled={disabled}
          onClick={() => send({ kind: "pass" })}
        >
          <SkipForward size={16} /> Pasar
        </button>
        {canSupport && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => support(true)}
          >
            <Shield size={16} /> Apoyar
          </button>
        )}
        <button
          type="button"
          className="plan-commit"
          disabled={disabled || !order}
          onClick={() => order && send(order)}
        >
          <Swords size={18} />
          {demolition
            ? "Derribar muro"
            : ally
              ? "Confirmar auxilio"
              : paladin && skill === "special"
                ? "Proteger"
                : "Confirmar ataque"}
        </button>
      </footer>
    </>
  );
}

function splashCount(foe: EnemyView, game: GameView) {
  const n = game.targets[foe.id]?.ultimate?.targetIds.length;
  return n === 1 ? "1 blanco" : n + " blancos";
}

function Waiting({ game, player, notice }: Board & { notice: string }) {
  const plan = game.plan!;
  const actor = game.players.find(
    (p) => p.id === (game.wheel?.playerId ?? game.activePlayerId),
  );
  const order = plan.order;
  const destination =
    plan.step === "position"
      ? plan.moves.find((p) => p.playerId === player.id)
      : undefined;
  const detail = destination
    ? "Destino " + cellName(destination)
    : order?.kind === "break"
      ? "Derribar muro " + cellName(order)
      : order?.kind === "revive"
        ? "Auxilio"
        : order?.kind === "assist"
          ? assistNames[order.mode] +
            " a " +
            game.players.find((p) => p.id === order.targetId)?.name
          : order?.kind === "pass"
            ? "Pasás esta ronda"
            : order
              ? order.ability === "basic"
                ? classes[player.classId].attack
                : abilities[player.classId][order.ability]
              : "";
  const resolving = plan.step === "resolve";
  return (
    <div className="plan-page plan-wait">
      <div className="plan-feedback" role="status">
        {!player.hp ? (
          "Caíste · Un compañero puede auxiliarte"
        ) : resolving ? (
          game.wheel && actor ? (
            (game.wheel.kind === "dodge" ? "Esquive de " : "Ataque de ") +
            actor.name
          ) : (
            "Se resuelven las órdenes"
          )
        ) : (
          <>
            <Check size={20} /> {detail || "Listo"}
          </>
        )}
      </div>
      <BattleMap game={game} player={player} selection={destination} />
      <p className="plan-lead">
        {notice ||
          (resolving
            ? "Mirá la mesa y preparate para tu ruleta."
            : "Esperando a la compañía")}
      </p>
      <div className="plan-party">
        {game.players.map((p) => (
          <span
            key={p.id}
            data-ready={
              resolving ? actor?.id === p.id : plan.ready.includes(p.id)
            }
          >
            {!p.hp ? "✝" : plan.ready.includes(p.id) && !resolving ? "✓" : "·"}{" "}
            {p.name}
          </span>
        ))}
      </div>
    </div>
  );
}

export function BattlePlan({
  game,
  player,
  connection,
  hidden,
  receivedAt,
  notice,
  inventory,
}: Board & {
  connection: CampaignConnection;
  hidden: boolean;
  receivedAt: number;
  notice: string;
  inventory: () => void;
}) {
  const plan = game.plan!;
  const ready = plan.ready.includes(player.id);
  const resolving = plan.step === "resolve";
  const disabled =
    !connection.connected ||
    !!connection.pending ||
    connection.animating ||
    !!game.storageError ||
    game.paused;
  const extra =
    player.classId === "archer" ||
    player.classId === "mage" ||
    player.classId === "necromancer"
      ? 25
      : player.classId === "bard"
        ? 15
        : 0;
  const heroes = game.players.filter((p) => p.hp > 0 && !p.crossed);
  const trap = game.events.find(
    (e) =>
      e.kind === "TRAP" &&
      e.targetId === player.id &&
      e.id.startsWith(game.id + ":" + plan.since + ":"),
  );
  const controls = { game, player, connection, disabled };
  return (
    <section
      id="panel-character"
      role="tabpanel"
      aria-labelledby="tab-character"
      hidden={hidden}
      className="controller-screen battle-plan"
      data-plan-step={plan.step}
    >
      <header className="plan-status">
        <img
          src={classes[player.classId].portrait}
          alt={classes[player.classId].name}
        />
        <div>
          <b>{player.name}</b>
          <span>
            <Heart size={13} /> {player.hp}/{player.stats.maxHp}{" "}
            <i>◆ {player.resource}</i>
          </span>
        </div>
        {!resolving && <TurnClock game={game} receivedAt={receivedAt} />}
        {!resolving && player.hp > 0 && !player.crossed && (
          <SignalButton
            key={plan.since}
            game={game}
            player={player}
            send={connection.signal}
            disabled={disabled}
          />
        )}
        <Tactics game={game} player={player} />
      </header>
      <SignalNotice game={game} />
      <div className="plan-phase">
        {game.abyss && (
          <span className="abyss-wave">Oleada {game.abyss.wave}</span>
        )}
        <b>
          {plan.step === "position"
            ? "I · Posición"
            : plan.step === "attack"
              ? "II · Ataque"
              : "Resolución"}
        </b>
        {trap && plan.step === "attack" ? (
          <strong className="plan-trap" role="alert">
            ¡Trampa! −{trap.amount} PV
          </strong>
        ) : (
          <span>
            {resolving
              ? "Ronda " + game.round
              : plan.ready.length + "/" + heroes.length + " listos"}
          </span>
        )}
      </div>
      <SideQuest game={game} />
      {ready || resolving || !player.hp ? (
        <Waiting game={game} player={player} notice={notice} />
      ) : plan.step === "position" ? (
        <MovePlan {...controls} inventory={inventory} />
      ) : (
        <AttackPlan {...controls} />
      )}
      <div className="plan-tools">
        <StatusGuide
          stage={game.stage}
          balance={game.dungeon?.balance}
          player={player}
          enemies={game.enemies}
        />
        <PassiveGuide
          player={player}
          players={game.players}
          enemies={game.enemies}
        />
        {extra ? (
          <span>+{extra}% daño recibido</span>
        ) : (
          <span>
            J{player.slot + 1} · Ronda {game.round}
          </span>
        )}
      </div>
    </section>
  );
}
