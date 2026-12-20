import { describe, expect, it } from "vitest";
import { prototype } from "@umbral/content/prototype";
import {
  addPlayer,
  createGame,
  enableDungeon,
  resolve,
  validateCombat,
  validateStage,
  type Action,
  type Game,
} from "./index";
import { clearRoom } from "./dungeon";
import { assignBossVariant } from "./boss-variants";
import { resolveHazards, tacticalDamage } from "./dungeon-tactics";

const step = (game: Game, action: Action, id: string | null = null, face = 1) =>
  resolve(
    game,
    id,
    action,
    prototype,
    (sides) => (sides === 3 ? face : 1),
    game.wheel?.endsAt ?? 1000,
  );

function roomOne() {
  let g = createGame("boss-variant", "ABC234", prototype);
  enableDungeon(g, prototype, 1);
  g.tactical = true;
  for (const id of ["warrior", "mage"] as const)
    g = addPlayer(g, id, id, id, prototype);
  return step(g, { type: "START" });
}

function nextRoom(g: Game, face: number) {
  for (const e of g.enemies) e.hp = 0;
  clearRoom(g);
  delete g.plan;
  for (const p of g.players) {
    if (!p.inventory.includes(null))
      g = step(g, { type: "DISCARD_ITEM", itemId: p.inventory[0]! }, p.id);
    g = step(g, { type: "OPEN_TREASURE", potion: null }, p.id);
    g = step(g, { type: "READY_ROOM" }, p.id, face);
  }
  return g;
}
function throne(face: number) {
  return nextRoom(nextRoom(roomOne(), face), face);
}

describe("variantes del jefe", () => {
  it("cada jefe, incluido el Anfitrión, recibe su propia variante", () => {
    let g = roomOne();
    for (const face of [1, 2, 3]) {
      g = nextRoom(nextRoom(g, face), face);
      expect(g.stage).toBe(face);
      expect(g.dungeon?.variant).toBe(["veil", "ruin", "fury"][face - 1]);
      g = nextRoom(g, face);
      expect(g.dungeon?.variant).toBeUndefined();
    }
    expect(g.status).toBe("WON");
    const duel = step(g, { type: "HOST_DUEL" }, null, 2);
    expect(duel.dungeon).toMatchObject({ finale: true, variant: "ruin" });
    expect(duel.events.at(-1)).toMatchObject({
      kind: "BOSS_VARIANT",
      actorId: "host",
    });
    validateStage(duel, prototype);
    validateCombat(duel, prototype);
  });
  it.each([
    [1, "veil"],
    [2, "ruin"],
    [3, "fury"],
  ] as const)("persiste la cara %i y la descarta al salir", (face, variant) => {
    const saved = JSON.parse(JSON.stringify(throne(face))) as Game;
    expect(saved.dungeon?.variant).toBe(variant);
    expect(saved.events.filter((e) => e.kind === "BOSS_VARIANT")).toHaveLength(
      1,
    );
    validateCombat(saved, prototype);
    validateStage(saved, prototype);
    const noRoll = () => {
      throw new Error("tirada repetida");
    };
    assignBossVariant(saved, noRoll);
    const old = structuredClone(saved);
    delete old.dungeon!.variant;
    validateStage(old, prototype);
    expect(
      step(old, { type: "ADVANCE_PLAN" }).dungeon?.variant,
    ).toBeUndefined();
    const next = nextRoom(saved, face);
    expect(next.stage).toBe(2);
    expect(next.dungeon?.variant).toBeUndefined();
    validateStage(next, prototype);
  });
  it("rechaza una tirada o guardado imposible y respeta el laboratorio y las salas clásicas", () => {
    const first = roomOne();
    first.dungeon!.variant = "veil";
    expect(() => validateStage(first, prototype)).toThrow();
    const g = throne(1);
    Object.assign(g.dungeon!, { variant: "unknown" });
    expect(() => validateStage(g, prototype)).toThrow();
    delete g.dungeon!.variant;
    for (const face of [0, 4, 1.5]) {
      expect(() => assignBossVariant(g, () => face)).toThrow(/tirada/);
      expect(g.dungeon?.variant).toBeUndefined();
    }
    const noRoll = () => {
      throw new Error("tirada inesperada");
    };
    g.labDamage = [];
    assignBossVariant(g, noRoll);
    delete g.labDamage;
    delete g.tactical;
    assignBossVariant(g, noRoll);
  });
  it("el velo reduce sólo habilidades distantes contra el jefe", () => {
    const g = throne(1);
    const [boss, guard] = g.enemies;
    const p = g.players[1];
    const compare = (e: typeof boss, range: number) => {
      Object.assign(p, { x: e.x - range, y: e.y });
      const protectedHit = tacticalDamage(g, p, e, "basic");
      delete g.dungeon!.variant;
      const baseline = tacticalDamage(g, p, e, "basic");
      g.dungeon!.variant = "veil";
      return baseline - protectedHit;
    };
    expect(compare(boss, 2)).toBe(3);
    expect(compare(boss, 1)).toBe(0);
    expect(compare(guard, 2)).toBe(0);
  });
  it("la runa aumenta las marcas en ambas fases del jefe", () => {
    const g = throne(2);
    const [boss] = g.enemies;
    for (const e of g.enemies.slice(1)) e.hp = 0;
    const p = g.players[0];
    Object.assign(p, { x: boss.x - 1, y: boss.y });
    const before = p.hp;
    resolveHazards(g);
    expect(before - p.hp).toBe(7);
    boss.hp = 1;
    resolveHazards(g);
    expect(before - p.hp).toBe(15);
  });
  it("la furia sólo eleva el mínimo del golpe fuerte al fallar la esquiva", () => {
    const duel = (face: number, second: boolean) => {
      let g = throne(face);
      const boss = g.enemies[0];
      for (const e of g.enemies.slice(1)) e.hp = 0;
      Object.assign(boss, { x: 2, y: 3 });
      if (second) boss.hp = Math.floor(boss.maxHp / 2);
      g.players[1].hp = 0;
      g = step(g, { type: "ADVANCE_PLAN" });
      g = step(g, { type: "PLAN_ATTACK", order: { kind: "pass" } }, "warrior");
      g = step(g, { type: "ADVANCE_PLAN" });
      expect(g.wheel?.kind).toBe("dodge");
      const next = step(g, { type: "STOP_WHEEL" }, g.wheel!.playerId);
      return next.events.find(
        (e) => e.kind === "ENEMY" && e.actorId === boss.id,
      )?.amount;
    };
    expect(duel(3, false)).toBe(duel(1, false));
    expect(duel(3, true)).toBe(9);
    expect(duel(1, true)).toBe(6);
  });
});
