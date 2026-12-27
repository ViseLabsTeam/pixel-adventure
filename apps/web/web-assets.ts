import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import { extname, join, posix } from "node:path";
import type { Plugin } from "vite";
import manifest from "../../assets/manifest.json" with { type: "json" };
import trees from "../../assets/mapas/generated/trees.json" with { type: "json" };

const root = join(import.meta.dirname, "../../assets");
const types: Record<string, string> = {
  ".gif": "image/gif",
  ".json": "application/json",
  ".png": "image/png",
  ".ttf": "font/ttf",
  ".txt": "text/plain",
  ".webp": "image/webp",
};

function assetPath(file: string) {
  if (
    !/^(?:[\w-]+\/)+[\w-]+\.[a-z0-9]+$/i.test(file) ||
    !types[extname(file).toLowerCase()]
  )
    throw new Error(`Ruta de recurso inválida: ${file}`);
  return join(root, file);
}

function animations(file: string) {
  const clips = JSON.parse(readFileSync(assetPath(file), "utf8"));
  const folder = posix.dirname(file);
  return [file, ...Object.keys(clips).map((name) => `${folder}/${name}.png`)];
}

// Solo rutas que el cliente pide directamente. Vite empaqueta los WAV importados.
export const webAssets = [
  ...Object.values(manifest.characters).flatMap((hero) => [
    hero.portrait,
    hero.idlePortrait,
    ...animations(hero.clips),
  ]),
  ...Object.values(manifest.enemies).flatMap((enemy) => [
    enemy.portrait,
    ...animations(enemy.clips),
    ...("projectile" in enemy ? [enemy.projectile] : []),
  ]),
  ...animations("enemigos/goblin_archer/generated/preview/animations.json"),
  manifest.map,
  manifest.titleScreen,
  manifest.treasury,
  "mapas/generated/moon-sanctuary.png",
  ...trees.map((tree) => tree.image),
  "maestro/maestro.PNG",
  "maestro/maestro2.PNG",
  "maestro/maestro_de_seremonias.png",
  manifest.dice.d6.source,
  manifest.dice.d20.source,
  ...Object.values(manifest.fonts.ui),
];

// El editor de colisiones solo se sirve en desarrollo.
const devAssets = new Map(
  [
    ...webAssets,
    "mapas/Scene_Overview.png",
    "mapas/collision.json",
    "mapas/generated/trees.json",
  ].map((file) => ["/" + file, assetPath(file)]),
);

export async function serveWebAsset(req: IncomingMessage, res: ServerResponse) {
  const path = devAssets.get((req.url ?? "").split("?", 1)[0]);
  if (!path) {
    res.statusCode = 404;
    return res.end();
  }
  try {
    const data = await readFile(path);
    res.setHeader("Content-Type", types[extname(path).toLowerCase()]);
    res.end(data);
  } catch {
    res.statusCode = 404;
    res.end();
  }
}

export const centralAssets: Plugin = {
  name: "central-assets",
  configureServer(server) {
    server.middlewares.use("/assets", serveWebAsset);
  },
  async generateBundle() {
    for (const file of webAssets) {
      this.emitFile({
        type: "asset",
        fileName: "assets/" + file,
        source: await readFile(assetPath(file)),
      });
    }
  },
};
