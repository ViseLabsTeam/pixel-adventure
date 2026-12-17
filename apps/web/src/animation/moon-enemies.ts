import { movementStepMs } from "@umbral/content";
import { guardian, specter } from "./moon-sentinels";
import { willow, selene, siren } from "./moon-court";
import { moonEffects, type MoonKind } from "./moon-effects";
import { pixels, ease, PI, sin, type Brush } from "./moon-pixels";

const bodies = { guardian, specter, siren, willow, selene };
export function moonEnemy(kind: MoonKind) {
  return function draw(
    ctx: Brush,
    action: string,
    ms: number,
    dx: number,
    dy: number,
    effects: boolean,
    hit = true,
    effectsOnly = false,
    phase: 1 | 2 | 3 = 1,
  ) {
    const ink = pixels(ctx),
      { layer, dot } = ink;
    const basic = action === "basic",
      walk = action === "walk";
    const time = (ms * PI * 2) / (walk ? movementStepMs : basic ? 1100 : 1200);
    const wave = sin(time);
    const step = walk ? sin(2 * time) : 0;
    const wind = basic
      ? ease((ms - 40) / 310) * (1 - ease((ms - 350) / 180))
      : 0;
    const strike = basic
      ? ease((ms - 355) / 215) * (1 - ease((ms - 690) / 365))
      : 0;
    const scale = Math.hypot(dx, dy) || 1;
    const reach = (strike * Math.abs(dx)) / scale,
      lift = (-strike * dy) / scale;
    const grounded = kind === "guardian" || kind === "willow";
    const bob = grounded ? -Math.abs(step) * 1.6 : wave * (walk ? 2 : 1.25);
    const rush = grounded || kind === "specter" ? 6 : 3;
    ctx.save();
    ctx.scale(2, 2);
    if (!effectsOnly) {
      layer(
        -12,
        10,
        () => {
          dot(0, 0, "k", 24, 3);
          dot(3, -1, "k", 18, 5);
        },
        1,
        0.52,
      );
      layer(
        0,
        0,
        () => {
          layer(reach * rush - 3 * wind, bob + wind * 2 - lift * rush, () => {
            bodies[kind](ink, {
              time,
              wave,
              step,
              wind,
              strike,
              lift,
              reach,
              phase,
              walk,
            });
          });
        },
        dx < 0 ? -1 : 1,
      );
    }
    if (effects && basic)
      moonEffects(ink, kind, ms, dx / 2, dy / 2, hit, phase);
    ctx.restore();
  };
}
