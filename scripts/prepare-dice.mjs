import sharp from "sharp";
import { format } from "prettier";
import { writeFile } from "node:fs/promises";

export async function prepareDice() {
  const dice = {};
  const timings = {};
  for (const sides of [6, 20]) {
    const source = `dados/D${sides}.gif`;
    const { pages, delay } = await sharp(`assets/${source}`).metadata();
    if (!pages || !delay?.length)
      throw new Error(`${source} no tiene fotogramas temporizados`);
    dice[`d${sides}`] = { source };
    timings[`d${sides}`] = delay.reduce((sum, ms) => sum + ms, 0);
  }
  await writeFile(
    "packages/content/src/dice-timings.ts",
    await format(
      `// Generated from the original dice GIF delays by assets:prepare.\nexport const diceTimings = ${JSON.stringify(timings)} as const;\n`,
      { parser: "typescript" },
    ),
  );
  return dice;
}
