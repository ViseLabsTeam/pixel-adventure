import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { GameView, ItemView, PlayerView, Session } from "@umbral/protocol";
import type { CampaignConnection } from "../connection/use-campaign";
import { readPreferences } from "../ui/shared";
import { mimicFor, mimicTiming } from "./mimic";
import { drawMimic } from "./mimic-art";
import { TreasureRoom } from "./treasure-room";

const weapon: ItemView = {
  id: "elyra:road:2:1",
  definitionId: "druid-set-eclipse",
  name: "Raíz del mundo del eclipse",
  ownerId: "elyra",
  allowedClasses: ["druid"],
  slot: "weapon",
  defense: 0,
  resistance: 0,
  heal: 0,
  restoreResource: 0,
  magicDamage: 7,
};
const prize = "Botín legendario · " + weapon.name;
const bite = "Mordida · 75% de vida inicial";

function hall(resolved: boolean) {
  const players = ["druid", "bard"].map((classId, slot) => ({
    id: slot ? "teo" : "elyra",
    name: slot ? "Teo" : "Elyra",
    classId,
    slot,
    boon: slot && resolved ? "bite" : undefined,
    inventory: [!slot && resolved ? weapon.id : null, null],
    potions: [null, null, null, null],
    equipment: {},
  }));
  return {
    stage: 2,
    events: [],
    players,
    onlinePlayerIds: ["elyra", "teo"],
    dungeon: { room: 1, treasure: true, claimed: ["elyra", "teo"], ready: [] },
    treasureSlot: "helmet",
    roadStop: {
      kind: "mimic",
      deals: resolved
        ? [
            { playerId: "teo", choice: "risk", result: bite },
            { playerId: "elyra", choice: "risk", result: prize },
          ]
        : [],
    },
    items: resolved ? { [weapon.id]: weapon } : {},
  } as unknown as GameView;
}

function screen(
  game: GameView,
  role: Session["role"],
  playerId: string | null = null,
) {
  return renderToStaticMarkup(
    <TreasureRoom
      connection={{ game, connected: true } as CampaignConnection}
      session={{ role, playerId } as Session}
      preferences={readPreferences()}
    />,
  );
}

describe("cofre mimético", () => {
  it("presenta una sola decisión por paso y avisa el riesgo personal antes de confirmar", () => {
    const game = hall(false);
    game.tactical = true;
    const room = game.dungeon!;
    const council: NonNullable<NonNullable<GameView["roadStop"]>["council"]> = {
      kind: "altar",
      votes: [],
    };
    game.roadStop!.council = council;
    room.claimed = [];
    const control = () => screen(game, "PLAYER", "teo");
    expect(control()).toContain("Abrir mi cofre");
    expect(control()).not.toMatch(
      /Votar a favor|Árbol de talentos|Arriesgarme/,
    );
    room.claimed.push("teo");
    expect(control()).toContain("Votar a favor");
    expect(control()).not.toMatch(/Estoy listo|Árbol de talentos|Arriesgarme/);
    council.votes.push({ playerId: "teo", accept: true });
    expect(control()).toContain("Árbol de talentos");
    expect(control()).toContain("Falta cerrar la votación");
    expect(control()).toContain("27%");
    council.result = "passed";
    game.players[1].boon = "bite";
    expect(control()).toContain("Entrás con el 27% de vida");
    room.ready.push("teo");
    expect(control()).toContain("Falta Elyra");
    expect(control()).not.toContain("Estoy listo");
  });
  it("reserva la escena para la mesa durante todo el botín", () => {
    const game = hall(false);
    const controls = () => {
      const html = screen(game, "PLAYER", "elyra");
      expect(html).not.toMatch(/<canvas|vault-scene|vault-pedestal/);
      return html;
    };
    game.dungeon!.claimed = [];
    expect(controls()).toContain("Abrir mi cofre");
    expect(controls()).not.toContain("Arriesgarme");
    game.dungeon!.claimed.push("elyra");
    expect(controls()).toContain("Arriesgarme");
    expect(mimicFor(game, game.players[0])).toBeUndefined();
    game.dungeon!.ready.push("elyra");
    expect(controls()).not.toContain("Arriesgarme");
    expect(screen(game, "PLAYER", "sin-control")).not.toContain("<canvas");
  });

  it.each(["COORDINATOR", "DISPLAY"] as const)(
    "%s recupera los dos resultados en la plaza correcta sin reiniciar la escena",
    (role) => {
      const game = hall(true);
      const html = screen(game, role);
      expect(html.match(/data-testid="mimic-actor"/g)).toHaveLength(2);
      expect(html.match(/data-state="shown"/g)).toHaveLength(2);
      expect(html).toContain('data-mimic="win"');
      expect(html).toContain('data-mimic="bite"');
      expect(html).toContain("Elyra</strong><span>" + weapon.name);
      expect(html).toContain("Teo</strong><span>¡Mordida!");
      expect(html).not.toContain("Algo se mueve");
      expect(html).toContain("Activar sonido");
      expect(html.match(/<button\b/g)).toHaveLength(1);
    },
  );

  it("cada celular recupera su decisión confirmada sin volver a ofrecer el riesgo", () => {
    const game = hall(true);
    const elyra = screen(game, "PLAYER", "elyra");
    const teo = screen(game, "PLAYER", "teo");
    for (const html of [elyra, teo]) {
      expect(html).not.toMatch(/<canvas|Arriesgarme/);
      expect(html).toContain("Estoy listo");
    }
    expect(elyra).toContain(prize);
    expect(elyra).not.toContain(bite);
    expect(teo).toContain(bite);
    expect(teo).not.toContain(weapon.name);
  });

  it("distingue el arma de esta sala de una anterior y de una mordida tras un descarte", () => {
    const game = hall(true);
    const [elyra, teo] = game.players;
    game.items["elyra:road:1:1"] = { ...weapon, name: "Otra arma" };
    expect(mimicFor(game, elyra)?.weapon).toBe(weapon);
    expect(mimicFor(game, teo)).toMatchObject({ bitten: true, result: bite });
    delete game.items[weapon.id];
    elyra.inventory[0] = null;
    expect(mimicFor(game, elyra)).toMatchObject({
      bitten: false,
      result: prize,
    });
    game.dungeon!.treasure = false;
    expect(mimicFor(game, elyra)).toBeUndefined();
  });
});

// Compara órdenes de dibujo, incluidos color, opacidad y transformaciones.
function drawing(hero: PlayerView["classId"], ms: number, item?: ItemView) {
  const commands: unknown[] = [];
  const alpha: number[] = [];
  const pen = {
    fillStyle: "",
    globalAlpha: 1,
    save() {
      alpha.push(this.globalAlpha);
      commands.push("save");
    },
    restore() {
      this.globalAlpha = alpha.pop()!;
      commands.push("restore");
    },
    translate(x: number, y: number) {
      commands.push("translate", x, y);
    },
    scale(x: number, y: number) {
      commands.push("scale", x, y);
    },
    clearRect() {},
    fillRect(x: number, y: number, w: number, h: number) {
      commands.push(this.fillStyle, this.globalAlpha, x, y, w, h);
    },
  };
  drawMimic(pen as unknown as CanvasRenderingContext2D, hero, item, ms, true);
  return JSON.stringify(commands);
}

it.each([
  "druid",
  "bard",
  "mage",
  "archer",
  "warrior",
  "paladin",
  "necromancer",
] as const)(
  "%s no anticipa el desenlace antes de que se abran las fauces",
  (hero) => {
    const { snap, reveal, end } = mimicTiming;
    expect(reveal).toBe(1800);
    for (const ms of [0, 800, snap, reveal - 1]) {
      expect(drawing(hero, ms, weapon) === drawing(hero, ms)).toBe(true);
    }
    expect(drawing(hero, snap) === drawing(hero, 0)).toBe(false);
    for (const item of [weapon, undefined]) {
      expect(drawing(hero, end, item) === drawing(hero, end + 500, item)).toBe(
        true,
      );
    }
    expect(drawing(hero, end, weapon) === drawing(hero, end)).toBe(false);
  },
);
