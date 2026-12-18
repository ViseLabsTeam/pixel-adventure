import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PhasePath, afterRoom } from "./room-victory";

describe("Camino al jefe", () => {
  it.each([1, 2, 3] as const)("marca el avance al ganar la fase %i", (room) => {
    const path = renderToStaticMarkup(<PhasePath stage={1} room={room} />);
    expect(path.match(/aria-label="Superada"/g)).toHaveLength(room);
    expect(path.match(/aria-current="step"/g)).toHaveLength(1);
    expect(path.match(/data-state="ahead"/g) ?? []).toHaveLength(3 - room);
    expect(path).toContain("Rey de los Goblins");
  });

  it("distingue el paso de nivel del final de la expedición", () => {
    const path = renderToStaticMarkup(<PhasePath stage={2} room={2} />);
    expect(path).toContain("Selene");
    expect(afterRoom(2, 2)).toContain("Selene");
    expect(afterRoom(1, 3)).toContain("Santuario");
    expect(afterRoom(2, 3)).toContain("Forjas");
    expect(afterRoom(3, 2)).toContain("Varkhul");
    expect(afterRoom(3, 3)).toContain("completada");
  });
});
