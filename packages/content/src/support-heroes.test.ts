import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { characters } from "../../../assets/manifest.json";
import { actorRecipes, animationTimings, classes, talentTrees } from "./public";
import { prototype } from "./prototype";

const asset = (path: string) =>
  fileURLToPath(new URL("../../../assets/" + path, import.meta.url));
const frameCounts = {
  idle: 12,
  walk: 12,
  walkUp: 12,
  walkDown: 12,
  basic: 12,
  special: 16,
  ultimate: 24,
};

// Un margen transparente en cada celda evita cortar el gesto al extraerlo.
async function checkFrames(path: string, count: number) {
  const { data, info } = await sharp(asset(path))
    .extractChannel("alpha")
    .raw()
    .toBuffer({ resolveWithObject: true });
  expect(info.width).toBe(16 * 256);
  expect(info.height).toBe(Math.ceil(count / 16) * 256);
  for (let i = 0; i < count; i++) {
    const start = (i % 16) * 256 + Math.floor(i / 16) * 256 * info.width;
    let visible = false;
    for (let y = 0; y < 256; y++) {
      const offset = start + y * info.width;
      const row = data.subarray(offset, offset + 256);
      if (row[0] || row[255] || ((y === 0 || y === 255) && row.some(Boolean)))
        throw Error(`${path}, cuadro ${i} sin margen`);
      visible ||= row.some(Boolean);
    }
    expect(visible, `${path}, cuadro ${i} vacío`).toBe(true);
  }
}

describe.each(["druid", "bard", "necromancer"] as const)(
  "catálogo de %s",
  (id) => {
    const recipe = actorRecipes.players[id];
    const manifest = characters[id];
    const timings = animationTimings[id];

    it("vincula ambos retratos y conserva la duración del reposo en WebP", async () => {
      expect(classes[id].portrait).toBe("/assets/" + manifest.portrait);
      expect(classes[id].idlePortrait).toBe("/assets/" + manifest.idlePortrait);
      const still = await sharp(asset(manifest.portrait)).metadata();
      expect(still).toMatchObject({
        height: 320,
        format: "png",
        hasAlpha: true,
      });
      const idle = await sharp(asset(manifest.idlePortrait), {
        animated: true,
      }).metadata();
      expect(idle).toMatchObject({ pageHeight: 320, format: "webp", loop: 0 });
      expect(idle.pages).toBeGreaterThan(1);
      // El codificador puede combinar cuadros idénticos consecutivos.
      expect(idle.delay?.reduce((sum, ms) => sum + ms, 0)).toBe(timings.idle);
    });

    it("publica los siete clips completos y sincronizados con el juego", async () => {
      expect(manifest.clips).toBe(recipe.folder + "/generated/animations.json");
      const clips = JSON.parse(await readFile(asset(manifest.clips), "utf8"));
      for (const action of Object.keys(
        frameCounts,
      ) as (keyof typeof frameCounts)[]) {
        const clip = clips[action];
        const count = frameCounts[action];
        expect(clip).toMatchObject({ count, duration: timings[action] });
        expect(clip.delays).toHaveLength(count);
        expect(clip.delays.every((ms: number) => ms > 0)).toBe(true);
        expect(
          clip.delays.reduce((sum: number, ms: number) => sum + ms, 0),
        ).toBe(timings[action]);
        await checkFrames(recipe.folder + "/" + recipe.clips[action], count);
      }
    });

    it("ofrece dos ramas de talentos y una mejora defensiva o de apoyo propia", () => {
      const [support, damage] = talentTrees[id];
      expect(support.nodes[2]).toMatchObject(
        id === "necromancer"
          ? { effect: "dodge", value: 1 }
          : {
              effect: "support",
              value: id === "druid" ? 5 : 25,
            },
      );
      expect(damage.nodes.map((node) => node.effect)).toEqual([
        "basic",
        "special",
        "ultimate",
        id === "necromancer"
          ? "spirit"
          : id === "druid"
            ? "special"
            : "secondary",
      ]);
      const ids = [...support.nodes, ...damage.nodes].map((node) => node.id);
      expect(new Set(ids).size).toBe(8);
    });

    it("entrega armas mágicas propias desde el equipo inicial hasta los tres jefes", () => {
      expect(prototype.classes[id].damageType).toBe("magic");
      const start = prototype.starterItems[id].filter(
        (key) => prototype.items[key].slot === "weapon",
      );
      expect(start).toHaveLength(1);
      const rewards = ["legendary", "eclipse", "inferno"].map(
        (key) => prototype.treasureVariants[id + "-set-" + key],
      );
      for (const variants of rewards) {
        expect(variants).toHaveLength(3);
        for (const key of variants)
          expect(prototype.items[key].gear?.rarity).toBe("legendary");
      }
      for (const key of [...start, ...rewards.flat()]) {
        const weapon = prototype.items[key];
        expect(weapon).toMatchObject({ slot: "weapon", allowedClasses: [id] });
        expect(weapon.magicDamage).toBeGreaterThan(0);
        expect(weapon.physicalDamage).toBeUndefined();
      }
    });
  },
);
