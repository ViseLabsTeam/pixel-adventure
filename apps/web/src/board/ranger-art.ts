import { drawRangerEffects, drawRangerPose } from "../animation/ranger";
import type { HeroArt } from "./mage-art";

export const rangerArt: HeroArt = {
  id: "archer",
  size: 288,
  attacks: { basic: "Flecha", special: "Disparo triple", ultimate: "Rayo" },
  source: (action) => ({
    name: action,
    count: action === "ultimate" ? 192 : 96,
  }),
  render(canvas, source, action, t, dx, dy, fx, hit = true, route) {
    drawRangerPose(canvas, source, action, t, dx);
    if (fx) drawRangerEffects(fx, source, action, t, dx, dy, hit, route);
  },
};
