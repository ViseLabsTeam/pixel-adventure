import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DiceRoll } from "./dice-roll";
import { DieButtonArt } from "./die-button-art";

type Props = ComponentProps<typeof DiceRoll>;
function render(
  kind: Props["kind"],
  event: Partial<Props["event"]>,
  reveal = true,
  reducedMotion = true,
) {
  return renderToStaticMarkup(
    createElement(DiceRoll, {
      kind,
      event: { id: "game:1:2", kind: "DICE", text: "", ...event },
      reveal,
      reducedMotion,
    }),
  );
}
describe("caras de los dados", () => {
  it.each([1, 2, 3, 4, 5, 6])(
    "el movimiento reducido muestra %i en la cara del D6 sin descargar un GIF",
    (value) => {
      const html = render("movement", { dice: [value] });
      expect(html).toContain('data-motion="false"');
      expect(html).toContain(`>${value}</text>`);
      expect(html).toContain("d6: " + value);
      expect(html).not.toContain(".gif");
    },
  );
  it("separa el D20 del dado de daño y no sustituye los valores por el daño final", () => {
    const html = render("attack", {
      kind: "ENEMY",
      dice: [19, 6],
      amount: 28,
      outcome: "critical",
    });
    expect(html).toMatch(
      /data-sides="20" data-value="19".*>19<\/text>.*data-sides="6" data-value="6".*>6<\/text>/,
    );
    expect(html).toContain("¡Crítico!");
    expect(html).not.toContain(">28</text>");
  });
  it("el D20 en sigilo muestra el dado real y no genera un D6 extra", () => {
    const html = render("d20", {
      kind: "ATTACK_D20",
      dice: [20],
      amount: 30,
      surprise: true,
      outcome: "critical",
    });
    expect(html).toContain(">20</text>");
    expect(html).toContain("30 de daño");
    expect(html).not.toContain('data-sides="6"');
  });
  it("mantiene el D20 de un fallo y nunca inventa una tirada para un enemigo que falló", () => {
    expect(render("d20", { kind: "ATTACK_MISS_ROLL", dice: [17] })).toContain(
      ">17</text>",
    );
    const missed = render("attack", { kind: "MISS", outcome: "dodge" });
    expect(missed).toContain("¡Ataque esquivado!");
    expect(missed).not.toMatch(/data-value="[0-9]/);
  });
  it.each([
    [true, false],
    [false, true],
    [false, false],
  ])(
    "no filtra la tirada, daño ni crítico con reveal=%s y reducedMotion=%s",
    (reveal, reduced) => {
      const html = render(
        "d6",
        { kind: "ATTACK_D6", dice: [6], amount: 37, outcome: "critical" },
        reveal,
        reduced,
      );
      expect(html).not.toMatch(
        /data-value=|data-outcome=|die-numeral|Crítico|37 de daño/,
      );
      if (!reduced) expect(html).toContain("D6.gif");
    },
  );
  it("los botones tienen una vista estable con reducción de movimiento o cuando no se pueden lanzar", () => {
    for (const sides of [6, 20] as const) {
      for (const [enabled, reducedMotion] of [
        [true, true],
        [false, false],
        [true, false],
      ]) {
        const button = renderToStaticMarkup(
          createElement(DieButtonArt, { sides, enabled, reducedMotion }),
        );
        expect(button).toContain(`data-ready="${enabled && !reducedMotion}"`);
        expect(button).toContain('aria-hidden="true"');
        expect(button).not.toContain(".gif");
      }
    }
  });
});
