import { animationDuration } from "./animation-duration.js";
import { randomBytes, randomInt, randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import type { PoolClient } from "pg";
import {
  addPlayer,
  classBlocked,
  partyLimit,
  type ClassId,
  createGame,
  enableAbyss,
  enablePerception,
  enableSanctuary,
  enableDungeon,
  planView,
  battlefield,
  dungeonTurnComplete,
  dangerTiles,
  enemyRole,
  supportBonus,
  treasureSlot,
  selenePhase,
  isStealth,
  enemyVisions,
  resolve,
  effectiveStats,
  canOwnItem,
  nextGearReward,
  passiveState,
  progressView,
  attackPreview,
  ultimatePreview,
  RuleError,
  type Game,
} from "@umbral/core";
import { prototype } from "@umbral/content/prototype";
import { animationGraceMs } from "@umbral/content";
import {
  createCampaignSchema,
  abyssRankingSchema,
  commandSchema,
  joinSchema,
  availabilitySchema,
  classSchema,
  turnDurationMs,
  planDurationMs,
  reserveClassSchema,
  type Command,
  type Session,
  type GameView,
  type Receipt,
  type ClassAvailability,
} from "@umbral/protocol";
import {
  hash,
  pool,
  transaction,
  readGame,
  writeGame,
  validateSave,
} from "../persistence/database.js";
export const updates = new EventEmitter();
updates.setMaxListeners(1000);

function settleTurnClock(game: Game, now: number): Game {
  if (game.pausedAt !== undefined) return game;
  // Los finales anteriores podían guardar una animación sin acuse.
  // Se respeta animationUntil, pero la mesa final ya no emite ese acuse.
  if (game.status !== "ACTIVE")
    return game.animationPending ? { ...game, animationPending: false } : game;
  if (game.wheel) {
    const animationPending =
      !!game.animationPending && (game.animationUntil ?? 0) > now;
    return game.turnDeadlineAt === game.wheel.endsAt &&
      !!game.animationPending === animationPending
      ? game
      : { ...game, animationPending, turnDeadlineAt: game.wheel.endsAt };
  }
  if (game.dungeon?.treasure) {
    return game.animationPending && (game.animationUntil ?? 0) <= now
      ? { ...game, animationPending: false }
      : game;
  }
  let next = game;
  if (
    game.dungeon &&
    (game.plan ? game.plan.step === "resolve" : game.actionUsed) &&
    !game.pendingAttack &&
    (game.animationUntil ?? 0) <= now
  ) {
    return {
      ...game,
      animationPending: false,
      turnDeadlineAt: now,
      turnRemainingMs: 0,
    };
  }
  if (next.turnRemainingMs === undefined || next.turnDeadlineAt === undefined) {
    const limit = next.plan ? planDurationMs : turnDurationMs;
    next = {
      ...next,
      turnRemainingMs: limit,
      turnDeadlineAt:
        next.animationPending || (next.animationUntil ?? 0) > now
          ? null
          : now + limit,
    };
  }
  if (next.turnDeadlineAt === null && (next.animationUntil ?? 0) <= now) {
    next = {
      ...next,
      animationPending: false,
      turnDeadlineAt:
        now +
        (next.turnRemainingMs ?? (next.plan ? planDurationMs : turnDurationMs)),
    };
  }
  return next;
}

function clockAfterAction(
  previous: Game,
  next: Game,
  now: number,
  duration: number,
) {
  if (next.status !== "ACTIVE" || next.dungeon?.treasure) {
    next.turnRemainingMs = 0;
    next.turnDeadlineAt = null;
    return;
  }
  if (next.wheel) {
    const wait = duration ? duration + animationGraceMs : 0;
    next.wheel.startsAt += wait;
    next.wheel.endsAt += wait;
    next.turnRemainingMs = next.wheel.endsAt - next.wheel.startsAt;
    next.turnDeadlineAt = next.wheel.endsAt;
    return;
  }
  if (next.plan) {
    // Las intenciones de los demás no renuevan el plazo. La resolución
    // avanza por el mismo temporizador persistente que vence las ruletas.
    const sameStep =
      previous.plan?.step === next.plan.step &&
      previous.plan.since === next.plan.since;
    const remaining =
      next.plan.step === "resolve"
        ? 0
        : sameStep
          ? Math.max(0, (previous.turnDeadlineAt ?? now) - now)
          : planDurationMs;
    next.turnRemainingMs = remaining;
    next.turnDeadlineAt = duration ? null : now + remaining;
    return;
  }
  if (dungeonTurnComplete(next, prototype)) {
    next.turnRemainingMs = 0;
    next.turnDeadlineAt = duration ? null : now;
    return;
  }
  const newTurn =
    next.activePlayerId !== previous.activePlayerId ||
    next.round !== previous.round;
  const remaining = newTurn
    ? turnDurationMs
    : Math.max(0, (previous.turnDeadlineAt ?? now) - now);
  next.turnRemainingMs = remaining;
  next.turnDeadlineAt = duration
    ? null
    : newTurn
      ? now + remaining
      : (previous.turnDeadlineAt ?? now + remaining);
}

async function expireTurnLocked(
  client: PoolClient,
  previous: Game,
  current: Game,
  now: number,
) {
  const automatic = current.plan && !current.wheel;
  const actorId = automatic ? null : current.activePlayerId;
  if (!actorId && !automatic) return current;
  const action = current.wheel
    ? ({ type: "STOP_WHEEL" } as const)
    : automatic
      ? ({ type: "ADVANCE_PLAN" } as const)
      : current.pendingAttack
        ? ({ type: "ROLL_ATTACK_D6" } as const)
        : ({ type: "END_TURN" } as const);
  const next = resolve(
    current,
    actorId,
    action,
    prototype,
    (sides) => randomInt(1, sides + 1),
    now,
  );
  const duration = animationDuration(
    current,
    next,
    action,
    current.activePlayerId,
  );
  next.animationUntil = duration ? now + duration + animationGraceMs : 0;
  next.animationPending = duration > 0 && next.status === "ACTIVE";
  clockAfterAction(current, next, now, duration);
  const suffix = current.wheel
    ? "wheel"
    : automatic
      ? "plan"
      : current.pendingAttack
        ? "damage"
        : "turn";
  const roomKey = current.dungeon
    ? `:${current.stage}:${current.dungeon.room}`
    : "";
  // Una revancha o el duelo final pueden repetir sala, ronda y actor.
  const digest = hash(
    `${current.id}${roomKey}:${current.round}:${actorId}:timeout:${suffix}:${current.revision}`,
  );
  const variant = "89ab"[parseInt(digest[16], 16) % 4];
  const commandId = `${digest.slice(0, 8)}-${digest.slice(8, 12)}-8${digest.slice(13, 16)}-${variant}${digest.slice(17, 20)}-${digest.slice(20, 32)}`;
  const priorIds = new Set(previous.events.map((event) => event.id));
  const receipt: Receipt = {
    commandId,
    revision: next.revision,
    events: next.events.filter((event) => !priorIds.has(event.id)),
  };
  await writeGame(client, previous, next);
  await client.query(
    "INSERT INTO command_receipts(campaign_id,actor_id,command_id,payload_hash,result) VALUES($1,$2,$3,$4,$5)",
    [current.id, "SYSTEM", commandId, digest, JSON.stringify(receipt)],
  );
  return next;
}

export async function tickTurn(campaignId: string) {
  const result = await transaction(async (client) => {
    const row = (
      await client.query(
        "SELECT snapshot FROM campaigns WHERE id=$1 FOR UPDATE",
        [campaignId],
      )
    ).rows[0];
    if (!row) throw new RuleError("NOT_FOUND", "No encontramos esa mesa.");
    const previous = validateSave(row.snapshot);
    const now = Date.now();
    const current = settleTurnClock(previous, now);
    if (
      current.status === "ACTIVE" &&
      current.turnDeadlineAt !== null &&
      current.turnDeadlineAt !== undefined &&
      current.turnDeadlineAt <= now
    ) {
      await expireTurnLocked(client, previous, current, now);
      return true;
    }
    if (current !== previous) {
      await writeGame(client, previous, current);
      return true;
    }
    return false;
  });
  if (result) updates.emit(campaignId);
  return result;
}
export type Auth = {
  campaignId: string;
  role: Session["role"];
  playerId: string | null;
  tokenHash: string;
};
const token = () => randomBytes(32).toString("base64url");
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const code = () =>
  Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join(
    "",
  );
export async function authenticate(credential: string): Promise<Auth> {
  if (typeof credential !== "string" || credential.length > 120)
    throw new RuleError("UNAUTHORIZED", "Sesión no válida.");
  const result = await pool.query(
    "SELECT campaign_id,role,player_id FROM sessions WHERE token_hash=$1",
    [hash(credential)],
  );
  if (!result.rows[0])
    throw new RuleError(
      "UNAUTHORIZED",
      "La sesión venció o fue reemplazada. Recuperá tu personaje.",
    );
  const row = result.rows[0];
  return {
    campaignId: row.campaign_id,
    role: row.role,
    playerId: row.player_id,
    tokenHash: hash(credential),
  };
}
// La clasificación y el récord leen el mismo corte de la base. El token
// debe seguir vigente y pertenecer a una mesa del Abismo al leer los datos.
export async function abyssRanking(credential: string) {
  const auth = await authenticate(credential);
  const result = await pool.query(
    `SELECT
       COALESCE((SELECT max(cleared) FROM abyss_results WHERE campaign_id=s.campaign_id),0) AS best,
       ARRAY(
         SELECT json_build_object('wave',cleared,'challenge',challenge,
             'classes',classes,'mine',campaign_id=s.campaign_id)
         FROM abyss_results
         ORDER BY cleared DESC, finished_at, campaign_id, revision
         LIMIT 10
       ) AS entries
     FROM sessions s JOIN campaigns c ON c.id=s.campaign_id
     WHERE s.token_hash=$1 AND c.id=$2 AND c.snapshot ? 'abyss'`,
    [auth.tokenHash, auth.campaignId],
  );
  if (!result.rowCount)
    throw new RuleError(
      "FORBIDDEN",
      "La clasificación es para las mesas del Abismo.",
    );
  return abyssRankingSchema.parse(result.rows[0]);
}

export async function createCampaign(input: unknown = {}) {
  const { mode, stage, dungeon, challenge, tactical, abyss } =
    createCampaignSchema.parse(input);
  const id = randomUUID(),
    credential = token(),
    recoveryCode = token(),
    joinCode = code(),
    game = createGame(id, joinCode, prototype);
  if (dungeon) enableDungeon(game, prototype, stage ?? 1, challenge);
  else if (stage === 2) enableSanctuary(game, prototype);
  else {
    game.stage = 1;
    enablePerception(game);
  }
  game.mode = mode;
  if (tactical) game.tactical = true;
  if (abyss) enableAbyss(game);
  await transaction(async (client) => {
    await client.query(
      "INSERT INTO campaigns(id,code,recovery_hash,revision,snapshot) VALUES($1,$2,$3,0,$4)",
      [id, joinCode, hash(recoveryCode), JSON.stringify(game)],
    );
    await client.query(
      "INSERT INTO sessions(token_hash,campaign_id,role) VALUES($1,$2,$3)",
      [hash(credential), id, "COORDINATOR"],
    );
  });
  return {
    session: {
      campaignId: id,
      token: credential,
      role: "COORDINATOR",
      playerId: null,
      code: joinCode,
    } satisfies Session,
    recoveryCode,
  };
}
export async function classAvailability(
  input: unknown,
): Promise<ClassAvailability> {
  const data = availabilitySchema.parse(input);
  const result = await pool.query(
    `SELECT snapshot, ARRAY(
        SELECT class_id FROM class_reservations
        WHERE campaign_id=campaigns.id AND expires_at>now() AND token_hash<>$2
      ) AS reserved
     FROM campaigns WHERE code=$1`,
    [data.code, hash(data.reservationToken ?? "")],
  );
  if (!result.rows[0])
    throw new RuleError("NOT_FOUND", "Ese código no corresponde a una mesa.");
  const game = validateSave(result.rows[0].snapshot);
  const playerCount = game.players.length;
  const reserved: ClassId[] = result.rows[0].reserved;
  const occupied = classSchema.options.filter(
    (id) => playerCount >= partyLimit || classBlocked(game.players, id),
  );
  return {
    status: game.status,
    playerCount,
    occupied,
    reserved:
      playerCount + reserved.length >= partyLimit
        ? classSchema.options.filter((id) => !occupied.includes(id))
        : reserved,
  };
}

// Call only under the campaign row lock. A reservation holds one seat,
// even if its owner switches classes or reconnects before joining.
async function checkSeat(
  client: PoolClient,
  game: Game,
  classId: ClassId,
  tokenHash: string,
) {
  if (game.players.length >= partyLimit)
    throw new RuleError("LOBBY_FULL", "La mesa ya tiene seis viajeros.");
  if (classBlocked(game.players, classId))
    throw new RuleError("CLASS_TAKEN", "No quedan plazas para esa clase.");
  await client.query(
    "DELETE FROM class_reservations WHERE campaign_id=$1 AND expires_at<=now()",
    [game.id],
  );
  const { rows } = await client.query(
    "SELECT class_id FROM class_reservations WHERE campaign_id=$1 AND token_hash<>$2",
    [game.id, tokenHash],
  );
  if (rows.some((row) => row.class_id === classId))
    throw new RuleError(
      "CLASS_TAKEN",
      "Ese personaje está reservado por otra persona.",
    );
  if (game.players.length + rows.length >= partyLimit)
    throw new RuleError("LOBBY_FULL", "Las plazas restantes están reservadas.");
}
export async function reserveClass(input: unknown) {
  const data = reserveClassSchema.parse(input);
  return transaction(async (client) => {
    const row = (
      await client.query(
        "SELECT snapshot FROM campaigns WHERE code=$1 FOR UPDATE",
        [data.code],
      )
    ).rows[0];
    if (!row)
      throw new RuleError("NOT_FOUND", "Ese código no corresponde a una mesa.");
    const game = validateSave(row.snapshot);
    if (game.status !== "LOBBY")
      throw new RuleError("ALREADY_STARTED", "La aventura ya comenzó.");
    const tokenHash = hash(data.reservationToken);
    await checkSeat(client, game, data.classId, tokenHash);
    await client.query(
      "DELETE FROM class_reservations WHERE campaign_id=$1 AND token_hash=$2",
      [game.id, tokenHash],
    );
    await client.query(
      "INSERT INTO class_reservations(campaign_id,class_id,token_hash,expires_at) VALUES($1,$2,$3,now()+interval '30 seconds')",
      [game.id, data.classId, tokenHash],
    );
    return { reserved: data.classId };
  });
}
export async function releaseClass(input: unknown) {
  const data = availabilitySchema.parse(input);
  if (!data.reservationToken) return { released: false };
  await pool.query(
    "DELETE FROM class_reservations WHERE campaign_id=(SELECT id FROM campaigns WHERE code=$1) AND token_hash=$2",
    [data.code, hash(data.reservationToken)],
  );
  return { released: true };
}
export async function joinCampaign(input: unknown) {
  const data = joinSchema.parse(input),
    id = randomUUID(),
    credential = token();
  const session = await transaction(async (client) => {
    const result = await client.query(
      "SELECT snapshot FROM campaigns WHERE code=$1 FOR UPDATE",
      [data.code],
    );
    if (!result.rows[0])
      throw new RuleError("NOT_FOUND", "Ese código no corresponde a una mesa.");
    const previous = validateSave(result.rows[0].snapshot),
      next = addPlayer(previous, id, data.name, data.classId, prototype);
    await checkSeat(
      client,
      previous,
      data.classId,
      hash(data.reservationToken ?? ""),
    );
    await client.query(
      "INSERT INTO campaign_players(id,campaign_id,slot) VALUES($1,$2,$3)",
      [id, previous.id, next.players.length - 1],
    );
    await client.query(
      "INSERT INTO sessions(token_hash,campaign_id,role,player_id) VALUES($1,$2,$3,$4)",
      [hash(credential), previous.id, "PLAYER", id],
    );
    await writeGame(client, previous, next);
    await client.query(
      "DELETE FROM class_reservations WHERE campaign_id=$1 AND (class_id=$2 OR token_hash=$3)",
      [previous.id, data.classId, hash(data.reservationToken ?? "")],
    );
    return {
      campaignId: previous.id,
      token: credential,
      role: "PLAYER",
      playerId: id,
      code: data.code,
    } satisfies Session;
  });
  updates.emit(session.campaignId);
  return { session };
}
export async function recoverCampaign(recoveryCode: string) {
  if (typeof recoveryCode !== "string" || recoveryCode.length > 120)
    throw new RuleError("UNAUTHORIZED", "Código privado no válido.");
  const result = await pool.query(
    "SELECT snapshot FROM campaigns WHERE recovery_hash=$1",
    [hash(recoveryCode.trim())],
  );
  if (!result.rows[0])
    throw new RuleError("NOT_FOUND", "Código privado incorrecto.");
  const game = validateSave(result.rows[0].snapshot),
    credential = token();
  await pool.query(
    "INSERT INTO sessions(token_hash,campaign_id,role) VALUES($1,$2,$3)",
    [hash(credential), game.id, "COORDINATOR"],
  );
  return {
    session: {
      campaignId: game.id,
      token: credential,
      role: "COORDINATOR",
      playerId: null,
      code: game.code,
    } satisfies Session,
  };
}
export async function reclaimPlayer(credential: string, playerId: string) {
  const auth = await authenticate(credential);
  if (auth.role !== "COORDINATOR")
    throw new RuleError(
      "FORBIDDEN",
      "Solo el coordinador reasigna personajes.",
    );
  const claimCode = randomBytes(8).toString("hex").toUpperCase();
  await transaction(async (client) => {
    const row = (
      await client.query(
        "SELECT snapshot FROM campaigns WHERE id=$1 FOR UPDATE",
        [auth.campaignId],
      )
    ).rows[0];
    const game = validateSave(row.snapshot);
    if (!game.players.some((p) => p.id === playerId))
      throw new RuleError("NOT_FOUND", "Personaje inexistente.");
    await client.query(
      "DELETE FROM player_claims WHERE campaign_id=$1 AND player_id=$2",
      [game.id, playerId],
    );
    await client.query(
      "INSERT INTO player_claims(code_hash,campaign_id,player_id,expires_at) VALUES($1,$2,$3,now()+interval '10 minutes')",
      [hash(claimCode), game.id, playerId],
    );
  });
  return { claimCode };
}
export async function claimPlayer(claimCode: string) {
  const credential = token();
  const session = await transaction(async (client) => {
    const claimHash = hash(claimCode.trim().toUpperCase());
    const candidate = (
      await client.query(
        "SELECT campaign_id FROM player_claims WHERE code_hash=$1",
        [claimHash],
      )
    ).rows[0];
    if (!candidate)
      throw new RuleError(
        "UNAUTHORIZED",
        "El código de control venció o ya fue utilizado.",
      );
    await client.query("SELECT id FROM campaigns WHERE id=$1 FOR UPDATE", [
      candidate.campaign_id,
    ]);
    const claim = (
      await client.query(
        "SELECT * FROM player_claims WHERE code_hash=$1 AND expires_at>now() FOR UPDATE",
        [claimHash],
      )
    ).rows[0];
    if (!claim)
      throw new RuleError(
        "UNAUTHORIZED",
        "El código de control venció o ya fue utilizado.",
      );
    const row = (
      await client.query(
        "SELECT snapshot FROM campaigns WHERE id=$1 FOR UPDATE",
        [claim.campaign_id],
      )
    ).rows[0];
    const game = validateSave(row.snapshot);
    await client.query(
      "DELETE FROM sessions WHERE campaign_id=$1 AND player_id=$2",
      [game.id, claim.player_id],
    );
    await client.query(
      "INSERT INTO sessions(token_hash,campaign_id,role,player_id) VALUES($1,$2,$3,$4)",
      [hash(credential), game.id, "PLAYER", claim.player_id],
    );
    await client.query("DELETE FROM player_claims WHERE code_hash=$1", [
      claim.code_hash,
    ]);
    return {
      campaignId: game.id,
      token: credential,
      role: "PLAYER",
      playerId: claim.player_id,
      code: game.code,
    } satisfies Session;
  });
  updates.emit(session.campaignId);
  return { session };
}
// Abrir, confirmar, grabar una runa y desafiar al mimético son acciones personales.
// Bajo el bloqueo de la campaña, exigir un evento persistido por cada revisión
// omitida. Nunca atravesar una transición, un cambio de equipo ni un hueco.
function concurrentTreasure(game: Game, auth: Auth, command: Command) {
  const room = game.dungeon;
  const type = command.action.type;
  const stop = game.roadStop;
  const personalDeal =
    type === "ROAD_DEAL" && (stop?.kind === "smith" || stop?.kind === "mimic");
  const council = stop?.council;
  const voting = type === "ROAD_VOTE" && !!council && !council.result;
  const charm = type === "TAKE_CHARM" && !!stop?.discovery && !!council?.result;
  const gap = game.revision - command.expectedRevision;
  const abyss = game.abyss;
  const camp =
    !!abyss &&
    (type === "ABYSS_VOTE" || type === "ABYSS_BUY" || type === "READY_ROOM");
  if (
    !room?.treasure ||
    game.status !== "ACTIVE" ||
    auth.role !== "PLAYER" ||
    !auth.playerId ||
    (type !== "OPEN_TREASURE" &&
      type !== "READY_ROOM" &&
      !camp &&
      !charm &&
      !personalDeal &&
      !voting) ||
    gap < 1 ||
    gap > (game.players.length - 1) * (camp ? 4 : 1)
  )
    return false;
  const opening = type === "OPEN_TREASURE";
  const kind = charm
    ? "CHARM_TAKEN"
    : voting
      ? "ROAD_VOTE"
      : opening
        ? "CHEST_OPEN"
        : personalDeal
          ? "ROAD_DEAL"
          : "READY";
  const actors = charm
    ? game.players
        .filter((p) => p.charm?.room === (game.stage! - 1) * 3 + room.room)
        .map((p) => p.id)
    : voting
      ? council.votes.map((v) => v.playerId)
      : opening
        ? room.claimed
        : personalDeal
          ? stop.deals.map((deal) => deal.playerId)
          : room.ready;
  const recent = game.events.slice(-gap);
  if (
    recent.length !== gap ||
    (!camp && new Set(recent.map((e) => e.actorId)).size !== gap)
  )
    return false;
  return recent.every((event, i) => {
    const revision = command.expectedRevision + i + 1;
    const prefix = `${game.id}:${revision}:`;
    const id = event.actorId;
    if (
      !id ||
      id === auth.playerId ||
      !event.id.startsWith(prefix) ||
      game.events.at(i - gap - 1)?.id.startsWith(prefix)
    )
      return false;
    // Cada 30 oleadas coinciden los puestos y el escrutinio. Hasta dos
    // compras, un voto y un listo por compañero, siempre en esta pausa.
    if (camp) {
      return (
        (event.kind === "ABYSS_VOTE" &&
          abyss.votes.some((v) => v.playerId === id)) ||
        (event.kind === "ABYSS_BUY" &&
          abyss.purchases.some((v) => v.playerId === id)) ||
        (event.kind === "READY" && room.ready.includes(id))
      );
    }
    return (
      event.kind === kind &&
      actors.includes(id) &&
      (!opening ||
        event.targetId ===
          `${event.actorId}:treasure:${game.stage}:${room.room}`)
    );
  });
}

// El bloqueo de fila serializa reservas. El motor vuelve a validar al actor,
// la casilla o el objetivo contra la última revisión de la misma etapa.
function concurrentPlan(game: Game, auth: Auth, command: Command) {
  const plan = game.plan;
  return (
    !!plan &&
    auth.role === "PLAYER" &&
    !!auth.playerId &&
    game.status === "ACTIVE" &&
    game.pausedAt === undefined &&
    command.expectedRevision >= plan.since &&
    command.expectedRevision < game.revision &&
    ((plan.step === "position" && command.action.type === "PLAN_MOVE") ||
      (plan.step === "attack" && command.action.type === "PLAN_ATTACK"))
  );
}

export async function execute(
  credential: string,
  input: unknown,
  presence: string[] | (() => string[]),
): Promise<Receipt> {
  // El instante del toque se registra antes del trabajo de autenticación y SQL.
  const receivedAt = Date.now();
  const auth = await authenticate(credential),
    command = commandSchema.parse(input),
    actor = auth.playerId ?? auth.role,
    payloadHash = hash(JSON.stringify(command));
  const outcome = await transaction(async (client) => {
    const row = (
      await client.query(
        "SELECT snapshot FROM campaigns WHERE id=$1 FOR UPDATE",
        [auth.campaignId],
      )
    ).rows[0];
    if (
      !(
        await client.query("SELECT 1 FROM sessions WHERE token_hash=$1", [
          auth.tokenHash,
        ])
      ).rowCount
    )
      throw new RuleError("UNAUTHORIZED", "El control fue reemplazado.");
    const previous = validateSave(row.snapshot);
    const saved = (
      await client.query(
        "SELECT payload_hash,result FROM command_receipts WHERE campaign_id=$1 AND actor_id=$2 AND command_id=$3",
        [auth.campaignId, actor, command.commandId],
      )
    ).rows[0];
    if (saved) {
      if (saved.payload_hash !== payloadHash)
        throw new RuleError(
          "COMMAND_REUSED",
          "El identificador ya se usó para otro comando.",
        );
      return { kind: "receipt" as const, receipt: saved.result as Receipt };
    }
    const now =
      command.action.type === "STOP_WHEEL" || command.action.type === "PAUSE"
        ? receivedAt
        : Date.now();
    const current = settleTurnClock(previous, now);
    if (
      current.status === "ACTIVE" &&
      current.turnDeadlineAt !== null &&
      current.turnDeadlineAt !== undefined &&
      current.turnDeadlineAt <= now
    ) {
      await expireTurnLocked(client, previous, current, now);
      return { kind: "expired" as const };
    }
    if (
      command.expectedRevision !== current.revision &&
      !concurrentPlan(current, auth, command) &&
      !concurrentTreasure(current, auth, command)
    )
      throw new RuleError(
        "STALE_REVISION",
        "La mesa se actualizó. Volvé a intentar con el estado actual.",
      );
    // Leer la presencia de la sala después de adquirir el bloqueo y
    // recuperar posibles recibos. Un control puede regresar durante la espera.
    const onlineIds = typeof presence === "function" ? presence() : presence;
    const pauseCommand =
      command.action.type === "PAUSE" || command.action.type === "RESUME";
    if (command.action.type === "READY_ABSENT") {
      if (auth.role !== "COORDINATOR")
        throw new RuleError(
          "FORBIDDEN",
          "Solo la mesa gestiona las ausencias.",
        );
      if (onlineIds.includes(command.action.playerId))
        throw new RuleError("PLAYER_ONLINE", "El viajero ya volvió a la mesa.");
      if (!current.players.some((p) => onlineIds.includes(p.id)))
        throw new RuleError(
          "PLAYER_OFFLINE",
          "Esperá a que vuelva al menos un control.",
        );
    } else if (pauseCommand) {
      if (auth.role !== "COORDINATOR")
        throw new RuleError(
          "FORBIDDEN",
          "Solo quien coordina puede pausar o reanudar la partida.",
        );
    } else if (command.action.type === "REMATCH") {
      if (auth.role !== "COORDINATOR")
        throw new RuleError("FORBIDDEN", "Solo la mesa puede pedir revancha.");
    } else if (
      command.action.type === "START" ||
      command.action.type === "HOST_DUEL"
    ) {
      if (auth.role !== "COORDINATOR")
        throw new RuleError(
          "FORBIDDEN",
          "Solo el coordinador inicia la aventura.",
        );
      if (current.players.some((p) => !onlineIds.includes(p.id)))
        throw new RuleError(
          "PLAYER_OFFLINE",
          "Todos los controles deben estar conectados para empezar.",
        );
    } else {
      if (auth.role !== "PLAYER")
        throw new RuleError(
          "FORBIDDEN",
          "Esta pantalla no controla un personaje.",
        );
    }
    if (current.animationPending || (current.animationUntil ?? 0) > now)
      throw new RuleError(
        "ANIMATION_PLAYING",
        "Esperá a que termine la animación.",
      );
    const next = resolve(
      current,
      auth.playerId,
      command.action,
      prototype,
      (sides) => randomInt(1, sides + 1),
      now,
    );
    const duration = animationDuration(
      current,
      next,
      command.action,
      auth.playerId,
    );
    next.animationUntil = duration ? now + duration + animationGraceMs : 0;
    next.animationPending = duration > 0 && next.status === "ACTIVE";
    const intro =
      current.dungeon?.treasure &&
      !next.dungeon?.treasure &&
      next.dungeon?.room === 3 &&
      next.status === "ACTIVE";
    if (intro) {
      next.bossIntroUntil = now + 5500;
      next.animationUntil = next.bossIntroUntil;
    }
    const trick =
      command.action.type === "START" && next.dungeon?.challenge === "tontin";
    if (trick) {
      next.trickUntil = now + 6500;
      next.animationUntil = next.trickUntil;
      next.animationPending = false;
    }
    if (!pauseCommand)
      clockAfterAction(
        current,
        next,
        now,
        trick ? 6500 : intro ? 5500 : duration,
      );
    const ids = new Set(previous.events.map((e) => e.id)),
      result: Receipt = {
        commandId: command.commandId,
        revision: next.revision,
        events: next.events.filter((e) => !ids.has(e.id)),
      };
    await writeGame(client, previous, next);
    await client.query(
      "INSERT INTO command_receipts(campaign_id,actor_id,command_id,payload_hash,result) VALUES($1,$2,$3,$4,$5)",
      [
        auth.campaignId,
        actor,
        command.commandId,
        payloadHash,
        JSON.stringify(result),
      ],
    );
    return { kind: "receipt" as const, receipt: result };
  });
  updates.emit(auth.campaignId);
  if (outcome.kind === "expired")
    throw new RuleError("TURN_EXPIRED", "Se agotó el tiempo de este turno.");
  return outcome.receipt;
}
export function publicField(game: Game) {
  return battlefield(game, prototype);
}
export function projectView(
  game: Game,
  auth: Auth,
  onlineIds: string[],
  selectedTarget: string | null,
  storageError = false,
  field = publicField(game),
): GameView {
  const player = game.players.find((p) => p.id === auth.playerId);
  const reward = player && !game.dungeon && nextGearReward(player, prototype);
  const dungeon = game.dungeon && { ...game.dungeon };
  if (dungeon) delete dungeon.encounterSeed;
  const stop = game.roadStop && { ...game.roadStop };
  if (stop && !stop.council?.result) delete stop.discovery;
  const slot =
    !game.abyss &&
    game.dungeon?.treasure &&
    player &&
    !game.dungeon.claimed.includes(player.id)
      ? treasureSlot(game)
      : undefined;
  const visions = enemyVisions(game);
  const visibleLoot = (definitionId: string) =>
    !!player && canOwnItem(prototype, definitionId, player.classId);
  return {
    mode: game.mode,
    ...(game.tactical && { tactical: true as const }),
    ...(game.abyss && { abyss: game.abyss }),
    ...(game.plan && { plan: planView(game, auth.playerId), field }),
    ...(auth.role !== "PLAYER" &&
      !game.animationPending &&
      game.roundSummary && {
        roundSummary: game.roundSummary,
      }),
    ...(dungeon && {
      dungeon,
      dangerTiles:
        dungeon.treasure || game.plan?.step === "position"
          ? []
          : dangerTiles(game),
    }),
    ...(stop && { roadStop: stop }),
    ...(game.bossIntroUntil && { bossIntroUntil: game.bossIntroUntil }),
    ...(game.trickUntil && { trickUntil: game.trickUntil }),
    ...(slot && { treasureSlot: slot }),
    ...(game.stage && { stage: game.stage }),
    animationPending: game.status === "ACTIVE" && !!game.animationPending,
    animationUntil: game.animationUntil ?? 0,
    serverNow: Date.now(),
    turnRemainingMs: game.turnRemainingMs ?? 0,
    turnDeadlineAt: game.turnDeadlineAt ?? null,
    id: game.id,
    code: game.code,
    revision: game.revision,
    status: game.status,
    round: game.round,
    phase: game.phase,
    encounterMode: game.encounterMode ?? "COMBAT",
    ...(game.perceptionVersion && { stealth: isStealth(game) }),
    movementMode: game.movementMode ?? "COMBAT",
    activePlayerId: game.activePlayerId,
    movementRoll: game.movementRoll,
    movementLeft: game.movementLeft,
    actionUsed: game.actionUsed,
    pendingAttack: game.pendingAttack ?? null,
    ...(game.wheel && { wheel: game.wheel }),
    ...(game.fissure && { fissure: game.fissure }),
    players: game.players.map(
      ({ battleStats, guardRound, claimedGearLevel, ...player }) => ({
        ...player,
        ...(reward && player.id === auth.playerId && { gearReward: reward }),
        progress: progressView(player, prototype),
        passive: passiveState(
          game,
          { ...player, guardRound },
          prototype.resource.max,
        ),
        ...(game.status === "WON" || game.status === "LOST"
          ? { battleStats }
          : {}),
        stats: effectiveStats(game, player),
      }),
    ),
    enemies: game.enemies.map((enemy, index) => {
      const { id, archetypeId, name, x, y, hp, maxHp, effects } = enemy;
      const vision = visions?.[index];
      const boost = supportBonus(game, enemy);
      return {
        ...(game.dungeon?.formation && { role: enemyRole(enemy) }),
        ...(boost && { supportBonus: boost }),
        ...(vision && { vision }),
        ...(archetypeId === "selene" && { lunarPhase: selenePhase(enemy) }),
        id,
        archetypeId: archetypeId ?? id,
        ...(enemy.elite && { elite: enemy.elite }),
        ...(enemy.revived && { revived: enemy.revived }),
        ...(enemy.bound && { bound: enemy.bound }),
        ...(effects && { effects }),
        name,
        x,
        y,
        hp,
        maxHp,
      };
    }),
    chests: game.chests.map(({ id, x, y, opened, lootId }) => ({
      id,
      x,
      y,
      opened,
      ...(game.stage === 2 &&
        !player &&
        opened &&
        lootId &&
        game.items[lootId]?.ownerId === "" && { pendingLoot: true }),
      ...(opened &&
        lootId &&
        game.items[lootId]?.ownerId === "" &&
        visibleLoot(game.items[lootId].definitionId) && { lootId }),
    })),
    interactables: game.interactables
      .filter(
        (entry) =>
          !player ||
          entry.kind === "pillar" ||
          entry.kind === "reviver" ||
          (game.stage === 2 && entry.kind === "obelisk") ||
          visibleLoot(entry.itemDefinition),
      )
      .map(({ id, kind, name, x, y, used }) => ({
        id,
        kind,
        name,
        x,
        y,
        used,
      })),
    zones: game.zones.map((zone) =>
      game.stage === 2 && player && zone.kind === "fountain"
        ? { ...zone, used: game.fountainUsed.includes(player.id) }
        : zone,
    ),
    map: game.map,
    items: Object.fromEntries(
      Object.entries(game.items)
        .filter(([, item]) => item.ownerId || visibleLoot(item.definitionId))
        .map(([id, item]) => [
          id,
          {
            ...item,
            allowedClasses: prototype.items[item.definitionId].allowedClasses,
          },
        ]),
    ),
    events: game.events,
    onlinePlayerIds: onlineIds,
    paused: game.pausedAt !== undefined,
    targets: player
      ? Object.fromEntries(
          game.enemies.map((e) => [
            e.id,
            {
              ...attackPreview(game, player, e),
              ...(player.classId !== "paladin" && {
                ultimate: ultimatePreview(game, player, e),
              }),
            },
          ]),
        )
      : {},
    selectedTarget: game.plan ? null : selectedTarget,
    storageError,
  };
}
export { readGame };

export async function finishAnimation(credential: string, revision: number) {
  const auth = await authenticate(credential);
  if (auth.role === "PLAYER")
    throw new RuleError(
      "FORBIDDEN",
      "Solo la pantalla compartida confirma animaciones.",
    );
  const changed = await transaction(async (client) => {
    const row = (
      await client.query(
        "SELECT snapshot FROM campaigns WHERE id=$1 FOR UPDATE",
        [auth.campaignId],
      )
    ).rows[0];
    if (
      !(
        await client.query("SELECT 1 FROM sessions WHERE token_hash=$1", [
          auth.tokenHash,
        ])
      ).rowCount
    )
      throw new RuleError("UNAUTHORIZED", "Sesión reemplazada.");
    const game = validateSave(row.snapshot);
    if (game.revision !== revision || !game.animationPending) return false;
    await writeGame(
      client,
      game,
      settleTurnClock({ ...game, animationPending: false }, Date.now()),
    );
    return true;
  });
  if (changed) updates.emit(auth.campaignId);
}
