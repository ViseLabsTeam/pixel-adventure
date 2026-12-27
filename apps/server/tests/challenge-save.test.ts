import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { prototype } from "@umbral/content/prototype";
import {
  addPlayer,
  createGame,
  enableDungeon,
  resolve,
  type Game,
} from "@umbral/core";
import {
  createCampaignSchema,
  commandSchema,
  gameViewSchema,
  type Challenge,
} from "@umbral/protocol";
import { projectView } from "../src/application/campaigns";
import { validateSave } from "../src/persistence/database";

function lobby(challenge?: Challenge) {
  let g = createGame(randomUUID(), "ABC234", prototype);
  enableDungeon(g, prototype, 1, challenge);
  g = addPlayer(g, randomUUID(), "Ada", "warrior", prototype);
  return addPlayer(g, randomUUID(), "Leo", "archer", prototype);
}
const reload = (game: Game) => validateSave(JSON.parse(JSON.stringify(game)));
const start = (game: Game) =>
  resolve(game, null, { type: "START" }, prototype, () => 1, 1000);
function view(game: Game) {
  return gameViewSchema.parse(
    projectView(
      game,
      {
        campaignId: game.id,
        role: "DISPLAY",
        playerId: null,
        tokenHash: "test",
      },
      [],
      null,
    ),
  );
}
describe("desafío de la expedición", () => {
  it("guarda la formación sorteada sin exponer la semilla ni dejar que la elija el cliente", () => {
    const party = lobby("dificil");
    const encounterSeed = 2 ** 32;
    const active = resolve(party, null, { type: "START" }, prototype, (s) => s);
    Object.assign(active.enemies[0], { x: 3, y: 3, hp: 1 });
    const saved = reload(active);
    expect(saved.dungeon?.encounterSeed).toBe(encounterSeed);
    expect(saved.enemies).toEqual(active.enemies);
    expect(view(saved).dungeon).not.toHaveProperty("encounterSeed");
    expect(
      createCampaignSchema.safeParse({ dungeon: true, encounterSeed }).success,
    ).toBe(false);
    for (const type of ["START", "READY_ROOM", "HOST_DUEL"])
      expect(
        commandSchema.safeParse({
          commandId: randomUUID(),
          expectedRevision: party.revision,
          action: { type, encounterSeed },
        }).success,
      ).toBe(false);
    const incompatible = expect.objectContaining({ code: "INCOMPATIBLE_SAVE" });
    expect(() =>
      reload({ ...party, dungeon: { ...party.dungeon!, encounterSeed } }),
    ).toThrow(incompatible);
    for (const seed of [0, 1.5, encounterSeed + 1, "1", null])
      expect(() =>
        validateSave({
          ...saved,
          dungeon: { ...saved.dungeon, encounterSeed: seed },
        }),
      ).toThrow(incompatible);
    for (const fields of [
      { name: "Impostor" },
      { accuracy: 99 },
      { archetypeId: "selene" },
    ]) {
      const altered = structuredClone(saved);
      Object.assign(altered.enemies[0], fields);
      expect(() => reload(altered)).toThrow(incompatible);
    }
  });
  it("conserva el plazo real del Anfitrión y rechaza pausas incoherentes", () => {
    const original = start(lobby("tontin"));
    const opening = { ...original, trickUntil: 7500, animationUntil: 7500 };
    expect(view(reload(opening)).trickUntil).toBe(7500);
    expect(() => reload({ ...opening, trickUntil: 8500 })).toThrow();
    expect(() =>
      reload({
        ...start(lobby("normal")),
        trickUntil: 7500,
        animationUntil: 7500,
      }),
    ).toThrow();
    const paused = {
      ...original,
      pausedAt: 10000,
      turnRemainingMs: 14000,
      turnDeadlineAt: null,
    };
    expect(view(reload(paused)).paused).toBe(true);
    expect(() => reload({ ...paused, turnDeadlineAt: 24000 })).toThrow();
    expect(() => reload({ ...paused, turnRemainingMs: 0 })).toThrow();
  });
  it.each([
    "historia",
    "normal",
    "dificil",
    "descabellado",
    "hardcore",
    "tontin",
  ] as const)(
    "conserva %s en guardados locales y online sin mostrar refuerzos en el lobby",
    (challenge) => {
      for (const mode of ["LOCAL", "ONLINE"] as const) {
        expect(
          createCampaignSchema.parse({ challenge, mode, dungeon: true }),
        ).toEqual({ challenge, mode, dungeon: true });
        const game = lobby(challenge);
        game.mode = mode;
        const saved = reload(game);
        expect(view(saved).enemies).toEqual(view(lobby("normal")).enemies);
        const playing = start(saved);
        playing.enemies[0].hp -= 1;
        const active = reload(playing);
        expect(view(active).dungeon?.challenge ?? "normal").toBe(challenge);
        expect(active.enemies).toEqual(playing.enemies);
        expect(active.mode).toBe(mode);
      }
    },
  );
  it("rechaza la elección en mapa abierto, desafíos desconocidos y cambios al iniciar", () => {
    expect(createCampaignSchema.safeParse({}).success).toBe(true);
    expect(createCampaignSchema.safeParse({ stage: 2 }).success).toBe(true);
    for (const input of [
      { challenge: "normal" },
      { challenge: "tontin", stage: 2 },
      { challenge: "inexistente", dungeon: true },
      { challenge: "historia", dungeon: true, tactical: true, abyss: true },
      { challenge: null, dungeon: true },
    ])
      expect(createCampaignSchema.safeParse(input).success).toBe(false);
    expect(
      commandSchema.safeParse({
        commandId: randomUUID(),
        expectedRevision: 2,
        action: { type: "START", challenge: "hardcore" },
      }).success,
    ).toBe(false);
  });
  it("conserva las campañas anteriores sin elección, incluidos sus PV parciales", () => {
    const g = start(lobby());
    delete g.dungeon!.challenge;
    g.enemies[0].hp = 1;
    const previous = reload(g);
    expect(previous.enemies).toEqual(g.enemies);
    expect(view(previous).dungeon?.challenge ?? "normal").toBe("normal");
    expect(previous.enemies.map((e) => e.maxHp)).toEqual(
      start(lobby("normal")).enemies.map((e) => e.maxHp),
    );
  });
  it("rechaza desafíos incompatibles, formaciones incompletas y vida máxima alterada", () => {
    const game = start(lobby("hardcore"));
    const reject = (s: unknown) =>
      expect(() => validateSave(s)).toThrow(
        expect.objectContaining({ code: "INCOMPATIBLE_SAVE" }),
      );
    for (const challenge of ["normal", "tontin", "desconocido", undefined])
      reject({ ...game, dungeon: { ...game.dungeon, challenge } });
    const missing = structuredClone(game);
    missing.enemies.pop();
    reject(missing);
    const forged = structuredClone(game);
    forged.enemies.at(-1)!.maxHp++;
    reject(forged);
  });
  it.each(["hardcore", "tontin"] as const)(
    "no admite un guardado activo después de una baja en %s",
    (challenge) => {
      const game = start(lobby(challenge));
      const hero = game.players[0];
      hero.hp = 1;
      hero.effects = [
        { kind: "poison", remaining: 1, sourceId: game.enemies[0].id },
      ];
      const lost = resolve(
        game,
        hero.id,
        { type: "END_TURN" },
        prototype,
        () => 1,
        8000,
      );
      expect(view(reload(lost)).status).toBe("LOST");
      expect(lost.players[1].hp).toBeGreaterThan(0);
      expect(() =>
        reload({
          ...lost,
          status: "ACTIVE",
          activePlayerId: lost.players[1].id,
        }),
      ).toThrow(expect.objectContaining({ code: "INCOMPATIBLE_SAVE" }));
    },
  );
});
