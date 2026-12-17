import { describe, expect, it } from "vitest";
import { archerIdle } from "./archer-art";

describe("orientación del reposo del goblin arquero", () => {
  it.each([
    ["walkUp", "idleUp"],
    ["basicUp", "idleUp"],
    ["idleUp", "idleUp"],
    ["walkDown", "idleDown"],
    ["basicDown", "idleDown"],
    ["idleDown", "idleDown"],
    ["walk", "idle"],
    ["basic", "idle"],
    ["idle", "idle"],
  ])("conserva la dirección de %s al pasar a %s", (action, idle) => {
    expect(archerIdle(action)).toBe(idle);
  });

  it("usa el reposo lateral ante una acción desconocida o vacía", () => {
    expect(archerIdle("unknown")).toBe("idle");
    expect(archerIdle("")).toBe("idle");
  });
});
