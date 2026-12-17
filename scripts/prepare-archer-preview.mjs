import sharp from "sharp";
import { mkdir, writeFile } from "node:fs/promises";

// Reposos compartidos por el visor y el tablero, sin afectar tiempos de combate.
const folder = "assets/enemigos/goblin_archer";
const dir = folder + "/generated/preview";
await mkdir(dir, { recursive: true });
const clips = {};
for (const [action, direction] of [
  ["idleUp", "north"],
  ["idleDown", "south"],
]) {
  const source = `64x64 Goblin Archer Bow_idle_${direction}.gif`;
  const path = folder + "/" + source;
  const {
    pages,
    delay: delays,
    width,
    pageHeight,
  } = await sharp(path, { animated: true }).metadata();
  if (
    width !== 320 ||
    pageHeight !== 320 ||
    pages !== 4 ||
    delays?.length !== pages
  )
    throw new Error("Formato de reposo inesperado: " + source);
  const { info } = await sharp(path, { page: 0 })
    .trim({ background: "#00000000" })
    .png()
    .toBuffer({ resolveWithObject: true });
  const frames = await Promise.all(
    delays.map(async (_, page) => ({
      input: await sharp(path, { page })
        .resize(256, 256, { kernel: "nearest" })
        .png()
        .toBuffer(),
      left: page * 256,
      top: 0,
    })),
  );
  await sharp({
    create: {
      width: pages * 256,
      height: 256,
      channels: 4,
      background: "#00000000",
    },
  })
    .composite(frames)
    .png()
    .toFile(dir + "/" + action + ".png");
  clips[action] = {
    source,
    delays,
    duration: delays.reduce((a, b) => a + b, 0),
    originX: (-info.trimOffsetLeft + info.width / 2) / width,
    originY: (-info.trimOffsetTop + info.height) / pageHeight,
    scale: 84 / ((info.height * 256) / width),
  };
}
await writeFile(
  dir + "/animations.json",
  JSON.stringify(clips, null, 2) + "\n",
);
