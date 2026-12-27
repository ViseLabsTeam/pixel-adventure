import { actorRecipes, classes } from "@umbral/content";
import { expect, it } from "vitest";
import { webAssets } from "./web-assets";

it("publica retratos y animaciones del catálogo sin duplicados", () => {
  const urls = new Set(webAssets.map((file) => "/assets/" + file));
  expect(urls.size).toBe(webAssets.length);
  for (const hero of Object.values(classes)) {
    expect(urls).toContain(hero.portrait);
    expect(urls).toContain(hero.idlePortrait);
  }
  for (const actor of [
    ...Object.values(actorRecipes.players),
    ...Object.values(actorRecipes.enemies),
  ]) {
    const folder = "/assets/" + actor.folder + "/generated/";
    expect(urls).toContain(folder + "animations.json");
    for (const clip of Object.keys(actor.clips))
      expect(urls).toContain(folder + clip + ".png");
  }
});

it("incluye los recursos de juego sin fuentes de edición ni vistas obsoletas", () => {
  expect(webAssets).toEqual(
    expect.arrayContaining([
      "enemigos/goblin_archer/generated/preview/idleUp.png",
      "enemigos/goblin_archer/generated/projectile.png",
      "mapas/generated/tree-east.png",
      "mapas/generated/umbral-twilight.webp",
      "mapas/generated/moon-sanctuary.png",
      "dados/D6.gif",
      "dados/D20.gif",
      "fuentes/pixel-operator/LICENSE.txt",
    ]),
  );
  for (const file of [
    "mapas/Scene_Overview.png",
    "mapas/collision.json",
    "mapas/generated/trees.json",
    "paladin/caminata_W.gif",
    "manifest.json",
  ])
    expect(webAssets).not.toContain(file);
  expect(webAssets.some((file) => file.startsWith("dados/generated/"))).toBe(
    false,
  );
});
