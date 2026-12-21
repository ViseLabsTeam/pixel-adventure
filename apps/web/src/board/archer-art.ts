import type Phaser from "phaser";
import { addPoseAtlas, type Clip } from "./pose-atlas";
import { actorRecipes } from "@umbral/content";
import { drawArcherPose } from "../animation/archer-pose";

export const archerId = "goblin-archer";
const recipe = actorRecipes.enemies[archerId];
const verticalIdles = ["idleUp", "idleDown"];
const actions = [...Object.keys(recipe.clips), ...verticalIdles];

export function archerIdle(action: string) {
  if (["idleUp", "walkUp", "basicUp"].includes(action)) return "idleUp";
  if (["idleDown", "walkDown", "basicDown"].includes(action)) return "idleDown";
  return "idle";
}

export function preloadArcher(scene: Phaser.Scene) {
  const base = "/assets/" + recipe.folder + "/generated/";
  scene.load.json(archerId + "-vertical", base + "preview/animations.json");
  for (const action of actions) {
    const folder = verticalIdles.includes(action) ? "preview/" : "";
    scene.load.image(
      archerId + "-source-" + action,
      base + folder + action + ".png",
    );
  }
}

// Un único atlas por acción compartido entre las instancias del enemigo.
export function prepareArcher(scene: Phaser.Scene) {
  const timing = {
    ...scene.cache.json.get(archerId + "-clips"),
    ...scene.cache.json.get(archerId + "-vertical"),
  };
  const clips: Record<string, Clip> = {};
  for (const action of actions) {
    const delays: unknown = timing[action]?.delays;
    const count = action.startsWith("idle")
      ? 4
      : action.startsWith("walk")
        ? 6
        : 7;
    const source = archerId + "-source-" + action;
    if (
      !Array.isArray(delays) ||
      delays.length !== count ||
      !delays.every((ms) => Number.isFinite(ms) && ms > 0) ||
      !scene.textures.exists(source)
    )
      continue;
    const sheet = scene.textures.get(source).getSourceImage();
    if (
      !(
        sheet instanceof HTMLImageElement || sheet instanceof HTMLCanvasElement
      ) ||
      sheet.width < 256 * count ||
      sheet.height !== 256
    )
      continue;
    addPoseAtlas(
      scene,
      clips,
      archerId,
      action,
      delays,
      (ctx, ms) => drawArcherPose(ctx, { sheet, action, delays }, ms),
      // En la primera pose la punta llega 94 px por encima del centro.
      action === "basicUp" ? 192 : undefined,
    );
  }
  return clips;
}
