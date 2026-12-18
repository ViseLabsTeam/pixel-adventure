import { abilities, classes } from "@umbral/content";
import { drawSupport } from "../animation/support-spells";
import type { HeroArt } from "./mage-art";

export function supportArt(id: "druid" | "bard"): HeroArt {
  return {
    id,
    size: 224,
    attacks: { basic: classes[id].attack, ...abilities[id] },
    source: (action) => ({
      name: action,
      count: action === "basic" ? 12 : action === "special" ? 16 : 24,
    }),
    render(canvas, source, action, t, dx, dy, fx, hit) {
      drawSupport(id, canvas, source, action, t, dx, dy, fx, hit);
    },
  };
}
