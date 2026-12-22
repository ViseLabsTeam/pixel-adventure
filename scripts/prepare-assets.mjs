import sharp from "sharp";
import { mkdir, readFile, writeFile } from "node:fs/promises";
const recipes = JSON.parse(
  await readFile("packages/content/actor-recipes.json", "utf8"),
);
const manifest = {};
const generators = {
  druid: async () => (await import("./prepare-druid.mjs")).prepareDruid(),
  bard: async () => (await import("./prepare-bard.mjs")).prepareBard(),
  necromancer: async () =>
    (await import("./prepare-necromancer.mjs")).prepareNecromancer(),
};
for (const [id, { folder, portraitSource, clips }] of Object.entries(
  recipes.players,
)) {
  const directory = `assets/${folder}/generated`;
  await mkdir(directory, { recursive: true });
  if (recipes.players[id].generated) {
    await generators[id]();
    manifest[id] = {
      source:
        id === "druid"
          ? "druida/Elyra_D_derecha.gif"
          : id === "necromancer"
            ? "nigromante/source.png"
            : "scripts/prepare-bard.mjs",
      portrait: folder + "/generated/portrait.png",
      idlePortrait: folder + "/generated/idle-portrait.webp",
      animation: "spritesheet-demo",
      clips: folder + "/generated/animations.json",
    };
    continue;
  }
  await sharp(`assets/${folder}/${portraitSource}`, { page: 0 })
    .trim({ background: "#00000000" })
    .resize({ height: 320, kernel: "nearest" })
    .png()
    .toFile(`${directory}/portrait.png`);
  if (clips.idle) {
    const source = `assets/${folder}/${clips.idle}`;
    const dimensions = await sharp(source).metadata();
    const first = await sharp(source, { page: 0 })
      .trim({ background: "#00000000" })
      .toBuffer({ resolveWithObject: true });
    const margin = 24;
    const left = Math.max(0, -(first.info.trimOffsetLeft ?? 0) - margin);
    const top = Math.max(0, -(first.info.trimOffsetTop ?? 0) - margin);
    const width = Math.min(
      dimensions.width - left,
      first.info.width + margin * 2,
    );
    const height = Math.min(
      (dimensions.pageHeight ?? dimensions.height) - top,
      first.info.height + margin * 2,
    );
    await sharp(source, { animated: true })
      .extract({ left, top, width, height })
      .resize({ height: 320, kernel: "nearest" })
      .webp({ quality: 82, effort: 4, loop: 0 })
      .toFile(`${directory}/idle-portrait.webp`);
  }
  manifest[id] = {
    source: `${folder}/${portraitSource}`,
    portrait: `${folder}/generated/portrait.png`,
    idlePortrait: clips.idle ? `${folder}/generated/idle-portrait.webp` : null,
    animation: "spritesheet-demo",
    clips: `${folder}/generated/animations.json`,
  };
}
const enemies = {};
for (const [id, { folder, portraitSource, clips }] of Object.entries(
  recipes.enemies,
)) {
  const directory = `assets/${folder}/generated`;
  await mkdir(directory, { recursive: true });
  await sharp(`assets/${folder}/${portraitSource}`, { page: 0 })
    .trim({ background: "#00000000" })
    .resize({ height: 160, kernel: "nearest" })
    .png()
    .toFile(`${directory}/portrait.png`);
  const projectile = recipes.enemies[id].projectile;
  if (projectile) {
    // Recentrar cada flecha y destello. La sombra del GIF queda bajo y=220.
    const source = `${folder}/${projectile}`;
    const frames = [];
    for (let page = 0; page < 6; page++) {
      const cropped = await sharp(`assets/${source}`, { page })
        .extract({ left: 0, top: 0, width: 320, height: 220 })
        .png()
        .toBuffer();
      const { data, info } = await sharp(cropped)
        .trim({ background: "#00000000" })
        .png()
        .toBuffer({ resolveWithObject: true });
      frames.push({
        input: data,
        left: page * 100 + Math.floor((100 - info.width) / 2),
        top: Math.floor((100 - info.height) / 2),
      });
    }
    await sharp({
      create: { width: 600, height: 100, channels: 4, background: "#00000000" },
    })
      .composite(frames)
      .png()
      .toFile(`${directory}/projectile.png`);
  }
  enemies[id] = {
    ...(projectile && {
      projectile: `${folder}/generated/projectile.png`,
      projectileSource: `${folder}/${projectile}`,
    }),
    source: `${folder}/${portraitSource}`,
    attackSource: clips.basic ? `${folder}/${clips.basic}` : null,
    portrait: `${folder}/generated/portrait.png`,
    clips: `${folder}/generated/animations.json`,
  };
}
await mkdir("assets/mapas/generated", { recursive: true });
await sharp("assets/mapas/Scene_Overview.png")
  .webp({ quality: 90 })
  .toFile("assets/mapas/generated/courtyard.webp");
await sharp("assets/mapas/treasury.png")
  .webp({ quality: 94 })
  .toFile("assets/mapas/generated/treasury.webp");
await sharp("assets/mapas/umbral-twilight.png")
  .webp({ quality: 92 })
  .toFile("assets/mapas/generated/umbral-twilight.webp");
await writeFile(
  "assets/manifest.json",
  JSON.stringify(
    {
      version: 1,
      fonts: {
        ui: {
          regular: "fuentes/pixel-operator/PixelOperator.ttf",
          bold: "fuentes/pixel-operator/PixelOperator-Bold.ttf",
          license: "fuentes/pixel-operator/LICENSE.txt",
        },
      },
      dice: {
        d6: {
          source: "dados/D6.gif",
          preview: "dados/generated/d6.png",
        },
        d20: {
          source: "dados/D20.gif",
          preview: "dados/generated/d20.png",
        },
        timings: "dados/generated/manifest.json",
      },
      characters: manifest,
      enemies,
      map: "mapas/generated/courtyard.webp",
      treasury: "mapas/generated/treasury.webp",
      titleScreen: "mapas/generated/umbral-twilight.webp",
    },
    null,
    2,
  ) + "\n",
);
console.log(
  "Retratos y escenario derivados preparados; originales conservados.",
);

await import("./prepare-animations.mjs");
await import("./prepare-archer-preview.mjs");
await import("./prepare-dice.mjs");
await import("./prepare-terrain.mjs");
await import("./prepare-map.mjs");
await import("./prepare-sanctuary.mjs");
