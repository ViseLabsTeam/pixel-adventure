import { afterAll, beforeAll, expect, it } from "vitest";
import {
  createServer as createHttpServer,
  type Server as HttpServer,
} from "node:http";
import { createServer as createViteServer, type ViteDevServer } from "vite";
import viteConfig from "./vite.config";

let upstream: HttpServer;
let vite: ViteDevServer;
let origin: string;
const received: string[] = [];

beforeAll(async () => {
  upstream = createHttpServer((req, res) => {
    if (req.url === "/api/connect") {
      res.setHeader("Content-Type", "application/json");
      res.end(
        JSON.stringify({
          method: req.method,
          host: req.headers.host,
          origin: req.headers.origin,
        }),
      );
      return;
    }
    received.push(`${req.method} ${req.url}`);
    res.writeHead(200, { "content-type": "text/plain" });
    res.end("upstream");
  });
  upstream.on("upgrade", (req, socket) => {
    received.push(`UPGRADE ${req.url}`);
    socket.end("HTTP/1.1 400 Bad Request\r\n\r\n");
  });
  await new Promise<void>((resolve) =>
    upstream.listen(0, "127.0.0.1", resolve),
  );
  const address = upstream.address();
  if (!address || typeof address === "string") throw new Error("Missing port");
  const target = `http://127.0.0.1:${address.port}`;
  const proxy = Object.fromEntries(
    Object.entries(viteConfig.server?.proxy ?? {}).map(([path, options]) => [
      path,
      typeof options === "string" ? target : { ...options, target },
    ]),
  );
  vite = await createViteServer({
    ...viteConfig,
    root: import.meta.dirname,
    configFile: false,
    optimizeDeps: { noDiscovery: true, include: [] },
    server: {
      ...viteConfig.server,
      host: "127.0.0.1",
      port: 0,
      strictPort: false,
      proxy,
    },
  });
  await vite.listen();
  origin = vite.resolvedUrls!.local[0];
});

afterAll(async () => {
  await vite?.close();
  await new Promise<void>((resolve, reject) =>
    upstream?.close((error) => (error ? reject(error) : resolve())),
  );
});

it("conserva Host con puerto y Origin del navegador al enviar un POST a la API", async () => {
  const browser = new URL(origin);
  const response = await fetch(new URL("/api/connect", browser), {
    method: "POST",
    headers: { Origin: browser.origin },
  });
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({
    method: "POST",
    host: browser.host,
    origin: browser.origin,
  });
});

it("forwards matchmaking and WebSocket paths without the public prefix", async () => {
  const response = await fetch(`${origin}realtime/matchmake/joinById/room-1`, {
    method: "POST",
  });
  expect(response.status).toBe(200);

  const socket = new WebSocket(
    `${origin.replace(/^http/, "ws")}realtime/process-1/room-1`,
  );
  await new Promise<void>((resolve) => {
    socket.addEventListener("error", () => resolve(), { once: true });
    socket.addEventListener("close", () => resolve(), { once: true });
  });

  expect(received).toEqual([
    "POST /matchmake/joinById/room-1",
    "UPGRADE /process-1/room-1",
  ]);
}, 15_000);

it.each([
  ["paladin/generated/idle-portrait.webp?v=1", "image/webp"],
  ["maestro/maestro2.PNG", "image/png"],
  ["dados/D20.gif", "image/gif"],
  ["mapas/collision.json", "application/json"],
  ["mapas/Scene_Overview.png", "image/png"],
])("sirve %s en desarrollo con el tipo correcto", async (file, type) => {
  const response = await fetch(origin + "assets/" + file);
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain(type);
  expect((await response.arrayBuffer()).byteLength).toBeGreaterThan(0);
});

it.each([
  "paladin/caminata_W.gif",
  "manifest.json",
  "mapas/collisionV2.json",
  "mapas/%2e%2e%2fmanifest.json",
  "%zz",
])("rechaza recursos privados o rutas inválidas como %s", async (file) => {
  const response = await fetch(origin + "assets/" + file);
  expect(response.status).toBe(404);
});
