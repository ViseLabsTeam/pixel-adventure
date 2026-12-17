import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { prototype } from "@umbral/content/prototype";
import { addPlayer, createGame, type Game } from "@umbral/core";
import { commandSchema, gameViewSchema, receiptSchema } from "@umbral/protocol";
import { projectView } from "../src/application/campaigns";
import { validateSave } from "../src/persistence/database";
import { saveSchema } from "../src/persistence/save-schema";

function campaign() {
  return addPlayer(
    createGame(randomUUID(), "ABC234", prototype),
    randomUUID(),
    "Ada",
    "mage",
    prototype,
  );
}

function view(game: Game) {
  const playerId = game.players[0].id;
  return projectView(
    game,
    { campaignId: game.id, role: "PLAYER", playerId, tokenHash: "test" },
    [playerId],
    null,
  );
}

describe("estados de combate en guardado y vista", () => {
  it("preserva críticos, esquivas y contraataques en guardado, vista y recibo", () => {
    const game = campaign();
    const actorId = game.players[0].id;
    const targetId = game.enemies[0].id;
    game.events.push(
      {
        id: "roll",
        kind: "ATTACK_D6",
        text: "",
        dice: [6],
        outcome: "critical",
        amount: 9,
        actorId,
        targetId,
      },
      {
        id: "hit",
        kind: "ATTACK",
        text: "",
        dice: [6, 6],
        outcome: "critical",
        amount: 9,
        actorId,
        targetId,
      },
      {
        id: "miss",
        kind: "MISS",
        text: "",
        outcome: "dodge",
        amount: 0,
        actorId: targetId,
        targetId: actorId,
      },
      {
        id: "counter",
        kind: "COUNTER",
        text: "",
        amount: 8,
        ability: "basic",
        actorId,
        targetId,
      },
    );
    const restored = validateSave(JSON.parse(JSON.stringify(game)));
    const projected = gameViewSchema.parse(view(restored));
    const receipt = receiptSchema.parse({
      commandId: randomUUID(),
      revision: game.revision,
      events: projected.events,
    });
    for (const state of [restored, projected, receipt])
      expect(state.events).toEqual(game.events);
  });

  it.each([
    { kind: "ATTACK", outcome: "other", amount: 8, dice: [20, 6] },
    { kind: "ATTACK", outcome: "critical", amount: 0, dice: [20, 6] },
    { kind: "ATTACK", outcome: "critical", amount: 10, dice: [6] },
    { kind: "ENEMY", outcome: "critical", amount: 10, dice: [99, 6] },
    { kind: "ATTACK_D6", outcome: "critical", amount: 10, dice: [20, 6] },
    { kind: "ATTACK_D6", outcome: "critical", amount: 10, dice: [5] },
    { kind: "ENEMY", outcome: "critical", amount: 10 },
    { kind: "ATTACK", outcome: "dodge", amount: 0 },
    { kind: "MISS", outcome: "critical", amount: 5, dice: [6] },
    { kind: "ATTACK_MISS_ROLL", outcome: "dodge", amount: 1, dice: [4] },
    { kind: "ATTACK_MISS_ROLL", outcome: "dodge", amount: 0, dice: [21] },
    { kind: "MISS", outcome: "dodge", amount: 0, dice: [3] },
    { kind: "COUNTER", ability: "special", amount: 2 },
    { kind: "COUNTER", ability: "basic", amount: 2, dice: [6] },
  ])("rechaza resultados de combate incoherentes %j", (event) => {
    const game = campaign();
    const events = [
      {
        ...event,
        id: "event",
        text: "",
        actorId: game.players[0].id,
        targetId: game.enemies[0].id,
      },
    ];
    expect(() => validateSave({ ...game, events })).toThrow();
    expect(gameViewSchema.safeParse({ ...view(game), events }).success).toBe(
      false,
    );
    expect(
      receiptSchema.safeParse({
        commandId: randomUUID(),
        revision: game.revision,
        events,
      }).success,
    ).toBe(false);
  });

  it("impide que el cliente elija el resultado o envíe un contraataque", () => {
    const command = { commandId: randomUUID(), expectedRevision: 1 };
    const action = { type: "ROLL_ATTACK_D6" };
    expect(commandSchema.safeParse({ ...command, action }).success).toBe(true);
    expect(
      commandSchema.safeParse({ ...command, action, outcome: "critical" })
        .success,
    ).toBe(false);
    expect(
      commandSchema.safeParse({
        ...command,
        action: { ...action, outcome: "critical" },
      }).success,
    ).toBe(false);
    expect(
      commandSchema.safeParse({
        ...command,
        action: { type: "COUNTER", targetId: "foe" },
      }).success,
    ).toBe(false);
  });
  it("conserva ataques antiguos y rechaza listas o trayectorias alteradas", () => {
    const game = campaign();
    const hero = game.players[0];
    game.activePlayerId = hero.id;
    const foe = game.enemies[0];
    const cell = { x: hero.x + 1, y: hero.y };
    Object.assign(foe, cell);
    game.map.walls = [];
    game.enemies = [foe];
    const old = {
      actorId: hero.id,
      targetId: foe.id,
      d20: 15,
      ability: "ultimate",
    };
    const cast = { ...old, targetIds: [foe.id], path: [cell] };
    for (const pendingAttack of [old, cast])
      expect(validateSave({ ...game, pendingAttack }).pendingAttack).toEqual(
        pendingAttack,
      );
    for (const pendingAttack of [
      { ...cast, ability: "basic" },
      { ...cast, path: [{ ...cell, y: cell.y + 2 }] },
      { ...cast, targetIds: [foe.id, foe.id] },
      { ...cast, targetIds: undefined },
      { ...cast, path: undefined },
    ])
      expect(() => validateSave({ ...game, pendingAttack })).toThrow(
        /ataque pendiente/,
      );
  });
  it("recalcula las pasivas al cargar y no expone la ronda interna de protección", () => {
    const game = addPlayer(
      campaign(),
      randomUUID(),
      "Bea",
      "paladin",
      prototype,
    );
    const [mage, paladin] = game.players;
    game.status = "ACTIVE";
    game.round = 2;
    game.activePlayerId = mage.id;
    paladin.guardRound = 2;
    paladin.x = mage.x + 1;
    paladin.y = mage.y;
    const foe = game.enemies[0];
    foe.x = mage.x - 1;
    foe.y = mage.y;
    foe.effects = [{ kind: "frost", remaining: 1, sourceId: mage.id }];
    const restored = validateSave(JSON.parse(JSON.stringify(game)));
    const result = gameViewSchema.parse(view(restored));
    expect(result.players[0].passive).toMatchObject({
      kind: "mage",
      reactions: expect.arrayContaining([
        { targetId: foe.id, ability: "ultimate", name: "Superconducción" },
      ]),
    });
    expect(result.players[1].passive).toEqual({
      kind: "paladin",
      allyIds: [mage.id],
      faithUsed: true,
    });
    expect(view(restored).players[1]).not.toHaveProperty("guardRound");
    restored.round++;
    expect(view(restored).players[1].passive).toMatchObject({
      faithUsed: false,
    });
  });
  it("conserva los estados y sus eventos al guardar, recuperar y proyectar", () => {
    const game = campaign();
    const player = game.players[0];
    const enemy = game.enemies[0];
    const poison = {
      kind: "poison",
      remaining: 2,
      sourceId: enemy.id,
    } as const;
    const effects = [
      { kind: "burn", remaining: 2 },
      { kind: "freeze", remaining: 1 },
      { kind: "stun", remaining: 1 },
      { kind: "bleed", remaining: 2 },
      { kind: "mark", remaining: 2 },
      { kind: "taunt", remaining: 1 },
      { kind: "sunder", remaining: 2 },
    ] as const;
    player.effects = [poison];
    enemy.effects = effects.map((effect) => ({
      ...effect,
      sourceId: player.id,
    }));
    game.events.push(
      {
        id: "applied",
        kind: "STATUS_APPLIED",
        targetId: enemy.id,
        text: "Quemadura",
      },
      {
        id: "damage",
        kind: "STATUS_DAMAGE",
        targetId: player.id,
        text: "Veneno",
        amount: 2,
      },
    );
    const restored = validateSave(JSON.parse(JSON.stringify(game)));
    const projected = gameViewSchema.parse(view(restored));
    for (const state of [restored, projected]) {
      expect(state.players[0].effects).toEqual(player.effects);
      expect(state.enemies[0].effects).toEqual(enemy.effects);
      expect(state.events).toEqual(game.events);
    }
    const receipt = receiptSchema.parse({
      commandId: randomUUID(),
      revision: restored.revision,
      events: projected.events,
    });
    expect(receipt.events).toEqual(game.events);
  });

  it("recupera partidas anteriores sin efectos y admite listas vacías", () => {
    const game = campaign();
    delete game.players[0].effects;
    delete game.enemies[0].effects;
    const previous = gameViewSchema.parse(view(validateSave(game)));
    expect(previous.players[0].effects).toBeUndefined();
    expect(previous.enemies[0].effects).toBeUndefined();
    game.players[0].effects = [];
    game.enemies[0].effects = [];
    const empty = gameViewSchema.parse(view(validateSave(game)));
    expect(empty.players[0].effects).toEqual([]);
    expect(empty.enemies[0].effects).toEqual([]);
  });

  const burn = { kind: "burn", remaining: 1, sourceId: "hero" };
  const poison = { ...burn, kind: "poison" };
  it.each([
    ["players", [burn]],
    ["players", [poison, poison]],
    ["enemies", [poison]],
    ["enemies", [burn, { ...burn, sourceId: "other" }]],
    ["enemies", [{ ...burn, kind: "unknown" }]],
    ["enemies", [{ ...burn, sourceId: "" }]],
    ["enemies", [{ ...burn, sourceId: "  " }]],
    ["enemies", [{ ...burn, remaining: 0 }]],
    ["enemies", [{ ...burn, remaining: 3 }]],
    ["enemies", [{ ...burn, remaining: 1.5 }]],
    ["enemies", [{ ...burn, kind: "freeze", remaining: 2 }]],
    ["enemies", [{ ...burn, kind: "stun", remaining: 3 }]],
    ["enemies", [{ ...burn, kind: "frost", remaining: 2 }]],
    ["enemies", [{ ...burn, kind: "taunt", remaining: 2 }]],
    ["enemies", [{ ...burn, damage: 500 }]],
  ] as const)("rechaza estados inválidos en %s (%j)", (group, effects) => {
    const game = campaign();
    const projected = view(game);
    Object.assign(game[group][0], { effects });
    Object.assign(projected[group][0], { effects });
    expect(saveSchema.safeParse(game).success).toBe(false);
    expect(gameViewSchema.safeParse(projected).success).toBe(false);
  });

  it("rechaza efectos enviados en el comando o dentro de una acción", () => {
    const action = { type: "ATTACK", targetId: "sentinel", ability: "basic" };
    const command = { commandId: randomUUID(), expectedRevision: 1, action };
    expect(commandSchema.safeParse(command).success).toBe(true);
    expect(
      commandSchema.safeParse({ ...command, effects: [burn] }).success,
    ).toBe(false);
    expect(
      commandSchema.safeParse({
        ...command,
        action: { ...action, effects: [burn] },
      }).success,
    ).toBe(false);
  });
});
