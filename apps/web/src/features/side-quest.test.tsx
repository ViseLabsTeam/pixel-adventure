import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { dungeonSchema } from "@umbral/protocol";
import { SideQuest } from "./side-quest";

const room = { room: 1, treasure: false, ready: [], claimed: [] };

function render(kind: string, progress: number, treasure = false) {
  const dungeon = dungeonSchema.parse({
    ...room,
    treasure,
    quest: { kind, progress },
  });
  return renderToStaticMarkup(
    <SideQuest game={{ dungeon, round: 3, status: "ACTIVE" }} />,
  );
}

it("muestra el contador en combate y anuncia el premio al ganar", () => {
  const active = render("triple", 2);
  expect(active).toContain("Misión opcional");
  expect(active).toContain("2/3");
  expect(active).toContain("+1 al ganar");
  expect(render("swift", 1)).toContain("R3");
  expect(render("combos", 2)).toContain('data-state="met"');
  expect(render("support", 1)).toContain("Apoyos ejecutados");
  expect(render("dodge", 2)).toContain('data-state="met"');
  expect(render("combos", 2, true)).toContain("+1 por héroe");
  expect(render("flawless", 0)).toContain("Fallida");
  expect(render("rescue", 0, true)).not.toContain("+1");
});

it("omite la línea en salas antiguas y rechaza objetivos y contadores fuera del contrato", () => {
  const dungeon = dungeonSchema.parse(room);
  expect(
    renderToStaticMarkup(
      <SideQuest game={{ dungeon, round: 1, status: "ACTIVE" }} />,
    ),
  ).toBe("");
  for (const quest of [
    { kind: "unknown", progress: 0 },
    { kind: "combos", progress: 3 },
    { kind: "dodge", progress: 3 },
    { kind: "support", progress: 3 },
    { kind: "rescue", progress: -1 },
    { kind: "triple", progress: 1.5 },
    { kind: "swift", progress: 1, coins: 50 },
  ])
    expect(dungeonSchema.safeParse({ ...room, quest }).success).toBe(false);
});
