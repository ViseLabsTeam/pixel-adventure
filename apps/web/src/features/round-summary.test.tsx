import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { roundSummarySchema, type GameView } from "@umbral/protocol";
import { RoundLedger, RoundSummary } from "./round-summary";

const hero = {
  playerId: "ana",
  damageDealt: 15,
  damageTaken: 7,
  healing: 0,
  kills: 2,
  dodges: 1,
  revives: 0,
  criticals: 1,
  assists: 0,
};
const summary = roundSummarySchema.parse({
  round: 2,
  combos: 1,
  heroes: [
    {
      ...hero,
      playerId: "luz",
      damageDealt: 5,
      healing: 12,
      kills: 0,
      dodges: 3,
      revives: 1,
      criticals: 0,
      assists: 1,
    },
    hero,
  ],
});
const players = [
  { id: "ana", name: "Ana", slot: 0, classId: "warrior" as const },
  { id: "luz", name: "Luz", slot: 1, classId: "druid" as const },
];
function render(changes: object = {}) {
  const game = {
    id: "test",
    players,
    plan: { step: "position", since: 27 },
    round: 3,
    roundSummary: summary,
    ...changes,
  } as unknown as GameView;
  return renderToStaticMarkup(<RoundSummary game={game} />);
}

it("muestra totales de la ronda completada en posición, ataque, descanso y cierre", () => {
  for (const state of [
    {},
    { plan: { step: "attack", since: 31 } },
    { plan: undefined, dungeon: { treasure: true } },
    { plan: undefined, status: "LOST" },
  ]) {
    const html = render(state);
    expect(html).toContain('aria-label="Ver resumen de ronda 2"');
    expect(html).toContain(
      "Infligido 20 · Recibido 14 · Curado 12 · Bajas 2 · Apoyos 1",
    );
    expect(html).toContain("1 combo</b>");
    expect(html).not.toContain("<table");
  }
  expect(render()).toContain("El reloj de la mesa sigue corriendo.");
  expect(render({ plan: undefined })).not.toContain("El reloj");
});

it("asocia las filas por identidad y suma los ocho resultados del grupo", () => {
  const html = renderToStaticMarkup(
    <RoundLedger summary={summary} players={players} />,
  );
  const plain = html.replace(/<[^>]+>/g, " ").replace(/ +/g, " ");
  expect(plain).toContain("Ana J1 · Guerrero 15 7 0 2 1 1 0 0");
  expect(plain).toContain("Luz J2 · Druida 5 7 12 0 0 3 1 1");
  expect(plain).toContain("Grupo 20 14 12 2 1 4 1 1");
  expect(html).toContain('aria-label="Resultados de la ronda 2"');
});

it("oculta el resumen si falta, en ruleta, pausa, resolución o impacto sin revelar", () => {
  for (const state of [
    { roundSummary: undefined },
    { wheel: { kind: "dodge" } },
    { paused: true },
    { plan: { step: "resolve" } },
    { animationPending: true },
  ])
    expect(render(state)).toBe("");
});
