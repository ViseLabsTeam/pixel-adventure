// Conversión opcional del vídeo fuente. El build normal usa el GIF versionado.
import { chromium } from "@playwright/test";
import { readFile } from "node:fs/promises";
import sharp from "sharp";

const source = await readFile("assets/guerrero/caminataX.mp4");
const browser = await chromium.launch({ channel: "msedge", headless: true });
const width = 256,
  height = 180;
try {
  const page = await browser.newPage();
  const frames = await page.evaluate(
    async ({ video, width, height }) => {
      const clip = document.createElement("video");
      clip.muted = true;
      const ready = new Promise((resolve, reject) => {
        clip.onloadeddata = resolve;
        clip.onerror = () =>
          reject(new Error("No se pudo decodificar caminataX.mp4"));
      });
      clip.src = "data:video/mp4;base64," + video;
      await ready;
      if (clip.videoWidth !== 1280 || clip.videoHeight !== 720)
        throw new Error("Cambió la resolución de la fuente");
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      const frames = [];
      for (let index = 0; index < 52; index++) {
        await new Promise((resolve) => {
          clip.onseeked = resolve;
          clip.currentTime = (index + 8.5) / 24;
        });
        ctx.drawImage(clip, 128, 0, 1024, 720, 0, 0, width, height);
        const image = ctx.getImageData(0, 0, width, height);
        const data = image.data;
        for (let i = 0; i < data.length; i += 4) {
          const max = Math.max(data[i], data[i + 2]);
          if (data[i + 1] > max + 25) data.fill(0, i, i + 4);
          else data[i + 1] = Math.min(data[i + 1], max + 4);
        }
        ctx.putImageData(image, 0, 0);
        frames.push(canvas.toDataURL().split(",")[1]);
      }
      return frames;
    },
    { video: source.toString("base64"), width, height },
  );
  const decoded = await Promise.all(
    frames.map((f) =>
      sharp(Buffer.from(f, "base64")).ensureAlpha().raw().toBuffer(),
    ),
  );
  function distance(a, b) {
    let sum = 0;
    for (let i = 0; i < a.length; i += 4)
      sum += Math.abs(a[i + 3] - b[i + 3]) + Math.abs(a[i] - b[i]);
    return sum;
  }
  let best = Infinity,
    start = 0,
    count = 0;
  for (let i = 0; i < 14; i++)
    for (let j = 26; j <= 36; j++) {
      const score =
        distance(decoded[i], decoded[i + j]) +
        distance(decoded[i + 1], decoded[i + j + 1]);
      if (score < best) {
        best = score;
        start = i;
        count = j;
      }
    }
  if (!distance(decoded[start], decoded[start + 5]))
    throw new Error("El decodificador devolvió cuadros estáticos");
  const raw = {
    width,
    height: height * count,
    pageHeight: height,
    channels: 4,
  };
  await sharp(Buffer.concat(decoded.slice(start, start + count)), { raw })
    .gif({
      loop: 0,
      delay: Array(count).fill(40),
      dither: 0,
      effort: 7,
      keepDuplicateFrames: true,
    })
    .toFile("assets/guerrero/lateral.gif");
  console.log("Ciclo lateral", { start: start + 8, count });
} finally {
  await browser.close();
}
