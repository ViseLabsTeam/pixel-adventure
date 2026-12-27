import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { GameView } from "@umbral/protocol";
import {
  ChallengeBadge,
  ChallengePicker,
  TrickIntro,
  challengeName,
} from "./challenge";

describe("dificultad de la expedición", () => {
  it("mantiene el orden y muestra Normal para las campañas anteriores", () => {
    const picker = renderToStaticMarkup(
      <ChallengePicker value="normal" onChange={() => {}} disabled={false} />,
    );
    expect([...picker.matchAll(/value="(\w+)"/g)].map((m) => m[1])).toEqual([
      "tontin",
      "historia",
      "normal",
      "dificil",
      "descabellado",
      "hardcore",
    ]);
    expect(challengeName()).toBe("Normal");
    expect(challengeName("historia")).toBe("Historia");
    expect(
      renderToStaticMarkup(
        <ChallengePicker
          abyss
          value="normal"
          onChange={() => {}}
          disabled={false}
        />,
      ),
    ).not.toContain("Historia");
    expect(renderToStaticMarkup(<ChallengeBadge />)).toContain("Normal");
  });
  it("avisa de la muerte definitiva en Hardcore y reserva la burla para el inicio de Tontín", () => {
    const picker = (value: "hardcore" | "tontin") =>
      renderToStaticMarkup(
        <ChallengePicker value={value} onChange={() => {}} disabled={false} />,
      );
    expect(picker("hardcore")).toContain("Si cae un héroe");
    expect(picker("tontin")).not.toMatch(/Si cae|\+50%|Cayeron|brutal/);
    expect(
      renderToStaticMarkup(<ChallengeBadge challenge="tontin" />),
    ).toContain("Tontín");
  });
  it("solo revela la trampa durante el plazo del servidor", () => {
    const intro = (
      status: string,
      challenge: string,
      serverNow: number,
      trickUntil?: number,
    ) =>
      renderToStaticMarkup(
        <TrickIntro
          game={
            {
              status,
              dungeon: { challenge },
              serverNow,
              trickUntil,
            } as unknown as GameView
          }
        />,
      );
    expect(intro("LOBBY", "tontin", 1, 6501)).toBe("");
    expect(intro("ACTIVE", "normal", 1, 6501)).toBe("");
    expect(intro("ACTIVE", "tontin", 1)).toBe("");
    expect(intro("ACTIVE", "tontin", 1, 6501)).toContain("¡Cayeron, tontines!");
    expect(intro("ACTIVE", "tontin", 6500, 6501)).toContain("Si cae uno");
    expect(intro("ACTIVE", "tontin", 6501, 6501)).toBe("");
  });
});
