import { abilities, classes } from "@umbral/content";
import { drawNecromancer } from "../animation/necromancer-spells";
import type { HeroArt } from "./mage-art";

export function necromancerArt(): HeroArt {
  return {
    id: "necromancer",
    size: 256,
    attacks: { basic: classes.necromancer.attack, ...abilities.necromancer },
    source: (action) => ({
      name: action,
      count: action === "ultimate" ? 24 : action === "special" ? 16 : 12,
    }),
    render: drawNecromancer,
  };
}
