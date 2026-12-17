import { drawGoblinPose } from "../animation/goblin-pose";
import { drawFissure } from "../animation/fissure";
import { mageArt } from "../board/mage-art";
import { rangerArt } from "../board/ranger-art";
import { warriorArt } from "../board/warrior-art";
import { castGeometry } from "../board/cast-geometry";
import type { Clip } from "./stage";

const artists = { mage: mageArt, archer: rangerArt, warrior: warriorArt };
type Hero = keyof typeof artists;
const descriptions = {
  mage: "El rayo enlaza cuatro objetivos. Cada salto conserva el 85% de la potencia anterior.",
  warrior:
    "La fisura recorre cinco casillas. En la partida deja el suelo en llamas durante dos fases enemigas.",
  archer:
    "La flecha atraviesa seis casillas e ignora la mitad de la armadura de cada enemigo.",
};
export function demoFor(id: string) {
  if (!Object.hasOwn(artists, id)) return;
  const hero = id as Hero;
  const art = artists[hero];
  const line = Array.from({ length: hero === "warrior" ? 5 : 6 }, (_, i) => ({
    x: (i + 1) * 70,
    y: 0,
  }));
  const path =
    hero === "mage"
      ? [
          { x: 140, y: 0 },
          { x: 210, y: 70 },
          { x: 350, y: 70 },
          { x: 420, y: 0 },
        ]
      : line;
  const foes =
    hero === "mage" ? path : [line[1], line[3], line[line.length - 1]];
  const geometry = castGeometry(hero, art.size, { x: 0, y: 0 }, foes[0], path);
  if (!geometry) return;
  const { end, route, width, height } = geometry;
  const body = document.createElement("canvas"),
    fx = document.createElement("canvas");
  body.width = body.height = art.size;
  fx.width = width;
  fx.height = height;
  const layer = fx.getContext("2d");
  return {
    description: descriptions[hero],
    draw(stage: HTMLCanvasElement, clip: Clip, t: number, effects: boolean) {
      const ctx = stage.getContext("2d");
      if (!ctx || !layer) return;
      ctx.clearRect(0, 0, stage.width, stage.height);
      layer.clearRect(0, 0, width, height);
      art.render(
        body,
        clip,
        "ultimate",
        t,
        end.x,
        end.y,
        effects ? layer : undefined,
        true,
        route,
      );
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.translate(105, 175);
      if (hero === "warrior" && effects && t >= 0.55)
        drawFissure(ctx, route, (t - 0.55) * clip.duration);
      for (const p of foes) {
        ctx.save();
        ctx.translate(p.x, p.y);
        drawGoblinPose(ctx, "idle", t * clip.duration, -1, 0);
        ctx.restore();
      }
      ctx.drawImage(body, -art.size / 2, -art.size / 2);
      if (effects) ctx.drawImage(fx, -width / 2, -height / 2);
      ctx.restore();
    },
  };
}
