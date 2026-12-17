import { actorRecipes, moonSanctuary as map, moonSites } from "@umbral/content";
import { drawMoonSite } from "../animation/moon-sites";
import {
  openTerrain,
  mapPlaceAt,
  visitRoute,
  type MoonPlace,
} from "./moon-places";
import {
  drawClip,
  frameAt,
  validTiming,
  type SheetClip,
} from "../animation/clip";
import { moonPath, type MoonPoint } from "./moon-path";
import {
  guardedTerrain,
  occupant,
  watcherLayer,
  type Watcher,
} from "./moon-watchers";

type Action = "idle" | "walk" | "walkUp" | "walkDown";
export type MoonOptions = { zoom: boolean; grid: boolean; route: boolean };
export type Journey = { cell: MoonPoint; remaining: number; message: string };
const tile = map.tileSize;
const width = tile * map.width,
  height = tile * map.height;
const stepMs = 155;
const keys: Record<string, MoonPoint> = {
  arrowup: { x: 0, y: -1 },
  arrowdown: { x: 0, y: 1 },
  arrowleft: { x: -1, y: 0 },
  arrowright: { x: 1, y: 0 },
};
const shortcuts: Record<string, string> = {
  w: "arrowup",
  a: "arrowleft",
  s: "arrowdown",
  d: "arrowright",
};
export const same = (a: MoonPoint, b: MoonPoint) => a.x === b.x && a.y === b.y;
export const start: Journey = {
  cell: map.spawns[0],
  remaining: 0,
  message: "Entrada sur",
};

export function cameraAt(position: MoonPoint, zoom: boolean) {
  const scale = zoom ? 3 : 1;
  const axis = (value: number, length: number) =>
    Math.round(
      Math.min(
        length - length / scale,
        Math.max(0, (value + 0.5) * tile - length / (2 * scale)),
      ),
    );
  return { x: axis(position.x, width), y: axis(position.y, height), scale };
}

async function image(url: string) {
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
}

async function loadArt() {
  const path = "/assets/" + actorRecipes.players.paladin.folder + "/generated/";
  const [floor, response] = await Promise.all([
    image(map.image),
    fetch(path + "animations.json"),
  ]);
  if (
    !response.ok ||
    floor.naturalWidth !== width ||
    floor.naturalHeight !== height
  )
    throw new Error("Mapa o animaciones incompletas");
  const timings = await response.json();
  const clips = {} as Record<Action, SheetClip>;
  await Promise.all(
    (["idle", "walk", "walkUp", "walkDown"] as const).map(async (action) => {
      const timing = timings[action];
      const sheet = await image(path + action + ".png");
      if (
        !validTiming(timing) ||
        timing.delays.length >
          (sheet.naturalWidth * sheet.naturalHeight) / (256 * 256)
      )
        throw new Error("Animación inválida");
      clips[action] = { ...timing, sheet };
    }),
  );
  // Static icons use a single cached bitmap per kind, even on a walking frame.
  const icons = new Map<MoonPlace["kind"], HTMLCanvasElement>();
  const sites = moonSites.map((site) => {
    let image = icons.get(site.kind);
    if (!image) {
      image = document.createElement("canvas");
      image.width = image.height = 80;
      const brush = image.getContext("2d")!;
      brush.translate(40, 40);
      drawMoonSite(brush, site.kind);
      icons.set(site.kind, image);
    }
    return { site, image };
  });
  return { floor, clips, sites };
}

function beacon(
  ctx: CanvasRenderingContext2D,
  point: MoonPoint,
  color: string,
) {
  const x = (point.x + 0.5) * tile,
    y = (point.y + 0.5) * tile;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = "#0b0f29";
  ctx.lineWidth = 7;
  ctx.strokeRect(-13, -13, 26, 26);
  ctx.lineWidth = 3;
  ctx.strokeStyle = color;
  ctx.strokeRect(-13, -13, 26, 26);
  ctx.fillStyle = color;
  ctx.fillRect(-5, -5, 10, 10);
  ctx.restore();
}

export function createMoonBoard(
  canvas: HTMLCanvasElement,
  publish: (value: Journey) => void,
  ready: (ok: boolean) => void,
  inspect: (entity: Watcher | MoonPlace) => void,
) {
  const ctx = canvas.getContext("2d")!;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let art: Awaited<ReturnType<typeof loadArt>> | undefined;
  let options: MoonOptions = { zoom: false, route: false, grid: false };
  const paintEnemies = watcherLayer();
  let visible = true;
  const terrain = () => (visible ? guardedTerrain : openTerrain);
  let destination: MoonPlace | undefined;
  let cell = start.cell,
    steps: MoonPoint[] = [],
    guide: MoonPoint[] = [];
  let camera = cameraAt(cell, false),
    flipped = false;
  let began = 0,
    idleFrame = -1,
    lastPaint = -Infinity,
    frame = 0,
    disposed = false;

  function report(message?: string) {
    idleFrame = -1;
    if (options.route) guide = moonPath(terrain(), cell, map.exit) ?? [];
    publish({
      cell,
      remaining: steps.length,
      message:
        message ??
        (steps.length
          ? "En camino"
          : same(cell, map.exit)
            ? "¡Llegaste a la salida norte!"
            : (destination?.name ??
              (same(cell, map.fountain)
                ? "Fuente lunar"
                : same(cell, start.cell)
                  ? "Entrada sur"
                  : "Explorando"))),
    });
  }

  // Finish the current step when redirected, so the feet never jump between
  // tiles or cut across a blocked diagonal.
  function walk(to: MoonPoint | MoonPlace) {
    if (!art) return;
    const site = "kind" in to ? to : undefined;
    const from = steps[0] ?? cell;
    const route = site
      ? visitRoute(terrain(), from, site)
      : moonPath(terrain(), from, to);
    if (!route) return report("Casilla inaccesible");
    destination = site;
    if (!steps.length) began = performance.now();
    steps = steps.length ? [from, ...route] : route;
    report();
  }
  function click(event: MouseEvent) {
    const rect = canvas.getBoundingClientRect();
    const x =
      (camera.x +
        ((event.clientX - rect.left) * width) / rect.width / camera.scale) /
      tile;
    const y =
      (camera.y +
        ((event.clientY - rect.top) * height) / rect.height / camera.scale) /
      tile;
    const point = { x: Math.floor(x), y: Math.floor(y) };
    const site = mapPlaceAt(point);
    if (site) return inspect(site);
    if (visible) {
      // The sprite's head can be in the lower half of the tile above its feet.
      const actor =
        occupant(point) ??
        (y - point.y > 0.55
          ? occupant({ x: point.x, y: point.y + 1 })
          : undefined);
      if (actor) return inspect(actor);
    }
    walk(point);
  }
  function key(event: KeyboardEvent) {
    if (
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.isComposing ||
      (event.target instanceof Element && event.target.closest("dialog"))
    )
      return;
    const code = event.key.toLowerCase();
    const direction = keys[shortcuts[code] ?? code];
    if (!direction) return;
    event.preventDefault();
    const from = steps[0] ?? cell;
    walk({ x: from.x + direction.x, y: from.y + direction.y });
  }
  function draw(now: number) {
    if (!art || disposed) return;
    frame = requestAnimationFrame(draw);
    if (now - lastPaint < (steps.length ? 15 : 32)) return;
    lastPaint = now;
    const phase = reduced.matches ? 0 : Math.floor(now / 100) % 12;
    if (!steps.length) {
      const { delays, duration } = art.clips.idle;
      const index = reduced.matches
        ? 0
        : frameAt(delays, now % duration) * 12 + (visible ? phase : 0);
      if (idleFrame === index) return;
      idleFrame = index;
    }
    while (steps.length && now - began >= stepMs) {
      cell = steps.shift()!;
      began += stepMs;
      report();
    }
    const next = steps[0] ?? cell;
    const dx = next.x - cell.x,
      dy = next.y - cell.y;
    const t = reduced.matches ? 0 : Math.max(0, (now - began) / stepMs);
    const pos = { x: cell.x + dx * t, y: cell.y + dy * t };
    camera = cameraAt(pos, options.zoom);
    const scale = (canvas.width / width) * camera.scale;
    const verticalScale = (canvas.height / height) * camera.scale;
    ctx.setTransform(
      scale,
      0,
      0,
      verticalScale,
      -camera.x * scale,
      -camera.y * verticalScale,
    );
    ctx.imageSmoothingEnabled = scale < 1;
    ctx.drawImage(art.floor, 0, 0);
    ctx.imageSmoothingEnabled = false;
    if (options.grid) {
      ctx.strokeStyle = "#bac9fb55";
      ctx.lineWidth = 1 / scale;
      ctx.beginPath();
      for (let i = 0; i <= width; i += tile) {
        ctx.moveTo(i, 0);
        ctx.lineTo(i, height);
      }
      for (let j = 0; j <= height; j += tile) {
        ctx.moveTo(0, j);
        ctx.lineTo(width, j);
      }
      ctx.stroke();
    }
    const visiting = destination && steps.length > 0;
    if (options.route || visiting) {
      for (const p of visiting ? steps : guide) {
        const x = (p.x + 0.5) * tile,
          y = (p.y + 0.5) * tile;
        ctx.fillStyle = "#071530cc";
        ctx.fillRect(x - 6, y - 6, 12, 12);
        ctx.fillStyle = visiting ? "#ffdd8f" : "#75ffdf";
        ctx.fillRect(x - 4, y - 4, 8, 8);
      }
    }
    for (const { site, image } of art.sites) {
      const size = tile * 1.35;
      ctx.drawImage(
        image,
        (site.x + 0.5) * tile - size / 2,
        (site.y + 0.5) * tile - size / 2,
        size,
        size,
      );
    }
    beacon(ctx, map.exit, "#ffd575");
    if (visible) paintEnemies(ctx, phase);
    const end = steps.at(-1);
    if (destination) {
      ctx.strokeStyle = "#ffdd8f";
      ctx.lineWidth = 3;
      ctx.strokeRect(
        destination.x * tile - 1,
        destination.y * tile - 1,
        tile + 2,
        tile + 2,
      );
    }
    if (
      end &&
      !same(end, map.exit) &&
      !same(end, map.fountain) &&
      !destination
    ) {
      ctx.strokeStyle = "#fff5c3";
      ctx.lineWidth = 3;
      ctx.strokeRect(end.x * tile + 2, end.y * tile + 2, tile - 4, tile - 4);
    }
    if (dx) flipped = dx < 0;
    const action =
      dy < 0 ? "walkUp" : dy > 0 ? "walkDown" : dx ? "walk" : "idle";
    const clip = art.clips[action];
    ctx.save();
    ctx.translate(
      Math.round((pos.x + 0.5) * tile),
      Math.round((pos.y + 0.5) * tile),
    );
    ctx.fillStyle = "#040821c9";
    ctx.strokeStyle = "#ffe8a6";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 20, 8, 0, 0, 2 * Math.PI);
    ctx.fill();
    ctx.stroke();
    const size = tile / 70;
    ctx.scale(flipped && !dy ? -size : size, size);
    ctx.translate(0, -25);
    drawClip(
      ctx,
      clip,
      reduced.matches ? 0 : (now * (steps.length ? 2 : 1)) % clip.duration,
    );
    ctx.restore();
  }
  const resize = new ResizeObserver(() => {
    idleFrame = -1;
    const ratio = Math.min(2, window.devicePixelRatio);
    canvas.width = Math.min(width, Math.round(canvas.clientWidth * ratio));
    canvas.height = Math.round((canvas.width * height) / width);
  });
  resize.observe(canvas);
  canvas.addEventListener("click", click);
  window.addEventListener("keydown", key);
  void loadArt()
    .then((data) => {
      if (disposed) return;
      art = data;
      ready(true);
      frame = requestAnimationFrame(draw);
    })
    .catch(() => {
      if (!disposed) ready(false);
    });
  return {
    walk,
    showEnemies(show: boolean) {
      if (show && occupant(cell)) {
        report("Alejate de la casilla ocupada");
        return false;
      }
      visible = show;
      // A route plotted with hidden enemies may now pass through an actor.
      const end = steps.at(-1);
      if (end && show) {
        const route = destination
          ? visitRoute(terrain(), cell, destination)
          : moonPath(terrain(), cell, end);
        steps = route ?? [];
        began = performance.now();
        if (!route) {
          destination = undefined;
          report("Casilla ocupada");
          return true;
        }
      }
      report();
      return true;
    },
    configure(value: MoonOptions) {
      idleFrame = -1;
      options = value;
      guide = value.route ? (moonPath(terrain(), cell, map.exit) ?? []) : [];
    },
    reset() {
      cell = start.cell;
      steps = [];
      destination = undefined;
      flipped = false;
      report();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      canvas.removeEventListener("click", click);
      window.removeEventListener("keydown", key);
      resize.disconnect();
    },
  };
}
