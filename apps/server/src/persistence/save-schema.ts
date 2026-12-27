import { z } from "zod";
import {
  abyssSchema,
  classSchema,
  consecratedPercentSchema,
  dungeonSchema,
  battlePlanSchema,
  roundSummarySchema,
  wheelSchema,
  maxPlayers,
  turnDurationMs,
  roadStopSchema,
  travelSchema,
  enemyEffectsSchema,
  eliteSchema,
  spiritSchema,
  comboShieldSchema,
  playerEffectsSchema,
  fissureSchema,
  attackPathSchema,
  eventSchema,
  progressSchema,
  gearSchema,
  facingSchema,
} from "@umbral/protocol";
const integer = z.number().int().nonnegative();
const coordinate = z.number().int();
const point = { x: coordinate, y: coordinate };
const slot = z.enum(["helmet", "chest", "weapon", "boots", "gloves", "pants"]);
const stats = z.object({
  maxHp: integer.positive(),
  accuracy: integer,
  dodge: integer,
  agility: integer,
  defense: integer,
  resistance: integer,
  range: integer,
  damageType: z.enum(["physical", "magic"]),
  damageMultiplier: z.number().positive(),
  physicalDamage: integer.max(10).optional(),
  magicDamage: integer.max(10).optional(),
});
export const saveSchema = z.object({
  mode: z.enum(["LOCAL", "ONLINE"]).default("LOCAL"),
  itemClassRulesVersion: z.literal(1).optional(),
  potionSlotsVersion: z.literal(1).optional(),
  paladinShieldVersion: z.literal(1).optional(),
  dungeon: dungeonSchema
    .extend({
      encounterSeed: integer
        .positive()
        .max(2 ** 32)
        .optional(),
    })
    .optional(),
  tactical: z.literal(true).optional(),
  abyss: abyssSchema.optional(),
  plan: battlePlanSchema.optional(),
  roundSummary: roundSummarySchema.optional(),
  wheel: wheelSchema.optional(),
  enemySequence: z
    .strictObject({
      counters: z.array(z.string().min(1)).max(6),
      opportunities: z.array(z.string().min(1)).max(6),
      hex: z.boolean(),
    })
    .optional(),
  bossIntroUntil: integer.optional(),
  trickUntil: integer.optional(),
  pausedAt: integer.optional(),
  roadStop: roadStopSchema.optional(),
  id: z.string(),
  code: z.string(),
  revision: integer,
  animationUntil: integer.optional(),
  animationPending: z.boolean().optional(),
  turnRemainingMs: integer.max(turnDurationMs).optional(),
  turnDeadlineAt: integer.nullable().optional(),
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
  saveSchemaVersion: z.literal(2),
  rulesVersion: z.literal("0.5-demo"),
  contentVersion: z.string(),
  status: z.enum(["LOBBY", "ACTIVE", "WON", "LOST"]),
  round: integer,
  phase: z.enum(["MOVEMENT", "ACTION"]),
  encounterMode: z.enum(["EXPLORATION", "COMBAT"]).optional(),
  perceptionVersion: z.literal(1).optional(),
  stage: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
  sanctuaryVersion: z.literal(1).optional(),
  movementMode: z.enum(["EXPLORATION", "COMBAT"]).optional(),
  movementSpent: integer.max(6).optional(),
  activePlayerId: z.string().nullable(),
  movementRoll: z.number().int().min(1).max(6).nullable(),
  movementLeft: integer.max(6),
  actionUsed: z.boolean(),
  players: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        classId: classSchema,
        progress: progressSchema.optional(),
        claimedGearLevel: integer.min(1).max(6).optional(),
        crossed: z.literal(true).optional(),
        ...travelSchema,
        tonic: integer.min(1).max(3).optional(),
        slot: integer.max(maxPlayers - 1),
        hp: integer,
        resource: integer.max(300),
        effects: playerEffectsSchema.optional(),
        comboShield: comboShieldSchema.optional(),
        guardRound: integer.positive().optional(),
        stats,
        battleStats: z
          .object({
            damageDealt: integer,
            damageTaken: integer,
            kills: integer,
            healing: integer.optional(),
            criticals: integer.optional(),
            dodges: integer.optional(),
            equipmentFound: integer.optional(),
            counters: integer.optional(),
            revives: integer.optional(),
            wallsBroken: integer.optional(),
          })
          .optional(),
        consecratedBuff: z
          .object({
            percent: consecratedPercentSchema,
            sourcePlayerId: z.string(),
            appliedRound: integer,
          })
          .optional(),
        ...point,
        inventory: z.array(z.string().nullable()).length(4),
        potions: z.array(z.string().nullable()).length(4).optional(),
        equipment: z.object({
          helmet: z.string().nullable(),
          chest: z.string().nullable(),
          weapon: z.string().nullable().default(null),
          boots: z.string().nullable().default(null),
          gloves: z.string().nullable(),
          pants: z.string().nullable(),
        }),
      }),
    )
    .max(maxPlayers),
  enemies: z.array(
    z.object({
      id: z.string(),
      archetypeId: z.string().optional(),
      effects: enemyEffectsSchema.optional(),
      elite: eliteSchema.optional(),
      revived: z.literal(true).optional(),
      bound: spiritSchema.optional(),
      awareness: z
        .strictObject({
          facing: facingSchema,
          memory: z
            .strictObject({
              ...point,
              remaining: z.union([z.literal(1), z.literal(2)]),
            })
            .optional(),
        })
        .optional(),
      name: z.string(),
      hp: integer,
      maxHp: integer.positive(),
      defense: integer,
      resistance: integer,
      accuracy: integer,
      dodge: integer,
      agility: integer,
      range: integer,
      movement: integer,
      ...point,
    }),
  ),
  chests: z.array(
    z.object({
      id: z.string(),
      opened: z.boolean(),
      itemDefinition: z.string(),
      lootId: z.string().optional(),
      ...point,
    }),
  ),
  interactables: z
    .array(
      z.object({
        id: z.string(),
        kind: z.string(),
        name: z.string(),
        itemDefinition: z.string(),
        used: z.boolean(),
        ...point,
      }),
    )
    .default([]),
  zones: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      kind: z.enum(["fountain", "exit"]),
      ...point,
    }),
  ),
  items: z.record(
    z.string(),
    z.object({
      id: z.string(),
      definitionId: z.string(),
      gear: gearSchema.optional(),
      ownerId: z.string(),
      originId: z.string().min(1).optional(),
      name: z.string(),
      slot: slot.nullable(),
      defense: integer,
      resistance: integer,
      heal: integer,
      restoreResource: integer.max(300),
      physicalDamage: integer.optional(),
      magicDamage: integer.optional(),
    }),
  ),
  map: z.object({
    minX: coordinate,
    minY: coordinate,
    width: integer.positive(),
    height: integer.positive(),
    walls: z.array(z.object(point)),
  }),
  events: z.array(eventSchema),
  fountainUsed: z.array(z.string()),
});
