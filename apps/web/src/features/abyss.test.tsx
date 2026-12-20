import { renderToStaticMarkup as render } from "react-dom/server";
import { expect, it } from "vitest";
import type { GameView } from "@umbral/protocol";
import { JourneyPicker, AbyssTactics } from "./abyss";
import { AbyssLedger } from "./abyss-ranking";
import { BossHealth, BossIntro } from "./boss-intro";
import { expeditionObjective } from "./expedition-objective";
import { GameOver } from "./game-over";
import type { Preferences } from "../ui/shared";

function wave(wave: number, stage = 1, name = "Vigía") {
  return {
    abyss: {
      wave,
      curses: { fury: 0, hide: 0, famine: 0 },
      votes: [],
      purchases: [],
    },
    stage,
    status: "ACTIVE",
    round: 1,
    dungeon: {
      room: wave % 5 === 0 ? 3 : 1,
      treasure: false,
      challenge: "dificil",
    },
    enemies: [
      {
        name,
        archetypeId: ["", "final-boss", "selene", "varkhul"][stage],
        hp: 20,
        maxHp: 25,
      },
    ],
    players: [
      {
        id: "h",
        name: "Ada",
        classId: "warrior",
        stats: { maxHp: 40 },
        slot: 0,
        hp: 0,
        equipment: {},
      },
    ],
    bossIntroUntil: 6000,
    serverNow: 500,
  } as unknown as GameView;
}

it("distingue los modos y muestra el calendario solo al elegir el Abismo", () => {
  const picker = (abyss: boolean) =>
    render(
      <JourneyPicker abyss={abyss} onChange={() => {}} disabled={false} />,
    );
  expect(picker(false)).toContain("Campaña");
  expect(picker(false)).not.toContain("cada 25");
  const html = picker(true);
  expect(html).toContain("El Abismo Eterno");
  expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
  for (const n of [3, 5, 10, 25]) expect(html).toContain("cada " + n);
});

it("la mesa anuncia el próximo hito y el control calcula las maldiciones activas", () => {
  expect(expeditionObjective(wave(3))?.detail).toContain("Después, descanso");
  expect(expeditionObjective(wave(4))?.detail).toContain(
    "Próximo jefe en la 5",
  );
  const game = wave(81);
  expect(render(<AbyssTactics game={game} />)).not.toContain(
    "Maldiciones activas",
  );
  game.abyss!.curses = { fury: 1, hide: 2, famine: 5 };
  const html = render(<AbyssTactics game={game} />);
  expect(html).toContain("Difícil");
  expect(html).toContain("Furia ×1 · +2");
  expect(html).toContain("Coraza ×2 · +40%");
  expect(html).toContain("Hambruna ×5 · +5");
  expect(html).toContain("−40 puntos porcentuales");
});

it.each([
  [25, 2, "Náyra", "por cada escolta caída"],
  [50, 1, "Gorr", "por cada escolta viva"],
  [75, 3, "Azrak", "por cada ronda completa"],
] as const)(
  "distingue al jefe exclusivo de la oleada %i",
  (n, stage, name, power) => {
    const game = wave(n, stage, name);
    const hud = () => render(<BossHealth game={game} announce />);
    expect(hud()).toContain('data-exclusive="true"');
    expect(hud()).toContain(name);
    expect(hud()).toContain(power);
    const intro = render(
      <BossIntro
        game={game}
        preferences={{ reducedMotion: true } as Preferences}
      />,
    );
    expect(intro).toContain("Oleada " + n);
    expect(intro).toContain("Señor del Abismo");
    expect(intro).not.toContain("Sala del jefe");
    game.abyss!.wave -= 5;
    expect(hud()).not.toContain(power);
  },
);

it("al perder no cuenta la última oleada ni inventa el récord", () => {
  const game = wave(11);
  game.status = "LOST";
  const html = render(<GameOver game={game} onHome={() => {}} />);
  expect(html).toContain("Oleadas superadas<strong>10</strong>");
  expect(html).toContain('class="abyss-best">—');
  expect(html).not.toContain("Fase 1");
  expect(html).toContain("Volver al inicio");
});
it("distingue los intentos de esta mesa sin nombres ni códigos", () => {
  const html = render(
    <AbyssLedger
      entries={[
        {
          challenge: "hardcore",
          wave: 35,
          mine: false,
          classes: ["mage", "archer"],
        },
        {
          challenge: "normal",
          wave: 10,
          mine: true,
          classes: ["mage", "warrior"],
        },
      ]}
    />,
  );
  expect(html).toContain("Mago · Arquera");
  expect(html).toContain("Hardcore");
  expect(html.match(/Tu mesa/g)).toHaveLength(1);
  expect(html.indexOf("Hardcore")).toBeLessThan(html.indexOf("Normal"));
});
