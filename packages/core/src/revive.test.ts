import { describe, expect, it } from "vitest";
import { prototype } from "@umbral/content/prototype";
import {
  addPlayer,
  createGame,
  enableDungeon,
  resolve,
  validateStage,
  type Action,
  type Game,
} from "./index";
import { applyEffect } from "./status-effects";

const revive = { type: "REVIVE", targetId: "bea" } as const;
function act(game: Game, action: Action, actor = game.activePlayerId) {
  return resolve(game, actor, action, prototype, () => {
    throw new Error("El auxilio no debe tirar dados");
  });
}

function party(stage: 0 | 1 | 2 = 1) {
  let game = createGame("rescue", "ABC234", prototype);
  if (stage) enableDungeon(game, prototype, stage);
  game = addPlayer(game, "ada", "Ada", "warrior", prototype);
  game = addPlayer(game, "bea", "Bea", "mage", prototype);
  game = addPlayer(game, "luz", "Luz", "bard", prototype);
  game = resolve(game, null, { type: "START" }, prototype, () => 1);
  const [actor, fallen] = game.players;
  Object.assign(fallen, { hp: 0, x: actor.x + 1, y: actor.y });
  return game;
}

function reject(
  game: Game,
  code: string,
  action: Action = revive,
  actor = game.activePlayerId,
) {
  const before = structuredClone(game);
  expect(() => act(game, action, actor)).toThrow(
    expect.objectContaining({ code }),
  );
  expect(game).toEqual(before);
}

describe("auxilio en la expedición", () => {
  it.each([1, 2] as const)(
    "consume una sola acción, conserva equipo, limpia estados y respeta la iniciativa en el nivel %i",
    (stage) => {
      const game = resolve(
        party(stage),
        "ada",
        { type: "ROLL_MOVEMENT" },
        prototype,
        () => 4,
      );
      expect(game.movementLeft).toBeGreaterThan(0);
      const fallen = game.players[1];
      const hp = Math.ceil(fallen.stats.maxHp * 0.3);
      applyEffect(fallen, "root", game.enemies[0].id);
      applyEffect(fallen, "poison", game.enemies[0].id);
      game.players[2].hp = 0;
      const before = structuredClone(game);
      const saved = act(game, revive);
      expect(game).toEqual(before);
      expect(saved).toMatchObject({
        phase: "ACTION",
        activePlayerId: "ada",
        actionUsed: true,
        movementLeft: 0,
        round: 1,
        items: game.items,
        dungeon: game.dungeon,
      });
      expect(saved.players[1]).toMatchObject({
        hp,
        x: fallen.x,
        y: fallen.y,
        inventory: fallen.inventory,
        equipment: fallen.equipment,
        resource: fallen.resource,
      });
      expect(saved.players[1].effects ?? []).toHaveLength(0);
      expect(saved.players[2].hp).toBe(0);
      expect(saved.players[0].resource).toBe(game.players[0].resource);
      expect(saved.players[0].battleStats?.healing).toBe(hp);
      expect(saved.events.slice(game.events.length)).toMatchObject([
        { kind: "REVIVE", actorId: "ada", targetId: "bea", amount: hp },
      ]);
      validateStage(saved, prototype);
      reject(saved, "ACTION_USED", { type: "REVIVE", targetId: "luz" });
      reject(saved, "NO_MOVEMENT", { type: "MOVE_STEP", direction: "LEFT" });
      expect(act(saved, { type: "END_TURN" })).toMatchObject({
        activePlayerId: "bea",
        round: 1,
        actionUsed: false,
      });
    },
  );

  it("si el rescatista ocupa el cuerpo, elige la única vecina libre sin desplazar a nadie", () => {
    const game = party();
    Object.assign(game.players[1], { x: 1, y: 3 });
    Object.assign(game.enemies[0], { x: 2, y: 3 });
    Object.assign(game.enemies[1], { x: 0, y: 3 });
    // Luz ya está en (1,2).
    const saved = act(game, revive);
    expect(saved.players[1]).toMatchObject({ x: 1, y: 4 });
    expect(saved.enemies).toEqual(game.enemies);
    expect(saved.players[2]).toMatchObject(game.players[2]);
    validateStage(saved, prototype);
  });

  it("si el enemigo pisa el cuerpo y todas las salidas están bloqueadas, conserva la acción", () => {
    const game = party();
    Object.assign(game.players[0], { x: 0, y: 0 });
    Object.assign(game.players[1], { x: 1, y: 0 });
    Object.assign(game.enemies[0], { x: 1, y: 0 });
    Object.assign(game.players[2], { x: 0, y: 1 });
    validateStage(game, prototype);
    reject(game, "NO_REVIVE_SPACE");
    game.players[2].y = 2;
    const saved = act(game, revive);
    expect(saved.players[1]).toMatchObject({ x: 0, y: 1 });
    validateStage(saved, prototype);
  });

  it("rechaza objetivos inválidos, diagonales, distancia, turnos ajenos y rescatistas caídos", () => {
    const game = party();
    for (const targetId of ["ada", "luz", "inexistente", game.enemies[0].id])
      reject(game, "INVALID_TARGET", { type: "REVIVE", targetId });
    reject(game, "NOT_YOUR_TURN", revive, "luz");
    game.players[1].y++;
    reject(game, "OUT_OF_RANGE");
    Object.assign(game.players[1], { x: 3, y: 3 });
    reject(game, "OUT_OF_RANGE");
    game.players[0].hp = 0;
    reject(game, "PLAYER_DEAD");
  });

  it("respeta el dado pendiente, la sala de tesoro, la derrota y los altares del mapa abierto", () => {
    const game = party();
    game.pendingAttack = {
      actorId: "ada",
      targetId: game.enemies[0].id,
      ability: "basic",
      d20: 20,
    };
    reject(game, "ATTACK_PENDING");
    game.pendingAttack = null;
    game.dungeon!.treasure = true;
    reject(game, "WRONG_PHASE");
    game.dungeon!.treasure = false;
    game.status = "LOST";
    reject(game, "WRONG_PHASE");
    reject(party(0), "WRONG_PHASE");
  });
});
