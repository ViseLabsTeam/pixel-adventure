import {
  drawWarriorPose,
  drawWarriorEffects,
  strikes,
} from "../animation/warrior";
import type { HeroArt } from "./mage-art";

export const warriorArt: HeroArt = {
  id: "warrior",
  size: 350,
  attacks: strikes,
  // Special shares the clean sword poses. Only the plunge uses ultimate.gif.
  source: (action) =>
    action === "ultimate"
      ? { name: "ultimate", count: 185 }
      : { name: "basic", count: 192 },
  render(canvas, source, action, t, dx, dy, fx, hit = true) {
    const heat = drawWarriorPose(canvas, source, action, t, dx, dy, !!fx);
    if (fx) drawWarriorEffects(fx, source, action, t, dx, dy, hit, heat);
  },
};
