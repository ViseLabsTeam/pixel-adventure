import { z } from "zod";
// Custom application code; 4001 is reserved for Colyseus server shutdown.
export const SESSION_REPLACED = 4401;
export const maxPlayers = 6;
export const turnDurationMs = 45_000;
export const campaignModeSchema = z.enum(["LOCAL", "ONLINE"]);
export type CampaignMode = z.infer<typeof campaignModeSchema>;
export const challengeSchema = z.enum([
  "tontin",
  "normal",
  "dificil",
  "descabellado",
  "hardcore",
]);
export type Challenge = z.infer<typeof challengeSchema>;
export const createCampaignSchema = z
  .object({
    challenge: challengeSchema.optional(),
    mode: campaignModeSchema.default("LOCAL"),
    dungeon: z.literal(true).optional(),
    stage: z.literal(2).optional(),
  })
  .strict()
  .refine((v) => !v.challenge || v.dungeon === true);
export const classSchema = z.enum([
  "paladin",
  "warrior",
  "mage",
  "archer",
  "druid",
  "bard",
]);
export const roadChoiceSchema = z.enum([
  "potion",
  "gear",
  "sacrifice",
  "weapon",
  "chest",
  "rest",
  "might",
  "grace",
  "risk",
]);
export const roadStopSchema = z.strictObject({
  council: z
    .strictObject({
      kind: z.enum(["merchant", "altar", "secret", "wager", "curse"]),
      votes: z
        .array(
          z.strictObject({
            playerId: z.string().min(1),
            accept: z.boolean(),
          }),
        )
        .max(maxPlayers),
      result: z.enum(["passed", "declined", "won", "lost"]).optional(),
    })
    .optional(),
  kind: z.enum(["merchant", "altar", "smith", "camp", "shrine", "mimic"]),
  deals: z
    .array(
      z.strictObject({
        playerId: z.string().min(1),
        choice: roadChoiceSchema,
        result: z.string().min(1).max(180),
      }),
    )
    .max(maxPlayers),
});
export const travelSchema = {
  coins: z.number().int().min(0).max(50).optional(),
  rune: z.string().min(1).optional(),
  boon: z.enum(["fury", "ward", "might", "grace", "bite"]).optional(),
};
export const wheelSchema = z.strictObject({
  kind: z.enum(["attack", "dodge"]),
  playerId: z.string().min(1).max(80),
  enemyId: z.string().min(1).max(80),
  ability: z.enum(["basic", "special", "ultimate"]),
  chance: z.number().int().min(1).max(49),
  counterChance: z.number().int().min(0).max(8).optional(),
  periodMs: z.number().int().min(800).max(3000),
  offset: z.number().int().min(0).max(999),
  startsAt: z.number().int().nonnegative(),
  endsAt: z.number().int().positive(),
});
export const dungeonSchema = z.strictObject({
  finale: z.literal(true).optional(),
  bloodPact: z.literal(true).optional(),
  cursedRooms: z.array(z.number().int().min(1).max(8)).min(1).max(8).optional(),
  challenge: challengeSchema.optional(),
  room: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  difficulty: z
    .strictObject({
      players: z.number().int().min(3).max(maxPlayers),
      enemyHpPercent: z.number().int().min(100).max(220),
      bossHpPercent: z.number().int().min(100).max(260),
      enemyAttack: z.number().int().min(0).max(2),
      bossAttack: z.number().int().min(1).max(2),
    })
    .optional(),
  treasure: z.boolean(),
  claimed: z.array(z.string().min(1)).max(maxPlayers),
  ready: z.array(z.string().min(1)).max(maxPlayers),
});
const gearLevel = z.number().int().min(2).max(6);
const gearValue = z.number().int().positive().max(10);
const setBonusSchema = z.strictObject({
  stat: z.enum([
    "defense",
    "resistance",
    "physicalDamage",
    "magicDamage",
    "accuracy",
    "dodge",
    "agility",
  ]),
  value: gearValue,
});
export const gearSchema = z.strictObject({
  cursed: z.literal(true).optional(),
  rarity: z.enum(["rare", "epic", "legendary"]),
  affix: z.strictObject({
    stat: z.enum(["accuracy", "dodge", "agility"]),
    value: gearValue,
  }),
  set: z.strictObject({
    id: classSchema,
    name: z.string().min(1),
    two: setBonusSchema,
    four: setBonusSchema,
  }),
});
const rewardSchema = z.strictObject({
  level: gearLevel,
  name: z.string().min(1),
  gear: gearSchema,
  defense: z.number().int().nonnegative(),
  resistance: z.number().int().nonnegative(),
  physicalDamage: gearValue.optional(),
  magicDamage: gearValue.optional(),
});
// Existing saves can still contain the previous 15% and 45% bonuses.
export const consecratedPercentSchema = z.literal([25, 75, 15, 45]);
const passiveSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("paladin"),
    allyIds: z.array(z.string().min(1)).max(maxPlayers - 1),
    faithUsed: z.boolean(),
  }),
  z.object({
    kind: z.literal("warrior"),
    damagePercent: z.number().int().min(0).max(45).multipleOf(5),
  }),
  z.object({ kind: z.literal("archer"), focused: z.boolean() }),
  z.object({
    kind: z.literal("druid"),
    targetId: z.string().min(1).nullable(),
  }),
  z.object({ kind: z.literal("bard"), targetId: z.string().min(1).nullable() }),
  z.object({
    kind: z.literal("mage"),
    reactions: z.array(
      z.object({
        targetId: z.string().min(1),
        ability: z.enum(["basic", "special", "ultimate"]),
        name: z.enum([
          "Choque térmico",
          "Superconducción",
          "Combustión",
          "Explosión tóxica",
        ]),
      }),
    ),
  }),
]);
const statusEffectSchema = z
  .strictObject({
    kind: z.enum([
      "burn",
      "blaze",
      "frost",
      "freeze",
      "slow",
      "stun",
      "poison",
      "root",
      "bleed",
      "mark",
      "taunt",
      "sunder",
    ]),
    remaining: z.number().int().min(1).max(2),
    sourceId: z.string().regex(/\S/),
  })
  .refine(
    ({ kind, remaining }) =>
      remaining === 1 ||
      !["freeze", "taunt", "frost", "slow", "root"].includes(kind),
  );
export type StatusEffectView = z.infer<typeof statusEffectSchema>;
const effectsSchema = z
  .array(statusEffectSchema)
  .refine(
    (effects) =>
      new Set(effects.map(({ kind }) => kind)).size === effects.length,
  );
export const playerEffectsSchema = effectsSchema.refine((effects) =>
  effects.every(({ kind }) => kind === "poison" || kind === "root"),
);
export const enemyEffectsSchema = effectsSchema.refine((effects) =>
  effects.every(({ kind }) => kind !== "poison"),
);
export const reservationTokenSchema = z.string().regex(/^[a-f0-9]{64}$/);
export const availabilitySchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z2-9]{6}$/),
  reservationToken: reservationTokenSchema.optional(),
});
export const reserveClassSchema = availabilitySchema.extend({
  classId: classSchema,
  reservationToken: reservationTokenSchema,
});
export interface ClassAvailability {
  playerCount?: number;
  status: "LOBBY" | "ACTIVE" | "WON" | "LOST";
  occupied: Array<z.infer<typeof classSchema>>;
  reserved: Array<z.infer<typeof classSchema>>;
}
export const joinSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z2-9]{6}$/),
  name: z.string().trim().min(2).max(20),
  classId: classSchema,
  reservationToken: reservationTokenSchema.optional(),
});
const talentIdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-z][a-z0-9-]*$/);
const learnedSchema = z
  .array(talentIdSchema)
  .max(5)
  .refine((ids) => new Set(ids).size === ids.length);
const progressFields = {
  xp: z.number().int().min(0).max(500),
  talents: learnedSchema,
};
export const progressSchema = z.strictObject(progressFields);
const progressViewSchema = z
  .strictObject({
    ...progressFields,
    level: z.number().int().min(1).max(6),
    points: z.number().int().min(0).max(5),
  })
  .refine((p) => p.level === p.points + p.talents.length + 1);
export const commandSchema = z.strictObject({
  commandId: z.uuid(),
  expectedRevision: z.number().int().nonnegative(),
  action: z.discriminatedUnion("type", [
    z.strictObject({ type: z.literal("START") }),
    z.strictObject({ type: z.literal("REMATCH") }),
    z.strictObject({ type: z.literal("HOST_DUEL") }),
    z.strictObject({ type: z.literal("PAUSE") }),
    z.strictObject({ type: z.literal("RESUME") }),
    z.strictObject({ type: z.literal("ROLL_MOVEMENT") }),
    z.strictObject({
      type: z.literal("MOVE_STEP"),
      direction: z.enum(["UP", "DOWN", "LEFT", "RIGHT"]),
    }),
    z.strictObject({ type: z.literal("FINISH_MOVEMENT") }),
    z.strictObject({ type: z.literal("END_TURN") }),
    z.strictObject({ type: z.literal("CLAIM_GEAR"), level: gearLevel }),
    z.strictObject({
      type: z.literal("OPEN_TREASURE"),
      potion: z.enum(["potion", "tonic", "cleanse"]).nullable(),
    }),
    z.strictObject({ type: z.literal("READY_ROOM") }),
    z.strictObject({ type: z.literal("ROAD_DEAL"), choice: roadChoiceSchema }),
    z.strictObject({ type: z.literal("ROAD_VOTE"), accept: z.boolean() }),
    z.strictObject({
      type: z.literal("LEARN_TALENT"),
      talentId: talentIdSchema,
    }),
    z.strictObject({
      type: z.literal("ATTACK"),
      ability: z.enum(["basic", "special", "ultimate"]).optional(),
      targetId: z.string().min(1).max(80),
    }),
    z.strictObject({
      type: z.literal("CAST_PALADIN"),
      ability: z.enum(["special", "ultimate"]),
    }),
    z.strictObject({ type: z.literal("ROLL_ATTACK_D6") }),
    z.strictObject({
      type: z.literal("STOP_WHEEL"),
      frameMs: z.number().int().min(0).max(5499).optional(),
    }),
    z.strictObject({
      type: z.literal("REVIVE"),
      targetId: z.string().min(1).max(80),
    }),
    z.strictObject({
      type: z.literal("INTERACT"),
      targetId: z.string().min(1).max(80),
    }),
    z.strictObject({
      type: z.literal("EQUIP"),
      itemId: z.string().min(1).max(100),
    }),
    z.strictObject({
      type: z.literal("DISCARD_ITEM"),
      itemId: z.string().min(1).max(100),
    }),
    z.strictObject({
      type: z.literal("UNEQUIP"),
      slot: z.enum(["helmet", "chest", "weapon", "boots", "gloves", "pants"]),
    }),
    z.strictObject({
      type: z.literal("USE_ITEM"),
      itemId: z.string().min(1).max(100),
    }),
  ]),
});
export type Command = z.infer<typeof commandSchema>;
export type Role = "COORDINATOR" | "DISPLAY" | "PLAYER";
export interface Session {
  campaignId: string;
  token: string;
  role: Role;
  playerId: string | null;
  code: string;
}
export interface Stats {
  maxHp: number;
  accuracy: number;
  dodge: number;
  agility: number;
  defense: number;
  resistance: number;
  range: number;
  physicalDamage?: number;
  magicDamage?: number;
  damageType: "physical" | "magic";
  damageMultiplier?: number;
}
export const eliteSchema = z.enum([
  "vampiric",
  "explosive",
  "berserker",
  "necromancer",
  "armored",
]);
export type EliteView = z.infer<typeof eliteSchema>;
export const comboShieldSchema = z.number().int().min(1).max(8);

export interface PlayerView {
  comboShield?: number;
  coins?: number;
  rune?: string;
  boon?: "fury" | "ward" | "might" | "grace" | "bite";
  tonic?: number;
  crossed?: true;
  gearReward?: z.infer<typeof rewardSchema>;
  progress?: z.infer<typeof progressViewSchema>;
  passive?: z.infer<typeof passiveSchema>;
  effects?: StatusEffectView[];
  resource: number;
  id: string;
  name: string;
  classId: z.infer<typeof classSchema>;
  slot: number;
  hp: number;
  stats: Stats;
  battleStats?: {
    damageDealt: number;
    damageTaken: number;
    kills: number;
    healing?: number;
    criticals?: number;
    dodges?: number;
    equipmentFound?: number;
  };
  consecratedBuff?: {
    percent: z.infer<typeof consecratedPercentSchema>;
    sourcePlayerId: string;
    appliedRound: number;
  };
  x: number;
  y: number;
  inventory: (string | null)[];
  potions: (string | null)[];
  equipment: Record<
    "helmet" | "chest" | "weapon" | "boots" | "gloves" | "pants",
    string | null
  >;
}
export interface ItemView {
  gear?: z.infer<typeof gearSchema>;
  allowedClasses: z.infer<typeof classSchema>[];
  id: string;
  definitionId: string;
  ownerId: string;
  name: string;
  slot: "helmet" | "chest" | "weapon" | "boots" | "gloves" | "pants" | null;
  defense: number;
  resistance: number;
  heal: number;
  restoreResource: number;
  physicalDamage?: number;
  magicDamage?: number;
}
export interface EnemyView {
  elite?: EliteView;
  revived?: true;
  lunarPhase?: 1 | 2 | 3;
  vision?: z.infer<typeof visionSchema>;
  effects?: StatusEffectView[];
  id: string;
  archetypeId: string;
  name: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
}
export interface GameView {
  wheel?: z.infer<typeof wheelSchema>;
  dangerTiles?: { x: number; y: number }[];
  bossIntroUntil?: number;
  trickUntil?: number;
  roadStop?: z.infer<typeof roadStopSchema>;
  dungeon?: z.infer<typeof dungeonSchema>;
  treasureSlot?: ItemView["slot"];
  stage?: 1 | 2 | 3;
  stealth?: boolean;
  mode: CampaignMode;
  animationUntil: number;
  animationPending: boolean;
  serverNow: number;
  turnRemainingMs: number;
  turnDeadlineAt: number | null;
  id: string;
  code: string;
  revision: number;
  status: "LOBBY" | "ACTIVE" | "WON" | "LOST";
  round: number;
  phase: "MOVEMENT" | "ACTION";
  encounterMode?: "EXPLORATION" | "COMBAT";
  movementMode?: "EXPLORATION" | "COMBAT";
  activePlayerId: string | null;
  movementRoll: number | null;
  movementLeft: number;
  actionUsed: boolean;
  fissure?: z.infer<typeof fissureSchema>;
  pendingAttack?: {
    actorId: string;
    targetId: string;
    targetIds?: string[];
    path?: { x: number; y: number }[];
    ability: "basic" | "special" | "ultimate";
    d20: number;
  } | null;
  players: PlayerView[];
  enemies: EnemyView[];
  items: Record<string, ItemView>;
  chests: {
    id: string;
    x: number;
    y: number;
    opened: boolean;
    pendingLoot?: boolean;
    lootId?: string;
  }[];
  interactables: {
    id: string;
    kind: string;
    name: string;
    x: number;
    y: number;
    used: boolean;
  }[];
  zones: {
    id: string;
    name: string;
    x: number;
    y: number;
    kind: "fountain" | "exit";
    used?: boolean;
  }[];
  map: {
    minX: number;
    minY: number;
    width: number;
    height: number;
    walls: { x: number; y: number }[];
  };
  events: {
    id: string;
    text: string;
    kind: string;
    dice?: number[];
    actorId?: string;
    targetId?: string;
    ability?: "basic" | "special" | "ultimate";
    amount?: number;
    hits?: number[];
    outcome?: "critical" | "dodge";
    surprise?: true;
    path?: { x: number; y: number }[];
    source?: "POTION" | "FOUNTAIN";
  }[];
  onlinePlayerIds: string[];
  paused: boolean;
  targets: Record<
    string,
    {
      chance: number;
      valid: boolean;
      ultimate?: z.infer<typeof ultimateSchema>;
    }
  >;
  selectedTarget: string | null;
  storageError: boolean;
}
export interface Receipt {
  commandId: string;
  revision: number;
  events: GameView["events"];
}

const nonnegative = z.number().int().nonnegative();
const pointSchema = z.object({ x: z.number().int(), y: z.number().int() });
export const facingSchema = z.enum(["N", "S", "E", "W"]);
const visionSchema = z.strictObject({
  facing: facingSchema,
  state: z.enum(["idle", "alert", "searching"]),
  cells: z.array(pointSchema).max(32),
});
// El acorde del bardo puede alcanzar al blanco y sus ocho vecinos.
export const attackPathSchema = z.array(pointSchema).min(1).max(9);
export const hitPartsSchema = z.array(z.number().int().nonnegative()).length(3);
export const fissureSchema = z.object({
  cells: attackPathSchema.max(5),
  remaining: z.literal([1, 2]),
  sourceId: z.string().min(1),
});
const ultimateSchema = z.object({
  valid: z.boolean(),
  chance: z.number().min(0).max(100),
  targetIds: z.array(z.string().min(1)).max(9),
  cells: z.array(pointSchema).max(9),
});
const equipmentSlotSchema = z.enum([
  "helmet",
  "chest",
  "weapon",
  "boots",
  "gloves",
  "pants",
]);
const gameStatusSchema = z.enum(["LOBBY", "ACTIVE", "WON", "LOST"]);
export const eventSchema = z
  .object({
    id: z.string(),
    text: z.string(),
    kind: z.string(),
    dice: z.array(z.number().int().positive()).optional(),
    actorId: z.string().optional(),
    targetId: z.string().optional(),
    ability: z.enum(["basic", "special", "ultimate"]).optional(),
    amount: nonnegative.optional(),
    outcome: z.enum(["critical", "dodge"]).optional(),
    surprise: z.literal(true).optional(),
    hits: hitPartsSchema.optional(),
    path: attackPathSchema.optional(),
    source: z.enum(["POTION", "FOUNTAIN"]).optional(),
  })
  .refine((event) => {
    const { kind, dice, amount } = event;
    if (
      (kind === "ATTACK_D6" || kind === "ATTACK_MISS_ROLL") &&
      dice &&
      dice.length > 1
    ) {
      if (
        dice.length !== 2 ||
        dice[0] > 20 ||
        dice[1] > 6 ||
        !event.actorId ||
        !event.targetId ||
        !event.ability ||
        amount === undefined
      )
        return false;
      if (
        kind === "ATTACK_MISS_ROLL" &&
        (amount !== 0 || event.outcome !== undefined)
      )
        return false;
    }
    if (event.surprise)
      return (
        (kind === "ATTACK_D20" || kind === "ATTACK") &&
        !!event.actorId &&
        !!event.targetId &&
        !!event.ability &&
        dice?.length === 1 &&
        dice[0] <= 20 &&
        amount !== undefined &&
        (amount > 0
          ? event.outcome === "critical"
          : event.outcome === undefined)
      );
    if (event.outcome === "critical") {
      if (!amount || dice?.at(-1) !== 6) return false;
      if (kind === "ATTACK_D6")
        return dice.length === 1 || (dice.length === 2 && dice[0] <= 20);
      return (
        (kind === "ATTACK" || kind === "ENEMY") &&
        dice.length === 2 &&
        dice[0] <= 20
      );
    }
    if (event.outcome === "dodge") {
      if (amount !== 0) return false;
      if (kind === "MISS") return !dice;
      return kind === "ATTACK_MISS_ROLL" && dice?.length === 1 && dice[0] <= 20;
    }
    if (event.kind === "COUNTER")
      return (
        !!event.actorId &&
        !!event.targetId &&
        event.ability === "basic" &&
        event.amount !== undefined &&
        !event.dice
      );
    return true;
  });

export const sessionSchema: z.ZodType<Session> = z.object({
  campaignId: z.uuid(),
  token: z.string().min(1),
  role: z.enum(["COORDINATOR", "DISPLAY", "PLAYER"]),
  playerId: z.uuid().nullable(),
  code: z.string().regex(/^[A-Z2-9]{6}$/),
});

export const classAvailabilitySchema: z.ZodType<ClassAvailability> = z.object({
  status: gameStatusSchema,
  playerCount: nonnegative.max(maxPlayers).optional(),
  occupied: z.array(classSchema),
  reserved: z.array(classSchema),
});

const itemViewSchema = z.object({
  id: z.string(),
  definitionId: z.string(),
  gear: gearSchema.optional(),
  ownerId: z.string(),
  name: z.string(),
  slot: equipmentSlotSchema.nullable(),
  defense: z.number(),
  resistance: z.number(),
  heal: nonnegative,
  restoreResource: nonnegative,
  physicalDamage: nonnegative.optional(),
  magicDamage: nonnegative.optional(),
  allowedClasses: z.array(classSchema).min(1),
});
export const gameViewSchema: z.ZodType<GameView> = z.object({
  treasureSlot: z
    .enum(["helmet", "boots", "weapon", "chest", "gloves", "pants"])
    .optional(),
  bossIntroUntil: nonnegative.optional(),
  trickUntil: nonnegative.optional(),
  dangerTiles: z.array(pointSchema).max(100).optional(),
  roadStop: roadStopSchema.optional(),
  dungeon: dungeonSchema.optional(),
  wheel: wheelSchema.optional(),
  mode: campaignModeSchema,
  animationUntil: nonnegative,
  animationPending: z.boolean(),
  serverNow: nonnegative,
  turnRemainingMs: nonnegative.max(turnDurationMs),
  turnDeadlineAt: nonnegative.nullable(),
  id: z.uuid(),
  code: z.string(),
  revision: nonnegative,
  status: gameStatusSchema,
  round: nonnegative,
  phase: z.enum(["MOVEMENT", "ACTION"]),
  encounterMode: z.enum(["EXPLORATION", "COMBAT"]).optional(),
  stealth: z.boolean().optional(),
  stage: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
  movementMode: z.enum(["EXPLORATION", "COMBAT"]).optional(),
  activePlayerId: z.uuid().nullable(),
  movementRoll: z.number().int().min(1).max(6).nullable(),
  movementLeft: nonnegative,
  actionUsed: z.boolean(),
  fissure: fissureSchema.optional(),
  pendingAttack: z
    .object({
      actorId: z.string(),
      targetId: z.string(),
      targetIds: z.array(z.string()).min(1).max(9).optional(),
      path: attackPathSchema.optional(),
      ability: z.enum(["basic", "special", "ultimate"]),
      d20: z.number().int().min(1).max(20),
    })
    .nullable()
    .optional(),
  players: z
    .array(
      pointSchema.extend({
        ...travelSchema,
        effects: playerEffectsSchema.optional(),
        comboShield: comboShieldSchema.optional(),
        passive: passiveSchema.optional(),
        resource: nonnegative,
        id: z.uuid(),
        name: z.string(),
        classId: classSchema,
        progress: progressViewSchema.optional(),
        crossed: z.literal(true).optional(),
        tonic: z.number().int().min(1).max(3).optional(),
        gearReward: rewardSchema.optional(),
        slot: nonnegative.max(maxPlayers - 1),
        hp: nonnegative,
        battleStats: z
          .object({
            damageDealt: nonnegative,
            damageTaken: nonnegative,
            kills: nonnegative,
            healing: nonnegative.optional(),
            criticals: nonnegative.optional(),
            dodges: nonnegative.optional(),
            equipmentFound: nonnegative.optional(),
          })
          .optional(),
        stats: z.object({
          maxHp: z.number().positive(),
          accuracy: z.number(),
          dodge: z.number(),
          agility: z.number(),
          defense: z.number(),
          resistance: z.number(),
          range: nonnegative,
          damageType: z.enum(["physical", "magic"]),
          damageMultiplier: z.number().optional(),
          physicalDamage: nonnegative.optional(),
          magicDamage: nonnegative.optional(),
        }),
        consecratedBuff: z
          .object({
            percent: consecratedPercentSchema,
            sourcePlayerId: z.string(),
            appliedRound: nonnegative,
          })
          .optional(),
        inventory: z.array(z.string().nullable()),
        potions: z.array(z.string().nullable()).length(4),
        equipment: z.object({
          helmet: z.string().nullable(),
          chest: z.string().nullable(),
          weapon: z.string().nullable(),
          boots: z.string().nullable(),
          gloves: z.string().nullable(),
          pants: z.string().nullable(),
        }),
      }),
    )
    .max(maxPlayers),
  enemies: z.array(
    pointSchema.extend({
      effects: enemyEffectsSchema.optional(),
      elite: eliteSchema.optional(),
      revived: z.literal(true).optional(),
      vision: visionSchema.optional(),
      lunarPhase: z
        .union([z.literal(1), z.literal(2), z.literal(3)])
        .optional(),
      id: z.string(),
      archetypeId: z.string(),
      name: z.string(),
      hp: nonnegative,
      maxHp: z.number().positive(),
    }),
  ),
  items: z.record(z.string(), itemViewSchema),
  chests: z.array(
    pointSchema.extend({
      id: z.string(),
      opened: z.boolean(),
      pendingLoot: z.boolean().optional(),
      lootId: z.string().min(1).optional(),
    }),
  ),
  interactables: z.array(
    pointSchema.extend({
      id: z.string(),
      kind: z.string(),
      name: z.string(),
      used: z.boolean(),
    }),
  ),
  zones: z.array(
    pointSchema.extend({
      id: z.string(),
      name: z.string(),
      kind: z.enum(["fountain", "exit"]),
      used: z.boolean().optional(),
    }),
  ),
  map: z.object({
    minX: z.number().int(),
    minY: z.number().int(),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    walls: z.array(pointSchema),
  }),
  events: z.array(eventSchema),
  onlinePlayerIds: z.array(z.uuid()),
  paused: z.boolean(),
  targets: z.record(
    z.string(),
    z.object({
      chance: z.number(),
      valid: z.boolean(),
      ultimate: ultimateSchema.optional(),
    }),
  ),
  selectedTarget: z.string().nullable(),
  storageError: z.boolean(),
});

export const receiptSchema: z.ZodType<Receipt> = z.object({
  commandId: z.uuid(),
  revision: nonnegative,
  events: z.array(eventSchema),
});

export const failureSchema = z.object({
  code: z.string(),
  message: z.string(),
});

export const storageErrorSchema = z.object({ message: z.string() });

export const apiResponseSchemas = {
  campaigns: z.object({ session: sessionSchema, recoveryCode: z.string() }),
  join: z.object({ session: sessionSchema }),
  recover: z.object({ session: sessionSchema }),
  claim: z.object({ session: sessionSchema }),
  reclaim: z.object({ claimCode: z.string().regex(/^[A-F0-9]{16}$/) }),
  connect: z.object({ roomId: z.string().min(1), code: z.string() }),
  "class-availability": classAvailabilitySchema,
  "reserve-class": z.object({ reserved: classSchema }),
  "release-class": z.object({ released: z.boolean() }),
} as const;

export type ApiPath = keyof typeof apiResponseSchemas;
export type ApiResponse<Path extends ApiPath> = z.output<
  (typeof apiResponseSchemas)[Path]
>;
