import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import type { GameView } from "@umbral/protocol";
import { JourneyButton, JourneyPages } from "./journey-book";
import { clearJourney, readJourney, recordJourney } from "./journey-record";

const player = "6bf180fa-d6fe-4d92-aa07-90380d8b797e";
function game(revision = 32) {
  return {
    id: "0f125684-f6da-4ad1-b4fc-73f9772e673c",
    code: "EXAMPLE",
    revision,
    status: "LOST",
    stage: 2,
    dungeon: { room: 3, challenge: "dificil" },
    players: [
      {
        id: "otro",
        name: "Luna",
        classId: "bard",
        battleStats: { damageDealt: 800 },
      },
      {
        id: player,
        name: "Sol",
        classId: "mage",
        battleStats: { damageDealt: 70, damageTaken: 8, kills: 2, healing: 20 },
      },
    ],
  } as unknown as GameView;
}

function memory() {
  let raw: string | null = null;
  return {
    getItem: () => raw,
    setItem: vi.fn((_key: string, value: string) => {
      raw = value;
    }),
    removeItem: () => {
      raw = null;
    },
  };
}

it("guarda solo la clase y logros del control al ver un desenlace confirmado", () => {
  const db = memory();
  const g = game();
  recordJourney(g, null, db);
  recordJourney(g, "ausente", db);
  recordJourney({ ...g, status: "ACTIVE" }, player, db);
  recordJourney({ ...g, storageError: true }, player, db);
  recordJourney({ ...g, animationPending: true }, player, db);
  recordJourney({ ...g, dungeon: undefined }, player, db);
  expect(db.getItem()).toBeNull();
  expect(recordJourney(g, player, db)).toBe("saved");
  expect(readJourney(db)).toMatchObject({
    marks: [{ hero: "mage", best: { damageDealt: 70, healing: 20 } }],
    recent: [
      {
        hero: "mage",
        medals: 1,
        depth: 6,
        mode: "campaign",
        challenge: "dificil",
      },
    ],
  });
  for (const s of ["Sol", "Luna", "bard", g.id, player, g.code])
    expect(db.getItem()).not.toContain(s);
});

it("la recarga no duplica la derrota y la revancha conserva las mejores marcas", () => {
  const db = memory();
  const g = game();
  recordJourney(g, player, db);
  recordJourney(structuredClone(g), player, db);
  expect(db.setItem).toHaveBeenCalledTimes(1);
  const win = game(200);
  win.status = "WON";
  win.stage = 3;
  win.players[1].battleStats = { damageDealt: 150, damageTaken: 0, kills: 0 };
  recordJourney(win, player, db);
  const duel = game(230);
  duel.dungeon!.finale = true;
  recordJourney(duel, player, db);
  expect(readJourney(db)).toMatchObject({
    marks: [
      { campaign: true, duel: false, best: { damageDealt: 150, healing: 20 } },
    ],
    recent: [
      { mode: "duel", won: false },
      { mode: "campaign", won: true, depth: 9 },
      { mode: "campaign", won: false },
    ],
  });
});

it("cuenta oleadas superadas, separa clases y recorta el historial sin perder medallas", () => {
  const db = memory();
  recordJourney(game(), player, db);
  for (let wave = 14; wave > 0; wave--) {
    const g = game(100 - wave);
    g.abyss = {
      wave,
      curses: { fury: 0, hide: 0, famine: 0 },
      votes: [],
      purchases: [],
    };
    g.players[1].classId = "warrior";
    g.players[1].battleStats = { damageDealt: 5, damageTaken: 0, kills: 0 };
    recordJourney(g, player, db);
  }
  const book = readJourney(db);
  if (typeof book === "string") throw Error("Diario inválido");
  expect(book.marks).toMatchObject([
    { hero: "mage", best: { healing: 20 } },
    { hero: "warrior", waves: 13 },
  ]);
  expect(book.recent).toHaveLength(12);
  expect(book.recent[0]).toMatchObject({ mode: "abyss", depth: 0 });
  const html = renderToStaticMarkup(
    <JourneyPages book={book} initial="mage" />,
  );
  expect(html).toContain("1 de 10 medallas");
  expect(html).toContain("Bálsamo de plata");
  expect(html).toContain("PV curados · 20 / 20");
  expect(html).toContain("0 oleadas superadas");
  expect(clearJourney(db)).toBe(true);
  expect(readJourney(db)).toEqual({ marks: [], recent: [] });
});

it("no sobrescribe datos alterados y ofrece el diario aun sin almacenamiento", () => {
  const db = memory();
  recordJourney(game(), player, db);
  const source = db.getItem()!;
  for (const raw of [
    "{",
    "[]",
    source.replace("mage", "__proto__"),
    source.replace('"damageDealt":70', '"damageDealt":-1'),
    source.replace('"marks":', '"nombre":"privado","marks":'),
    source.replace("dificil", "extra"),
  ]) {
    db.setItem("", raw);
    expect(recordJourney(game(), player, db)).toBe("invalid");
    expect(db.getItem()).toBe(raw);
  }
  function deny(): never {
    throw Error("Acceso bloqueado");
  }
  expect(readJourney({ ...db, getItem: deny })).toBe("blocked");
  expect(recordJourney(game(), player, { ...memory(), setItem: deny })).toBe(
    "blocked",
  );
  expect(clearJourney({ ...db, removeItem: deny })).toBe(false);
  expect(renderToStaticMarkup(<JourneyButton />)).toContain(
    'aria-haspopup="dialog"',
  );
});
