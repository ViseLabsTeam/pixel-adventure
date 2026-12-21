import { describe, expect, it, vi } from "vitest";
import { prototype } from "@umbral/content/prototype";
import {
  addPlayer,
  createGame,
  enableDungeon,
  resolve,
  type Action,
  type ClassId,
  type Game,
} from "./index";
import { damagePlayer } from "./combat";
import { applyEffect } from "./status-effects";
import { assignElite } from "./elites";

function fight(classes: ClassId[] = ["warrior", "mage"], roll = 1) {
  let g = createGame("test", "ABC234", prototype);
  enableDungeon(g, prototype, 1);
  for (const id of classes) g = addPlayer(g, id, id, id, prototype);
  // Comparar los rasgos de élite sobre una misma formación.
  g = resolve(
    g,
    null,
    { type: "START" },
    prototype,
    (sides) => (sides === 2 ** 32 ? 1 : roll),
    1000,
  );
  for (const p of g.players) p.resource = prototype.resource.max;
  Object.assign(g.enemies[0], { x: 2, y: 3 });
  Object.assign(g.enemies[1], { x: 3, y: 3 });
  for (const enemy of g.enemies.slice(2)) enemy.hp = 0;
  return g;
}
function act(g: Game, action: Action) {
  return resolve(g, g.activePlayerId, action, prototype, (sides) =>
    sides === 20 ? 15 : 1,
  );
}
function strike(
  g: Game,
  ability: "basic" | "special" = "basic",
  id = g.enemies[0].id,
) {
  const a = act(g, { type: "ATTACK", targetId: id, ability });
  return act(a, { type: "ROLL_ATTACK_D6" });
}
const end = (g: Game) => act(g, { type: "END_TURN" });
const events = (g: Game, kind: string) =>
  g.events.filter((e) => e.kind === kind);

describe("rasgos de la expedición", () => {
  it("sortea sobre la formación de la sala y nunca sobre un jefe", () => {
    const kinds = new Set(
      Array.from(
        { length: 5 },
        (_, i) => fight(undefined, i + 2).enemies[0].elite,
      ),
    );
    expect(kinds).toEqual(
      new Set(["vampiric", "berserker", "necromancer", "armored", "explosive"]),
    );
    const g = fight();
    for (const archetypeId of ["final-boss", "selene", "varkhul", "host"]) {
      g.enemies = [{ ...g.enemies[0], archetypeId }];
      const dice = vi.fn(() => 2);
      assignElite(g, dice);
      expect(dice).not.toHaveBeenCalled();
      expect(g.enemies[0].elite).toBeUndefined();
    }
    expect(() => fight(undefined, 0)).toThrow();
  });

  it("distingue la armadura de la resistencia mágica", () => {
    function hit(hero: ClassId, roll: number) {
      const g = fight([hero, "bard"], roll);
      return events(strike(g), "ATTACK")[0].amount!;
    }
    expect(hit("warrior", 1) - hit("warrior", 5)).toBe(4);
    expect(hit("mage", 1)).toBe(hit("mage", 5));
  });
  it("absorbe vida real y aumenta el daño de un berserker herido", () => {
    function enemyHit(roll: number) {
      const g = fight(undefined, roll);
      g.enemies[0].hp = 1;
      g.enemies[1].hp = 0;
      g.activePlayerId = g.players[1].id;
      return end(g);
    }
    const normal = enemyHit(1);
    const vampire = enemyHit(2);
    const rage = enemyHit(4);
    const hit = events(normal, "ENEMY")[0].amount!;
    expect(hit).toBeGreaterThan(0);
    expect(vampire.enemies[0].hp).toBe(1 + Math.ceil(hit / 2));
    expect(events(rage, "ENEMY")[0].amount).toBe(hit + 6);
  });
  it.each(["normal", "hardcore", "tontin"] as const)(
    "la explosión final puede derrotar al equipo en %s",
    (challenge) => {
      const g = fight(undefined, 3);
      g.dungeon!.challenge = challenge;
      g.enemies[0].hp = 1;
      g.enemies[1].hp = 0;
      g.players[0].hp = 5;
      if (challenge === "normal") {
        Object.assign(g.players[1], { x: 2, y: 2, hp: 5 });
      }
      const result = strike(g);
      expect(result.status).toBe("LOST");
      expect(result.activePlayerId).toBeNull();
      expect(result.dungeon!.treasure).toBe(false);
      expect(events(result, "DETONATE")).toHaveLength(1);
      expect(events(result, "XP_GAINED")).toHaveLength(0);
      expect(events(result, "LOST")).toHaveLength(1);
      expect(result.wheel).toBeUndefined();
    },
  );
  it("pasa el turno del atacante caído y no repite el estallido al cerrar la ronda", () => {
    const g = fight(undefined, 3);
    g.enemies[0].hp = 1;
    g.players[0].hp = 1;
    const after = strike(g);
    expect(after.activePlayerId).toBe("mage");
    expect(events(end(after), "DETONATE")).toHaveLength(1);
  });
  it("resuelve el daño periódico explosivo antes de que ataque el siguiente enemigo", () => {
    const g = fight(undefined, 3);
    g.dungeon!.challenge = "hardcore";
    g.enemies[0].hp = 1;
    applyEffect(g.enemies[0], "burn", "mage");
    g.players[0].hp = 6;
    const after = end(end(g));
    expect(after.status).toBe("LOST");
    expect(events(after, "DETONATE")).toHaveLength(1);
    expect(events(after, "ENEMY")).toHaveLength(0);
  });
  it("reutiliza una única baja sin duplicar experiencia, monedas ni bajas", () => {
    const g = fight(undefined, 11);
    g.enemies[0].hp = 1;
    const killed = strike(g);
    const raised = end(end(killed));
    expect(events(raised, "RAISE_MINION")).toHaveLength(1);
    expect(raised.enemies[0].hp).toBe(Math.ceil(g.enemies[0].maxHp / 3));
    expect(raised.enemies[0].revived).toBe(true);
    const again = end(end(strike(raised)));
    expect(again.enemies[0].hp).toBe(0);
    expect(again.players[0].battleStats!.kills).toBe(1);
    expect(again.players[0].coins).toEqual(g.players[0].coins);
    expect(events(again, "XP_GAINED")).toHaveLength(0);
    expect(events(again, "RAISE_MINION")).toHaveLength(1);
  });
});

describe("sinergias de pareja", () => {
  it("rompe hielo con un golpe letal y alcanza a los enemigos vecinos", () => {
    const g = fight();
    applyEffect(g.enemies[0], "freeze", "mage");
    g.enemies[0].hp = 1;
    const after = strike(g);
    expect(events(after, "COMBO_ICE")).toHaveLength(1);
    expect(after.enemies[1].hp).toBe(g.enemies[1].hp - 6);
  });
  it("la flecha cruza raíces incluso al matar y se detiene ante paredes", () => {
    const g = fight(["archer", "druid"]);
    applyEffect(g.enemies[0], "root", "druid");
    g.enemies[0].hp = 1;
    g.enemies[1].x = 4;
    const after = strike(g, "special");
    expect(events(after, "COMBO_PIERCE")).toHaveLength(1);
    expect(after.enemies[1].hp).toBeLessThan(g.enemies[1].hp);
    g.map.walls.push({ x: 3, y: 3 });
    expect(strike(g).enemies[1].hp).toBe(g.enemies[1].hp);
    delete g.enemies[0].effects;
    expect(events(strike(g), "COMBO_PIERCE")).toHaveLength(0);
  });
  it("si la Druida juega después de la Arquera conserva las raíces hasta su turno", () => {
    const g = fight(["archer", "druid"]);
    g.enemies[1].hp = 0;
    applyEffect(g.enemies[0], "root", "druid");
    g.activePlayerId = "druid";
    const after = end(g);
    expect(events(strike(after), "COMBO_PIERCE")).toHaveLength(1);
    expect(
      end(after).enemies[0].effects?.some((e) => e.kind === "root"),
    ).toBeFalsy();
  });
  it("el escudo colectivo absorbe daño una vez y respeta al Paladín caído", () => {
    const g = fight(["bard", "paladin", "mage"]);
    const after = strike(g, "special");
    expect(events(after, "COMBO_MELODY")).toHaveLength(1);
    expect(after.players.map((p) => p.comboShield)).toEqual([8, 8, 8]);
    expect(damagePlayer(after.players[2], 6)).toBe(0);
    expect(damagePlayer(after.players[2], 6)).toBe(4);
    expect(after.players[2].battleStats!.damageTaken).toBe(4);
    expect(after.players[2].comboShield).toBeUndefined();
    g.players[1].hp = 0;
    expect(events(strike(g, "special"), "COMBO_MELODY")).toHaveLength(0);
  });
});
