import { once } from "node:events";
import { createServer } from "node:http";
import { inspect } from "node:util";
import { RuleError } from "@umbral/core";
import express from "express";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import { z } from "zod";
import { configureHttp, httpErrorHandler } from "./http";

const app = express();
const stop = configureHttp(app, []);
const privateText = "privado";
app.post("/api/input", (req, res) => {
  z.object({ name: z.string() }).parse(req.body);
  res.json({ ok: true });
});
app.post("/api/rule", () => {
  throw new RuleError("UNAUTHORIZED", "Sesión inválida.");
});
app.post("/api/failure", async () => {
  throw new Error(privateText);
});
app.use(httpErrorHandler);

const server = createServer(app);
let baseURL: string;
beforeAll(async () => {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Falta puerto");
  baseURL = "http://127.0.0.1:" + address.port;
});
afterAll(async () => {
  stop();
  await server[Symbol.asyncDispose]();
});
afterEach(() => {
  vi.restoreAllMocks();
});

async function post(
  route: string,
  body?: string,
  headers: Record<string, string> = {},
) {
  const response = await fetch(baseURL + "/api/" + route, {
    method: "POST",
    headers: body
      ? { "Content-Type": "application/json", ...headers }
      : headers,
    body,
  });
  expect(response.headers.get("cache-control")).toBe("no-store");
  return { status: response.status, data: await response.json() };
}

it("evita almacenar tanto éxitos como rechazos por origen", async () => {
  const body = JSON.stringify({ name: "Sol" });
  expect(await post("input", body)).toEqual({
    status: 200,
    data: { ok: true },
  });
  const blocked = await post("input", body, { Origin: "https://otro.example" });
  expect(blocked.status).toBe(403);
});

it.each([
  ["JSON inválido", "input", '{"' + privateText + '":}', 400],
  [
    "cuerpo mayor que 16 KiB",
    "input",
    JSON.stringify({ name: privateText + "x".repeat(16 * 1024) }),
    413,
  ],
  ["fallo interno", "failure", "{}", 503],
] as const)(
  "%s no expone detalles en respuesta ni logs",
  async (_, route, body, status) => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const result = await post(route, body);
    expect(result.status).toBe(status);
    expect(result.data).toMatchObject({
      code: status === 503 ? "UNAVAILABLE" : "INVALID_INPUT",
    });
    expect(JSON.stringify(result.data)).not.toContain(privateText);
    expect(inspect(log.mock.calls)).not.toContain(privateText);
  },
);

it("rechaza codificaciones no admitidas", async () => {
  const result = await post("input", "{}", { "Content-Encoding": "unknown" });
  expect(result).toMatchObject({
    status: 415,
    data: { code: "INVALID_INPUT" },
  });
});

it("conserva los errores de validación y autorización", async () => {
  for (const body of [undefined, "{}"]) {
    const result = await post("input", body);
    expect(result).toMatchObject({
      status: 400,
      data: { code: "INVALID_INPUT" },
    });
  }
  expect(await post("rule", "{}")).toEqual({
    status: 401,
    data: { code: "UNAUTHORIZED", message: "Sesión inválida." },
  });
});

it("limita a 120 solicitudes por IP sin bloquear a otros clientes", async () => {
  const send = (ip: string) =>
    post("input", '{"name":"Sol"}', { "X-Forwarded-For": ip });
  for (let i = 0; i < 120; i++) {
    expect((await send("192.0.2.1")).status).toBe(200);
  }
  expect((await send("192.0.2.1")).status).toBe(429);
  expect((await send("192.0.2.2")).status).toBe(200);
});
