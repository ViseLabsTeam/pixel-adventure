import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { prototype, spawnEnemy, statsAtLevel } from "@umbral/content/prototype";
import { addPlayer, createGame, resolve, type Game } from "@umbral/core";
import { commandSchema, gameViewSchema, receiptSchema } from "@umbral/protocol";
import { projectView } from "../src/application/campaigns";
import { validateSave } from "../src/persistence/database";

function campaign(hero: "paladin" | "archer" = "paladin") {
  let game = createGame(randomUUID(), "ABC234", prototype);
  game = addPlayer(game, randomUUID(), "Ada", hero, prototype);
  game = addPlayer(game, randomUUID(), "Bea", "mage", prototype);
  const actor = game.players[0];
  game.enemies = [{ ...spawnEnemy("goblin", actor.x + 1, actor.y), hp: 1 }];
  game.chests = [];
  game.map.walls = [];
  return resolve(game, null, { type: "START" }, prototype, () => 1);
}
function advance(game: Game, targetId = "goblin") {
  const actor = game.activePlayerId!;
  const pending = resolve(
    game,
    actor,
    { type: "ATTACK", targetId, ability: "basic" },
    prototype,
    (sides) => (sides === 20 ? 20 : 1),
  );
  return resolve(
    validateSave(pending),
    actor,
    { type: "ROLL_ATTACK_D6" },
    prototype,
    () => 1,
  );
}
function leveled() {
  const game = campaign();
  for (const player of game.players) player.progress = { xp: 25, talents: [] };
  return advance(game);
}
function view(game: Game) {
  const playerId = game.players[0].id;
  return gameViewSchema.parse(
    projectView(
      game,
      { campaignId: game.id, role: "PLAYER", playerId, tokenHash: "test" },
      [playerId],
      null,
    ),
  );
}
function reload(game: Game) {
  return validateSave(JSON.parse(JSON.stringify(game)));
}

describe("progreso durable y proyección", () => {
  it("al llegar al nivel 3 recupera el daño físico y mágico omitido en un guardado antiguo", () => {
    const game = campaign("archer");
    for (const p of game.players) {
      delete p.progress;
      delete p.stats.physicalDamage;
      delete p.stats.magicDamage;
    }
    const mage = game.players[1];
    game.enemies.push({
      ...prototype.finalBoss,
      x: mage.x + 1,
      y: mage.y,
      hp: 1,
    });
    const first = advance(reload(game));
    const second = resolve(
      first,
      first.activePlayerId,
      { type: "END_TURN" },
      prototype,
      () => 1,
    );
    const next = reload(advance(second, prototype.finalBoss.id));
    for (const player of next.players) {
      expect(player.progress).toEqual({ xp: 125, talents: [] });
      const base = statsAtLevel(player.classId, 3);
      expect(player.stats.physicalDamage).toBe(base.physicalDamage);
      expect(player.stats.magicDamage).toBe(base.magicDamage);
      expect(player.stats.damageMultiplier).toBe(base.damageMultiplier);
    }
  });
  it("admite una partida antigua sin progreso y conserva las identidades al ganar experiencia", () => {
    const game = campaign();
    for (const p of game.players) delete p.progress;
    const restored = reload(game);
    expect(restored.players.map((p) => p.id)).toEqual(
      game.players.map((p) => p.id),
    );
    expect(restored.players.map((p) => p.hp)).toEqual(
      game.players.map((p) => p.hp),
    );
    for (const p of view(restored).players)
      expect(p.progress).toEqual({ xp: 0, level: 1, points: 0, talents: [] });
    for (const p of reload(advance(restored)).players)
      expect(p.progress).toEqual({ xp: 25, talents: [] });
  });
  it("deriva nivel y puntos y conserva las estadísticas y eventos sin aplicar dos veces el talento", () => {
    const game = reload(leveled());
    expect(game.players[0].stats).toEqual(statsAtLevel("paladin", 2));
    expect(view(game).players[0].progress).toEqual({
      xp: 50,
      level: 2,
      points: 1,
      talents: [],
    });
    const talentId = "vigor-sagrado";
    const next = resolve(
      game,
      game.players[0].id,
      { type: "LEARN_TALENT", talentId },
      prototype,
      () => 1,
    );
    const saved = reload(reload(next));
    expect(saved.players[0].progress).toEqual({ xp: 50, talents: [talentId] });
    expect(saved.players[0].hp).toBe(game.players[0].hp + 10);
    expect(saved.players[0].stats.maxHp).toBe(game.players[0].stats.maxHp + 10);
    const projected = view(saved);
    expect(projected.players[0].progress).toEqual({
      xp: 50,
      level: 2,
      points: 0,
      talents: [talentId],
    });
    expect(projected.players[1].progress).toEqual({
      xp: 50,
      level: 2,
      points: 1,
      talents: [],
    });
    const receipt = receiptSchema.parse({
      commandId: randomUUID(),
      revision: saved.revision,
      events: projected.events,
    });
    expect(receipt.events.filter((e) => e.kind === "XP_GAINED")).toHaveLength(
      1,
    );
    expect(receipt.events.filter((e) => e.kind === "LEVEL_UP")).toHaveLength(2);
    expect(
      receipt.events.filter((e) => e.kind === "TALENT_LEARNED"),
    ).toHaveLength(1);
  });
  it.each([
    { xp: -1, talents: [] },
    { xp: 501, talents: [] },
    { xp: 50.5, talents: [] },
    { xp: 50, talents: [], points: 99 },
    { xp: 50, talents: [], level: 6 },
    { xp: 50, talents: ["desconocido"] },
    { xp: 50, talents: ["ascua"] },
    { xp: 50, talents: ["sello-de-luz"] },
    { xp: 50, talents: ["vigor-sagrado", "vigor-sagrado"] },
    { xp: 50, talents: ["vigor-sagrado", "escudo-ferrado"] },
    { xp: 50, talents: ["__proto__"] },
  ])("rechaza progreso incompatible %j", (progress) => {
    const game = leveled();
    Object.assign(game.players[0], { progress });
    expect(() => validateSave(game)).toThrow(
      expect.objectContaining({ code: "INCOMPATIBLE_SAVE" }),
    );
  });
  it("la vista rechaza niveles imposibles, puntos sobrantes y talentos duplicados", () => {
    const projected = view(leveled());
    const player = projected.players[0];
    for (const patch of [
      { level: 7, points: 6 },
      { points: 2 },
      { xp: 501 },
      {
        level: 3,
        xp: 125,
        points: 0,
        talents: ["vigor-sagrado", "vigor-sagrado"],
      },
    ]) {
      const progress = { ...player.progress, ...patch };
      expect(
        gameViewSchema.safeParse({
          ...projected,
          players: [{ ...player, progress }, projected.players[1]],
        }).success,
      ).toBe(false);
    }
  });
  it("el comando admite solo la intención de aprender, sin identidad, puntos ni estadísticas del cliente", () => {
    const action = { type: "LEARN_TALENT", talentId: "vigor-sagrado" };
    const command = { commandId: randomUUID(), expectedRevision: 3, action };
    expect(commandSchema.safeParse(command).success).toBe(true);
    for (const extra of [
      { actorId: randomUUID() },
      { xp: 500 },
      { points: 5 },
      { stats: { maxHp: 500 } },
      { talentId: "" },
    ]) {
      expect(
        commandSchema.safeParse({ ...command, action: { ...action, ...extra } })
          .success,
      ).toBe(false);
    }
  });
});
