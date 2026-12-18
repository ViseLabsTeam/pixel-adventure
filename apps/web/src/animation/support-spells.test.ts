import { animationTimings } from "@umbral/content";
import { expect, it } from "vitest";
import { supportArt } from "../board/support-art";
import { castGeometry } from "../board/cast-geometry";
import { supportContact, supportRelease } from "./support-spells";

const attacks = ["basic", "special", "ultimate"] as const;
const heroes = ["druid", "bard"] as const;

function setup(
  hero: (typeof heroes)[number],
  action: (typeof attacks)[number],
  dx: number,
  dy: number,
) {
  const art = supportArt(hero);
  const { width, height } = castGeometry(
    hero,
    art.size,
    { x: 0, y: 0 },
    { x: dx, y: dy },
  )!;
  let tx = 0,
    ty = 0;
  const stack: number[][] = [];
  let count = 0;
  let clipped = false;
  const translations: number[][] = [];
  const body = {
    width: 224,
    height: 224,
    getContext: () => ({
      save() {},
      restore() {},
      scale() {},
      translate() {},
      drawImage() {},
      clearRect() {},
    }),
  } as unknown as HTMLCanvasElement;
  const fx = {
    canvas: { width, height },
    save() {
      stack.push([tx, ty]);
    },
    restore() {
      [tx, ty] = stack.pop()!;
    },
    translate(x: number, y: number) {
      tx += x;
      ty += y;
      translations.push([x, y]);
    },
    fillRect(x: number, y: number, w: number, h: number) {
      count++;
      if (x + tx < 0 || x + tx + w > width || y + ty < 0 || y + ty + h > height)
        clipped = true;
    },
  } as unknown as CanvasRenderingContext2D;
  const frames = art.source(action).count;
  const clip = {
    sheet: body,
    scale: 0.5,
    originX: 0.5,
    originY: 0.8,
    duration: animationTimings[hero][action],
    delays: Array(frames).fill(animationTimings[hero][action] / frames),
  };
  return (t: number, hit = true, show = true) => {
    translations.length = 0;
    count = 0;
    art.render(body, clip, action, t, dx, dy, show ? fx : undefined, hit);
    return { translations, count, clipped };
  };
}

for (const hero of heroes) {
  it.each(attacks)(
    hero + " · %s concentra la carga, llega al blanco y distingue un fallo",
    (action) => {
      const release = supportRelease(hero, action);
      const contact = supportContact(hero, action);
      const render = setup(hero, action, -70, 0);
      expect(render(release * 0.6).count).toBeGreaterThan(0);
      expect(render((release + contact) / 2).count).toBeGreaterThan(0);
      expect(render(contact - 0.01).translations).not.toContainEqual([-70, 0]);
      expect(render(contact).translations.at(-1)).toEqual([-70, 0]);
      const t = contact + (1 - contact) * 0.72;
      expect(render(t).count).toBeGreaterThan(0);
      expect(render(t, false).count).toBe(0);
      expect(render(t, true, false).count).toBe(0);
      expect(render(1).count).toBe(0);
    },
  );
  it.each(attacks)(
    hero +
      " · %s mantiene todos los píxeles en la textura para destinos de una a tres casillas",
    (action) => {
      for (const [dx, dy] of [
        [-70, 0],
        [70, 0],
        [0, -70],
        [0, 140],
        [0, -210],
        [-210, 0],
        [210, 0],
        [140, 70],
        [-70, -140],
        [0, 210],
      ]) {
        const render = setup(hero, action, dx, dy);
        for (let i = 0; i <= 60; i++) {
          render(i / 60);
          render(i / 60, false);
        }
        const impact = render(0.92);
        expect(impact.translations.at(-1)).toEqual([dx, dy]);
        expect(impact.clipped, dx + "," + dy).toBe(false);
      }
    },
  );
}
