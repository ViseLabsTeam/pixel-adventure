import { renderPaladin } from "../animation/paladin";
import type { HeroArt } from "./mage-art";

export const paladinArt: HeroArt = {
  id: "paladin",
  size: 384,
  attacks: {
    basic: "Escudo",
    special: "Impacto consagrado",
    ultimate: "Juicio del guardián",
  },
  source: (action) => ({
    name: action,
    count: action === "ultimate" ? 240 : action === "special" ? 179 : 57,
  }),
  render(canvas, source, action, t, dx, dy, fx, hit) {
    renderPaladin(canvas, source, action, t, dx, dy, fx, hit);
  },
};
