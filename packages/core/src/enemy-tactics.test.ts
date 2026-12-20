import { expect, it } from "vitest";
import { prototype } from "@umbral/content/prototype";
import {
  addPlayer,
  createGame,
  enableDungeon,
  resolve,
  supportBonus,
  validateCombat,
  validateStage,
  type Game,
} from "./index";
import type { Challenge } from "./dungeon";
import { applyEffect } from "./status-effects";
import { distance } from "./targeting";

const dice = (n: number) => (n === 20 ? 12 : 1);

it.each([1, 2] as const)(
  "nivel %i recupera las ruletas de seis jugadores y veinte enemigos sin duplicar turnos",
  (stage) => {
    let g = createGame("crowded", "ABC234", prototype);
    enableDungeon(g, prototype, stage, "tontin");
    for (const id of [
      "warrior",
      "mage",
      "paladin",
      "archer",
      "druid",
      "bard",
    ] as const)
      g = addPlayer(g, id, id, id, prototype);
    let now = 1000;
    g = resolve(g, null, { type: "START" }, prototype, dice, now);
    expect(g.enemies).toHaveLength(20);
    const turns = new Set<string>();
    let most = 0;
    for (let i = 0; i < 100 && g.round <= 3; i++) {
      const wheel = g.wheel;
      if (wheel) {
        expect(turns.has(wheel.enemyId)).toBe(false);
        turns.add(wheel.enemyId);
        most = Math.max(most, turns.size);
        now = wheel.startsAt;
      } else {
        turns.clear();
        now += 10000;
      }
      g = resolve(
        structuredClone(g),
        g.activePlayerId,
        wheel ? { type: "STOP_WHEEL" } : { type: "END_TURN" },
        prototype,
        dice,
        now,
      );
      validateStage(g, prototype);
      validateCombat(g, prototype);
    }
    expect(g.round).toBe(4);
    expect(most).toBeGreaterThanOrEqual(3);
  },
);

function room(mode: Challenge = "normal") {
  let g = createGame("tactical", "ABC234", prototype);
  enableDungeon(g, prototype, 1, mode);
  g = addPlayer(g, "mage", "Sol", "mage", prototype);
  g = addPlayer(g, "bard", "Mar", "bard", prototype);
  g = resolve(g, null, { type: "START" }, prototype, dice, 1000);
  g.activePlayerId = "bard";
  Object.assign(g.players[0], { x: 2, y: 3 });
  Object.assign(g.players[1], { x: 0, y: 6 });
  for (const e of g.enemies) e.hp = 0;
  return g;
}
function place(g: Game, kind: string, x: number, y: number) {
  const e = g.enemies.find((unit) => unit.archetypeId === kind && !unit.hp)!;
  return Object.assign(e, { x, y, hp: e.maxHp });
}
const end = (g: Game) =>
  resolve(g, "bard", { type: "END_TURN" }, prototype, dice, 2000);
function miss(g: Game) {
  return resolve(
    g,
    g.wheel!.playerId,
    { type: "STOP_WHEEL" },
    prototype,
    dice,
    g.wheel!.endsAt,
  );
}

it("el tanque corta el paso y el pícaro prefiere la pinza a un ataque lateral equivalente", () => {
  const shield = room();
  const tank = place(shield, "sentinel", 3, 2);
  expect(end(shield).enemies.find((e) => e.id === tank.id)).toMatchObject({
    x: 3,
    y: 3,
  });
  const g = room();
  const rogue = place(g, "goblin", 3, 2);
  place(g, "sentinel", 1, 3);
  const pending = end(g);
  expect(pending.enemies[0]).toMatchObject({ x: 3, y: 3 });
  const hit = miss(pending).events.find(
    (e) => e.kind === "ENEMY" && e.actorId === rogue.id,
  )!;
  expect(hit.text).toContain("Flanqueo +2");
  g.enemies.find((e) => e.archetypeId === "sentinel")!.hp = 0;
  const solo = miss(end(g)).events.find((e) => e.kind === "ENEMY")!;
  expect(solo.amount! + 2).toBe(hit.amount);
});

it.each(["goblin-archer", "wisp"])(
  "%s retrocede sin perder el disparo y respeta las raíces",
  (kind) => {
    const g = room();
    const unit = place(g, kind, 3, 3);
    const next = end(g);
    expect(next.wheel?.enemyId).toBe(unit.id);
    expect(
      distance(next.enemies.find((e) => e.id === unit.id)!, next.players[0]),
    ).toBe(2);
    applyEffect(unit, "root", "mage");
    expect(end(g).enemies.find((e) => e.id === unit.id)).toMatchObject({
      x: 3,
      y: 3,
    });
  },
);

it("prioriza al herido en Difícil, pero conserva el objetivo provocado", () => {
  const g = room();
  const archer = place(g, "goblin-archer", 5, 3);
  Object.assign(g.players[1], { x: 5, y: 6, hp: 10 });
  expect(end(g).wheel?.playerId).toBe("mage");
  g.dungeon!.challenge = "dificil";
  expect(end(g).wheel?.playerId).toBe("bard");
  applyEffect(archer, "taunt", "mage");
  expect(end(g).wheel?.playerId).toBe("mage");
});

it("en dificultad alta evita la fisura si también puede atacar por el costado", () => {
  const g = room("descabellado");
  const tank = place(g, "sentinel", 3, 2);
  g.fissure = { sourceId: "mage", cells: [{ x: 3, y: 3 }], remaining: 1 };
  const next = end(g);
  expect(next.wheel?.enemyId).toBe(tank.id);
  expect(next.enemies.find((e) => e.id === tank.id)).toMatchObject({
    x: 2,
    y: 2,
    hp: tank.hp,
  });
});

it.each([
  ["normal", 1],
  ["dificil", 2],
  ["descabellado", 3],
  ["hardcore", 3],
  ["tontin", 4],
] as const)(
  "apoyo en %s potencia una vez y se interrumpe al aturdir antes de la tanda",
  (mode, bonus) => {
    const g = room(mode);
    const rogue = place(g, "goblin", 3, 3);
    const support = place(g, "wisp", 6, 3);
    expect(supportBonus(g, rogue)).toBe(bonus);
    expect(supportBonus(g, support)).toBe(0);
    const pending = end(g);
    const result = miss(structuredClone(pending));
    const attack = result.events.filter(
      (e) => e.kind === "ENEMY" && e.actorId === rogue.id,
    );
    expect(attack).toHaveLength(1);
    expect(attack[0].text).toContain("Apoyo +" + bonus);
    applyEffect(support, "stun", "mage");
    expect(supportBonus(g, rogue)).toBe(0);
    const unbuffed = miss(end(g)).events.find((e) => e.kind === "ENEMY")!;
    expect(unbuffed.amount! + bonus).toBe(attack[0].amount);
  },
);

it("los apoyos no se suman, no atraviesan muros ni se activan en una sala vieja", () => {
  const g = room();
  const tank = place(g, "sentinel", 3, 3);
  const mage = place(g, "wisp", 6, 3);
  g.enemies.push({ ...mage, id: "other", x: 5, y: 4 });
  expect(supportBonus(g, tank)).toBe(1);
  g.map.walls.push({ x: 4, y: 3 }, { x: 4, y: 4 });
  expect(supportBonus(g, tank)).toBe(0);
  g.map.walls = [];
  delete g.dungeon!.formation;
  expect(supportBonus(g, tank)).toBe(0);
});
