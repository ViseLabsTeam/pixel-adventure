import { describe, expect, it } from "vitest";
import plan from "../moon-sanctuary.json";
import { prototype } from "./prototype";
import { isMoonId, moonEnemies, moonSanctuary, moonSkills } from "./public";

describe("catálogo de enemigos del santuario", () => {
  it("usa ubicaciones únicas y transitables, sin ocupar la entrada ni los destinos", () => {
    const { map, enemies } = prototype.sanctuary;
    expect(enemies).toEqual(moonEnemies);
    expect(map.terrain).toEqual(moonSanctuary.terrain);
    expect(map.spawns).toEqual(moonSanctuary.spawns);
    const occupied = new Set(
      [...map.spawns, moonSanctuary.exit, moonSanctuary.fountain].map(
        ({ x, y }) => x + "," + y,
      ),
    );
    const ids = new Set<string>();
    for (const enemy of enemies) {
      const { x, y, id, archetypeId } = enemy;
      expect(map.terrain[y]?.[x]).toBe("1");
      expect(occupied.has(x + "," + y)).toBe(false);
      expect(ids.has(id)).toBe(false);
      expect(isMoonId(archetypeId)).toBe(true);
      expect(moonSkills[archetypeId].trim()).not.toBe("");
      expect(enemy.hp).toBe(enemy.maxHp);
      expect(enemy.hp).toBeGreaterThan(0);
      occupied.add(x + "," + y);
      ids.add(id);
    }
    expect(new Set(enemies.map((e) => e.archetypeId))).toEqual(
      new Set([
        "selene",
        "cursed-willow",
        "abyss-siren",
        "crystal-guardian",
        "moon-specter",
      ]),
    );
    expect(enemies.filter((e) => e.archetypeId === "selene")).toHaveLength(1);
    expect(isMoonId("__proto__")).toBe(false);
    expect(isMoonId("toString")).toBe(false);
  });
  it("el agua corta el paso y solo fuente y obeliscos bloquean la línea de tiro", () => {
    const { map } = prototype.sanctuary;
    const expected = plan.grid.flatMap((row, y) =>
      Array.from(row).flatMap((cell, x) =>
        ["o", "#"].includes(cell) ? [{ x, y }] : [],
      ),
    );
    const key = ({ x, y }: { x: number; y: number }) => y * map.width + x;
    expect(map.walls.map(key).sort()).toEqual(expected.map(key).sort());
    for (const { x, y } of map.walls) expect(map.terrain[y][x]).toBe("0");
  });
});
